import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { query, withTransaction } from '../db'
import {
    findCartByUser,
    findCartItems,
    createOrder as createOrderRepo,
    insertOrderItems,
    decrementProductStock,
    clearCart,
    findOrderById,
    findOrderItems,
    findOrdersByUser,
    findOrderByNumber,
    updateOrderStatus,
    restoreOrderStock,
    generateOrderNumber,
} from '../repositories/orderRepository'
import { validateCreateOrderBody } from '../utils/validation'
import {
    ORDER_STATUS,
    PAYMENT_METHODS,
    isMercadoPagoMethod,
    type OrderStatus,
} from '../types/orderStatus'
import { mapOrder } from '../serializers'
import { HttpError } from '../utils/httpError'
import { expireUnpaidMercadoPagoOrder } from './paymentController'

const toCents = (value: unknown): number => {
    const amount = Number(value)
    if (!Number.isFinite(amount) || amount < 0) {
        throw new HttpError(400, 'Importe inválido')
    }
    return Math.round(amount * 100)
}

const respondError = (res: Response, error: unknown): void => {
    if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message })
        return
    }
    res.status(500).json({ message: 'Error procesando la solicitud' })
}

// POST /api/orders — creates order, discounts stock and clears cart
export const createOrder = async (
    req: AuthRequest,
    res: Response,
): Promise<void> => {
    const userId = req.userId
    if (!userId) {
        res.status(401).json({ message: 'Token requerido' })
        return
    }

    try {
        const body = validateCreateOrderBody(req.body)

        if (body.paymentMethod === PAYMENT_METHODS.credit_card) {
            res.status(400).json({
                message:
                    'El pago con tarjeta directa no está disponible. Usá Mercado Pago o transferencia.',
            })
            return
        }

        const initialStatus: OrderStatus = isMercadoPagoMethod(body.paymentMethod)
            ? ORDER_STATUS.pending_payment
            : ORDER_STATUS.awaiting_transfer

        const paymentExpiresAt = isMercadoPagoMethod(body.paymentMethod)
            ? new Date(Date.now() + 30 * 60 * 1000).toISOString()
            : null

        const orderId = await createOrderAndDiscountStock({
            userId,
            body,
            initialStatus,
            paymentExpiresAt,
        })

        const order = await findOrderById(orderId)
        if (!order) {
            res.status(500).json({ message: 'Error al crear la orden' })
            return
        }

        const items = await findOrderItems(order.id)
        res.status(201).json(mapOrder(order, items))
    } catch (error) {
        respondError(res, error)
    }
}

// GET /api/orders — orders for logged-in user
export const getMyOrders = async (
    req: AuthRequest,
    res: Response,
): Promise<void> => {
    if (!req.userId) {
        res.status(401).json({ message: 'Token requerido' })
        return
    }

    try {
        await expirePendingMercadoPagoOrders(req.userId)

        const refreshed = await findOrdersByUser(req.userId)
        const orders = await Promise.all(
            refreshed.map(async order => {
                const items = await findOrderItems(order.id)
                return mapOrder(order, items)
            }),
        )
        res.json(orders)
    } catch {
        res.status(500).json({ message: 'Error obteniendo órdenes' })
    }
}

// GET /api/orders/:orderNumber — order detail
export const getOrderByNumber = async (
    req: AuthRequest,
    res: Response,
): Promise<void> => {
    if (!req.userId) {
        res.status(401).json({ message: 'Token requerido' })
        return
    }

    try {
        const orderNumber = String(req.params.orderNumber)
        const order = await findOrderByNumber(orderNumber, req.userId)
        if (!order) {
            res.status(404).json({ message: 'Orden no encontrada' })
            return
        }

        const updatedStatus = await expireUnpaidMercadoPagoOrder({
            id: order.id,
            user_id: order.user_id,
            order_number: order.order_number,
            status: order.status,
            mp_order_id: order.mp_order_id,
            payment_method: order.payment_method,
            payment_expires_at: order.payment_expires_at,
        })

        const fresh = await findOrderById(order.id)
        const row = fresh ?? { ...order, status: updatedStatus }
        const items = await findOrderItems(row.id)
        res.json(mapOrder(row, items))
    } catch {
        res.status(500).json({ message: 'Error obteniendo la orden' })
    }
}

// POST /api/orders/:orderNumber/transfer-submitted
export const markTransferSubmitted = async (
    req: AuthRequest,
    res: Response,
): Promise<void> => {
    if (!req.userId) {
        res.status(401).json({ message: 'Token requerido' })
        return
    }

    try {
        const updated = await updateTransferSubmitted(
            String(req.params.orderNumber),
            req.userId,
        )
        if (!updated) {
            res.status(409).json({
                message: 'La orden no está esperando una transferencia',
            })
            return
        }

        const order = await findOrderById(updated.id)
        if (!order) {
            res.status(404).json({ message: 'Orden no encontrada' })
            return
        }
        const items = await findOrderItems(order.id)
        res.json(mapOrder(order, items))
    } catch {
        res.status(500).json({ message: 'Error actualizando la orden' })
    }
}

/* ─── Private functions (stepdown) ─── */

const createOrderAndDiscountStock = async (params: {
    userId: string
    body: ReturnType<typeof validateCreateOrderBody>
    initialStatus: OrderStatus
    paymentExpiresAt: string | null
}): Promise<string> => {
    return withTransaction(async client => {
        const cart = await findCartByUser(params.userId)
        if (!cart) throw new HttpError(400, 'El carrito está vacío')

        const items = await findCartItems(cart.id)
        if (items.length === 0) throw new HttpError(400, 'El carrito está vacío')

        const subtotalCents = items.reduce(
            (sum, item) => sum + toCents(item.price) * item.quantity,
            0,
        )
        const shippingCostCents = toCents(params.body.shippingCost ?? 0)

        for (const item of items) {
            const stockOk = await decrementProductStock(
                client,
                item.product_id,
                item.quantity,
            )
            if (!stockOk) {
                const name = item.name ?? item.product_id
                throw new HttpError(400, `Stock insuficiente para: ${name}`)
            }
        }

        const orderNumber = generateOrderNumber()
        const order = await createOrderRepo({
            orderNumber,
            userId: params.userId,
            shippingOption: params.body.shippingOption,
            carrier: params.body.carrier ?? null,
            shippingCost: params.body.shippingCost,
            deliveryAddress: params.body.deliveryAddress ?? null,
            paymentMethod: params.body.paymentMethod,
            subtotal: params.body.subtotal,
            total: params.body.total,
            status: params.initialStatus,
            paymentExpiresAt: params.paymentExpiresAt,
        })

        await insertOrderItems(order.id, items.map(item => ({
            productId: item.product_id,
            name: item.name,
            slug: item.slug,
            imageUrl: item.image_url,
            price: item.price,
            quantity: item.quantity,
        })))

        await clearCart(cart.id)
        return String(order.id)
    })
}

const expirePendingMercadoPagoOrders = async (userId: string): Promise<void> => {
    const orders = await findOrdersByUser(userId)
    await Promise.all(
        orders.map(order =>
            expireUnpaidMercadoPagoOrder({
                id: order.id,
                user_id: order.user_id,
                order_number: order.order_number,
                status: order.status,
                mp_order_id: order.mp_order_id,
                payment_method: order.payment_method,
                payment_expires_at: order.payment_expires_at,
            }),
        ),
    )
}

const updateTransferSubmitted = async (
    orderNumber: string,
    userId: string,
): Promise<{ id: string } | null> => {
    const result = await query<{ id: string }>(
        `UPDATE orders
         SET status = $1, updated_at = NOW()
         WHERE order_number = $2 AND user_id = $3
           AND payment_method IN ($4, $5)
           AND status = $6
         RETURNING id`,
        [
            ORDER_STATUS.transfer_submitted,
            orderNumber,
            userId,
            PAYMENT_METHODS.bank_deposit,
            PAYMENT_METHODS.cash,
            ORDER_STATUS.awaiting_transfer,
        ],
    )
    return result.rows[0] ?? null
}
