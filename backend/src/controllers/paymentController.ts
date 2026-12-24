import type { Request, Response } from 'express'
import type { PoolClient } from 'pg'
import { query, withTransaction } from '../db'
import type { AuthRequest } from '../middleware/auth'

interface MercadoPagoOrder {
    id?: string
    checkout_url?: string
    external_reference?: string
    status?: string
}

const getAccessToken = (): string => {
    const token = process.env.MP_ACCESS_TOKEN?.trim()
    if (!token) throw new Error('MP_ACCESS_TOKEN is not configured')
    return token
}

const getFrontendReturnUrl = (result: 'success' | 'failure' | 'pending', orderNumber: string) => {
    const url = new URL('/carrito', process.env.FRONTEND_URL ?? 'http://localhost:5173')
    url.searchParams.set('step', 'confirmation')
    url.searchParams.set('mp', result)
    url.searchParams.set('orderNumber', orderNumber)
    return url.toString()
}

const PENDING_PAYMENT_STATUSES = ['pending_payment', 'pending'] as const
const isPendingPaymentStatus = (status: string) => (PENDING_PAYMENT_STATUSES as readonly string[]).includes(status)
const MP_PAYMENT_TTL_MS = 30 * 60 * 1000

export const expireUnpaidMercadoPagoOrder = async (order: {
    id: string
    user_id: string
    status: string
    mp_order_id: string | null
    payment_method: string
    payment_expires_at: unknown
    order_number: string
}): Promise<string> => {
    if (order.payment_method !== 'mercado_pago') return String(order.status)
    if (!isPendingPaymentStatus(String(order.status))) return String(order.status)
    const expiresAt = order.payment_expires_at ? new Date(String(order.payment_expires_at)).getTime() : null
    const expired = !!expiresAt && expiresAt <= Date.now()

    // If we already created the MP order, prefer the provider status.
    if (order.mp_order_id) {
        try {
            const providerOrder = await fetchProviderOrder(String(order.mp_order_id))
            if (providerOrder.external_reference !== String(order.order_number)) return String(order.status)
            const status = await syncProviderOrder(String(order.mp_order_id), providerOrder)
            return status ?? String(order.status)
        } catch {
            // Fallback: if we can't reach MP but the local reservation expired, release it.
            if (!expired) return String(order.status)
        }
    } else if (!expired) {
        return String(order.status)
    }

    const status = await withTransaction(async client => {
        const current = await client.query(
            `SELECT id, user_id, status, mp_order_id, payment_expires_at, payment_method
             FROM orders WHERE id = $1 FOR UPDATE`,
            [order.id],
        )
        const row = current.rows[0]
        if (!row) return String(order.status)
        if (row.payment_method !== 'mercado_pago' || !isPendingPaymentStatus(String(row.status))) {
            return String(row.status)
        }
        const currentExpiresAt = row.payment_expires_at ? new Date(String(row.payment_expires_at)).getTime() : null
        if (!currentExpiresAt || currentExpiresAt > Date.now()) return String(row.status)

        await cancelPendingOrderAndRestoreCart(client, row, row.mp_order_id ?? null, 'payment_expired')
        const updated = await client.query('SELECT status FROM orders WHERE id = $1', [order.id])
        return updated.rows[0] ? String(updated.rows[0].status) : String(row.status)
    })
    return status
}

export const cancelPendingOrderAndRestoreCart = async (
    client: PoolClient,
    order: { id: string; user_id: string; status: string; mp_order_id: string | null },
    providerOrderId: string | null,
    reason = 'payment_cancelled',
): Promise<boolean> => {
    if (!isPendingPaymentStatus(order.status)) return false
    if (order.mp_order_id && order.mp_order_id !== providerOrderId) return false

    const cancelled = await client.query(
        `UPDATE orders
         SET status = 'cancelled', mp_order_id = COALESCE(mp_order_id, $2),
             cancelled_reason = $3, updated_at = NOW()
         WHERE id = $1 AND status IN ('pending_payment', 'pending')
         RETURNING id`,
        [order.id, providerOrderId, reason],
    )
    if (!cancelled.rows[0]) return false

    await client.query(
        `UPDATE products p
         SET stock = p.stock + oi.quantity
         FROM order_items oi
         WHERE oi.order_id = $1 AND p.id = oi.product_id`,
        [order.id],
    )
    // Do not restore cart items automatically: abandoned/cancelled checkouts would
    // unexpectedly repopulate the cart. Stock is restored above.
    return true
}

export const syncProviderOrder = async (
    providerOrderId: string,
    providerOrder: MercadoPagoOrder,
): Promise<string | null> => {
    const orderNumber = providerOrder.external_reference
    if (!orderNumber) throw new Error('Mercado Pago order is missing external_reference')

    return withTransaction(async client => {
        const result = await client.query(
            `SELECT id, user_id, status, mp_order_id, payment_method, payment_expires_at
             FROM orders WHERE order_number = $1 FOR UPDATE`,
            [orderNumber],
        )
        const order = result.rows[0]
        if (!order || order.payment_method !== 'mercado_pago') return null
        if (order.mp_order_id && order.mp_order_id !== providerOrderId) {
            throw new Error('Mercado Pago order does not match the stored payment order')
        }

        const providerStatus = providerOrder.status
        // Lazy expiration: abandoned MP orders should not hold stock forever.
        // But never expire locally when the provider confirms payment.
        const expiresAt = order.payment_expires_at ? new Date(String(order.payment_expires_at)).getTime() : null
        if (
            isPendingPaymentStatus(String(order.status)) &&
            expiresAt &&
            expiresAt <= Date.now() &&
            providerStatus !== 'processed'
        ) {
            await cancelPendingOrderAndRestoreCart(
                client,
                order,
                providerOrderId,
                providerStatus === 'expired' ? 'payment_expired' : 'payment_abandoned',
            )
            const updated = await client.query('SELECT status FROM orders WHERE id = $1', [order.id])
            return updated.rows[0] ? String(updated.rows[0].status) : null
        }

        if (providerStatus === 'processed') {
            await client.query(
                `UPDATE orders SET mp_order_id = COALESCE(mp_order_id, $1),
                    status = 'confirmed', payment_expires_at = NULL, cancelled_reason = NULL, updated_at = NOW()
                 WHERE id = $2 AND status IN ('pending_payment', 'pending', 'confirmed')`,
                [providerOrderId, order.id],
            )
        } else if (['failed', 'canceled', 'expired'].includes(providerStatus ?? '')) {
            const restored = await cancelPendingOrderAndRestoreCart(
                client,
                order,
                providerOrderId,
                providerStatus === 'expired' ? 'payment_expired' : 'payment_failed',
            )
            if (!restored && order.status === 'confirmed') {
                await client.query(
                    `UPDATE orders SET mp_order_id = COALESCE(mp_order_id, $1),
                        status = 'cancelled', cancelled_reason = $3, updated_at = NOW()
                     WHERE id = $2 AND status = 'confirmed'`,
                    [providerOrderId, order.id, providerStatus === 'expired' ? 'payment_expired' : 'payment_failed'],
                )
            }
        } else if (['refunded', 'charged_back'].includes(providerStatus ?? '')) {
            await client.query(
                `UPDATE orders SET mp_order_id = COALESCE(mp_order_id, $1),
                    status = 'cancelled', cancelled_reason = $3, updated_at = NOW()
                 WHERE id = $2 AND status = 'confirmed'`,
                [providerOrderId, order.id, String(providerStatus)],
            )
        } else {
            await client.query(
                `UPDATE orders SET mp_order_id = COALESCE(mp_order_id, $1),
                    updated_at = NOW()
                 WHERE id = $2 AND status IN ('pending_payment', 'pending', 'confirmed')`,
                [providerOrderId, order.id],
            )
        }

        const updated = await client.query('SELECT status FROM orders WHERE id = $1', [order.id])
        return updated.rows[0] ? String(updated.rows[0].status) : null
    })
}

export const fetchProviderOrder = async (providerOrderId: string): Promise<MercadoPagoOrder> => {
    const response = await fetch(
        `https://api.mercadopago.com/v1/orders/${encodeURIComponent(providerOrderId)}`,
        { headers: { Authorization: `Bearer ${getAccessToken()}` } },
    )
    const data = (await response.json()) as MercadoPagoOrder
    if (!response.ok) {
        console.error('Mercado Pago order lookup failed:', response.status, data)
        throw new Error(`Mercado Pago order lookup failed with status ${response.status}`)
    }
    return data
}

// POST /api/payments/create-order
export const createPaymentOrder = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        const orderResult = await query(
            `SELECT o.id, o.order_number, o.total, o.shipping_cost, o.payment_method, o.status,
                    o.mp_order_id, o.mp_checkout_url, o.mp_idempotency_key, o.payment_expires_at, u.email
             FROM orders o
             JOIN users u ON u.id = o.user_id
             WHERE o.order_number = $1 AND o.user_id = $2`,
            [req.body.orderNumber, req.userId],
        )
        const order = orderResult.rows[0]
        if (!order) {
            res.status(404).json({ message: 'Orden no encontrada' })
            return
        }
        if (order.payment_method !== 'mercado_pago') {
            res.status(400).json({ message: 'La orden no corresponde a Mercado Pago' })
            return
        }

        const expiresAt = order.payment_expires_at ? new Date(String(order.payment_expires_at)).getTime() : null
        if (isPendingPaymentStatus(String(order.status)) && expiresAt && expiresAt <= Date.now()) {
            await withTransaction(async client => {
                const current = await client.query(
                    `SELECT id, user_id, status, mp_order_id
                     FROM orders WHERE id = $1 FOR UPDATE`,
                    [order.id],
                )
                if (current.rows[0]) {
                    await cancelPendingOrderAndRestoreCart(client, current.rows[0], null, 'payment_expired')
                }
            })
            res.status(409).json({ message: 'La orden de pago venció. Creá un nuevo pedido para continuar.' })
            return
        }

        if (order.mp_order_id && order.mp_checkout_url && isPendingPaymentStatus(String(order.status))) {
            res.json({ mpOrderId: order.mp_order_id, checkoutUrl: order.mp_checkout_url })
            return
        }
        if (!isPendingPaymentStatus(String(order.status))) {
            res.status(409).json({ message: 'La orden ya no está pendiente de pago' })
            return
        }

        // Verificar que el stock sigue disponible para todos los productos de la orden
        // Usamos transacción con FOR UPDATE para evitar race conditions
        const stockCheck = await withTransaction(async client => {
            const itemsResult = await client.query(
                `SELECT oi.name, oi.price, oi.quantity, oi.product_id
                 FROM order_items oi
                 WHERE oi.order_id = $1 ORDER BY oi.id`,
                [order.id],
            )
            const items = itemsResult.rows.map(item => ({
                name: String(item.name),
                price: Number(item.price),
                quantity: Number(item.quantity),
                product_id: String(item.product_id),
            }))

            // Verificar stock de cada producto
            for (const item of items) {
                const productResult = await client.query(
                    `SELECT stock FROM products WHERE id = $1 FOR UPDATE`,
                    [item.product_id],
                )
                const product = productResult.rows[0]
                if (!product) {
                    throw new Error(`Producto no encontrado: ${item.name}`)
                }
                if (Number(product.stock) < item.quantity) {
                    throw new Error(`Stock insuficiente para: ${item.name} (disponible: ${product.stock}, solicitado: ${item.quantity})`)
                }
            }

            return items
        })

        const items = stockCheck.map(item => ({
            title: item.name,
            quantity: item.quantity,
            unit_price: item.price.toFixed(2),
        }))
        if (Number(order.shipping_cost) > 0) {
            items.push({
                title: 'Envío',
                quantity: 1,
                unit_price: Number(order.shipping_cost).toFixed(2),
            })
        }

        const itemTotalCents = items.reduce(
            (sum, item) => sum + Math.round(Number(item.unit_price) * 100) * item.quantity,
            0,
        )
        if (itemTotalCents !== Math.round(Number(order.total) * 100)) {
            throw new Error('Order total does not match its payment items')
        }

        const accessToken = process.env.MP_ACCESS_TOKEN?.trim()
        if (!accessToken) {
            await withTransaction(async client => {
                const current = await client.query(
                    `SELECT id, user_id, status, mp_order_id
                     FROM orders WHERE id = $1 FOR UPDATE`,
                    [order.id],
                )
                if (current.rows[0]) {
                    await cancelPendingOrderAndRestoreCart(client, current.rows[0], null, 'payment_provider_unavailable')
                }
            })
            res.status(503).json({ message: 'Mercado Pago no está configurado en el servidor' })
            return
        }

        const response = await fetch('https://api.mercadopago.com/v1/orders', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
                'X-Idempotency-Key': String(order.mp_idempotency_key),
            },
            body: JSON.stringify({
                type: 'online',
                processing_mode: 'manual',
                capture_mode: 'automatic',
                total_amount: Number(order.total).toFixed(2),
                external_reference: String(order.order_number),
                payer: { email: String(order.email) },
                items,
                config: {
                    online: {
                        success_url: getFrontendReturnUrl('success', String(order.order_number)),
                        failure_url: getFrontendReturnUrl('failure', String(order.order_number)),
                        pending_url: getFrontendReturnUrl('pending', String(order.order_number)),
                        auto_return: 'approved',
                    },
                },
            }),
        })
        const data = (await response.json()) as MercadoPagoOrder
        if (!response.ok) {
            console.error('Mercado Pago order creation failed:', response.status, data)
            if (response.status >= 400 && response.status < 500) {
                await withTransaction(async client => {
                    const current = await client.query(
                        `SELECT id, user_id, status, mp_order_id
                         FROM orders WHERE id = $1 FOR UPDATE`,
                        [order.id],
                    )
                    if (current.rows[0]) {
                        await cancelPendingOrderAndRestoreCart(client, current.rows[0], null, 'payment_provider_rejected')
                    }
                })
            }
            res.status(502).json({
                message: 'Mercado Pago rechazó la creación de la orden de pago',
                providerStatus: response.status,
            })
            return
        }
        if (!data.id || !data.checkout_url) {
            throw new Error('Mercado Pago response is missing order id or checkout_url')
        }

        const saved = await query(
            `UPDATE orders SET mp_order_id = $1, mp_checkout_url = $2,
                payment_expires_at = COALESCE(payment_expires_at, $5),
                updated_at = NOW()
             WHERE id = $3 AND user_id = $4 AND status IN ('pending_payment', 'pending')
                AND (mp_order_id IS NULL OR mp_order_id = $1)
             RETURNING id`,
            [data.id, data.checkout_url, order.id, req.userId, new Date(Date.now() + MP_PAYMENT_TTL_MS).toISOString()],
        )
        if (!saved.rows[0]) throw new Error('Could not persist Mercado Pago order')

        res.status(201).json({ mpOrderId: data.id, checkoutUrl: data.checkout_url })
    } catch (error) {
        console.error('Error creating Mercado Pago order:', error)
        res.status(500).json({ message: 'Error creando la orden de pago' })
    }
}

// GET /api/payments/orders/:orderNumber
export const getPaymentOrderStatus = async (
    req: AuthRequest,
    res: Response,
): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        const orderResult = await query(
            `SELECT id, order_number, status, mp_order_id, payment_method, payment_expires_at
             FROM orders WHERE order_number = $1 AND user_id = $2`,
            [req.params.orderNumber, req.userId],
        )
        const order = orderResult.rows[0]
        if (!order) {
            res.status(404).json({ message: 'Orden no encontrada' })
            return
        }

        const expiresAt = order.payment_expires_at ? new Date(String(order.payment_expires_at)).getTime() : null
        if (!order.mp_order_id) {
            if (order.payment_method === 'mercado_pago' && isPendingPaymentStatus(String(order.status)) && expiresAt && expiresAt <= Date.now()) {
                const status = await withTransaction(async client => {
                    const current = await client.query(
                        `SELECT id, user_id, status, mp_order_id
                         FROM orders WHERE id = $1 FOR UPDATE`,
                        [order.id],
                    )
                    if (current.rows[0]) {
                        await cancelPendingOrderAndRestoreCart(client, current.rows[0], null, 'payment_expired')
                    }
                    const updated = await client.query('SELECT status FROM orders WHERE id = $1', [order.id])
                    return updated.rows[0] ? String(updated.rows[0].status) : String(order.status)
                })
                res.json({ status })
                return
            }
            res.json({ status: String(order.status) })
            return
        }

        const providerOrder = await fetchProviderOrder(String(order.mp_order_id))
        if (providerOrder.external_reference !== String(order.order_number)) {
            throw new Error('Mercado Pago order reference does not match')
        }
        const status = await syncProviderOrder(String(order.mp_order_id), providerOrder)
        if (!status) throw new Error('Local order for Mercado Pago payment was not found')
        res.json({ status, providerStatus: providerOrder.status ?? 'unknown' })
    } catch (error) {
        console.error('Error checking Mercado Pago order:', error)
        res.status(502).json({ message: 'No se pudo verificar el estado del pago' })
    }
}

// POST /api/payments/webhook
export const mpWebhook = async (req: Request, res: Response): Promise<void> => {
    const eventType = req.body?.type ?? req.body?.topic
    const providerOrderId = req.body?.data?.id
    if (!['order', 'orders'].includes(String(eventType)) || !providerOrderId) {
        res.sendStatus(200)
        return
    }

    try {
        const providerOrder = await fetchProviderOrder(String(providerOrderId))
        if (providerOrder.external_reference) {
            await syncProviderOrder(String(providerOrderId), providerOrder)
        }
        res.sendStatus(200)
    } catch (error) {
        console.error('Error processing Mercado Pago order webhook:', error)
        res.sendStatus(500)
    }
}
