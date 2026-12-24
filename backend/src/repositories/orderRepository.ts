import type { PoolClient } from 'pg'
import { query, withTransaction } from '../db'
import type { OrderStatus, PaymentMethod } from '../types/orderStatus'

export interface OrderRow {
    id: string
    order_number: string
    user_id: string
    shipping_option: 'pickup' | 'delivery'
    carrier: string | null
    shipping_cost: number
    delivery_street: string | null
    delivery_city: string | null
    delivery_zip: string | null
    delivery_name: string | null
    delivery_phone: string | null
    payment_method: PaymentMethod
    subtotal: number
    total: number
    mp_order_id: string | null
    mp_checkout_url: string | null
    mp_idempotency_key: string
    status: OrderStatus
    payment_expires_at: string | null
    cancelled_reason: string | null
    created_at: string
    updated_at: string
}

export interface CartItemRow {
    id: string
    cart_id: string
    product_id: string
    name: string
    slug: string
    image_url: string | null
    price: number
    price_list: number
    quantity: number
    stock: number
    category: string
    created_at: string
}

export interface OrderItemRow {
    id: string
    order_id: string
    product_id: string
    name: string
    slug: string
    image_url: string | null
    price: number
    quantity: number
}

export interface CreateOrderInput {
    orderNumber: string
    userId: string
    shippingOption: 'pickup' | 'delivery'
    carrier: string | null
    shippingCost: number
    deliveryAddress: {
        street: string
        city: string
        zip: string
        name: string
        phone: string
    } | null
    paymentMethod: PaymentMethod
    subtotal: number
    total: number
    status: OrderStatus
    paymentExpiresAt: string | null
}

export const generateOrderNumber = (): string =>
    `ORD-${Math.floor(100000 + Math.random() * 900000)}`

export const findOrderById = async (orderId: string): Promise<OrderRow | null> => {
    const result = await query<OrderRow>('SELECT * FROM orders WHERE id = $1', [orderId])
    return result.rows[0] ?? null
}

export const findOrderByNumber = async (
    orderNumber: string,
    userId: string,
): Promise<OrderRow | null> => {
    const result = await query<OrderRow>(
        'SELECT * FROM orders WHERE order_number = $1 AND user_id = $2',
        [orderNumber, userId],
    )
    return result.rows[0] ?? null
}

export const findOrdersByUser = async (userId: string): Promise<OrderRow[]> => {
    const result = await query<OrderRow>(
        'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
        [userId],
    )
    return result.rows
}

export const findOrderItems = async (orderId: string): Promise<OrderItemRow[]> => {
    const result = await query<OrderItemRow>(
        'SELECT * FROM order_items WHERE order_id = $1 ORDER BY id',
        [orderId],
    )
    return result.rows
}

export const createOrder = async (input: CreateOrderInput): Promise<OrderRow> => {
    return withTransaction(async client => {
        const result = await client.query<OrderRow>(
            `INSERT INTO orders (
                order_number, user_id, shipping_option, carrier, shipping_cost,
                delivery_street, delivery_city, delivery_zip, delivery_name, delivery_phone,
                payment_method, subtotal, total, status, payment_expires_at
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
            RETURNING *`,
            [
                input.orderNumber,
                input.userId,
                input.shippingOption,
                input.carrier,
                input.shippingCost,
                input.deliveryAddress?.street ?? null,
                input.deliveryAddress?.city ?? null,
                input.deliveryAddress?.zip ?? null,
                input.deliveryAddress?.name ?? null,
                input.deliveryAddress?.phone ?? null,
                input.paymentMethod,
                input.subtotal,
                input.total,
                input.status,
                input.paymentExpiresAt,
            ],
        )
        return result.rows[0]!
    })
}

export const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    cancelledReason: string | null,
): Promise<void> => {
    await query(
        `UPDATE orders
         SET status = $1, cancelled_reason = $2, updated_at = NOW()
         WHERE id = $3`,
        [status, cancelledReason, orderId],
    )
}

export const insertOrderItems = async (
    orderId: string,
    items: Array<{
        productId: string
        name: string
        slug: string
        imageUrl: string | null
        price: number
        quantity: number
    }>,
): Promise<void> => {
    if (items.length === 0) return
    await withTransaction(async client => {
        for (const item of items) {
            await client.query(
                `INSERT INTO order_items
                    (order_id, product_id, name, slug, image_url, price, quantity)
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    orderId,
                    item.productId,
                    item.name,
                    item.slug,
                    item.imageUrl,
                    item.price,
                    item.quantity,
                ],
            )
        }
    })
}

export const decrementProductStock = async (
    client: PoolClient,
    productId: string,
    quantity: number,
): Promise<boolean> => {
    const result = await client.query(
        `UPDATE products
         SET stock = stock - $1
         WHERE id = $2 AND stock >= $1
         RETURNING id`,
        [quantity, productId],
    )
    return (result.rowCount ?? 0) > 0
}

export const restoreOrderStock = async (client: PoolClient, orderId: string): Promise<void> => {
    await client.query(
        `UPDATE products p
         SET stock = p.stock + oi.quantity
         FROM order_items oi
         WHERE oi.order_id = $1 AND p.id = oi.product_id`,
        [orderId],
    )
}

export const clearCart = async (cartId: string): Promise<void> => {
    await query('DELETE FROM carts WHERE id = $1', [cartId])
}

export const findCartByUser = async (userId: string): Promise<{ id: string } | null> => {
    const result = await query<{ id: string }>('SELECT id FROM carts WHERE user_id = $1', [
        userId,
    ])
    return result.rows[0] ?? null
}

export const findCartItems = async (cartId: string): Promise<CartItemRow[]> => {
    const result = await query<CartItemRow>(
        'SELECT * FROM cart_items WHERE cart_id = $1 ORDER BY created_at FOR UPDATE',
        [cartId],
    )
    return result.rows
}
