import type { PoolClient } from 'pg'
import { query, withTransaction } from '../db'
import type { OrderStatus } from '../types/orderStatus'

export interface OrderForPayment {
    id: string
    order_number: string
    user_id: string
    status: OrderStatus
    payment_method: string
    mp_order_id: string | null
    mp_checkout_url: string | null
    mp_idempotency_key: string
    payment_expires_at: string | null
    total: number
    email: string
}

export const findOrderForPayment = async (
    orderNumber: string,
    userId: string,
): Promise<OrderForPayment | null> => {
    const result = await query<OrderForPayment>(
        `SELECT o.id, o.order_number, o.total, o.shipping_cost, o.payment_method, o.status,
                o.mp_order_id, o.mp_checkout_url, o.mp_idempotency_key, o.payment_expires_at, u.email
         FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE o.order_number = $1 AND o.user_id = $2`,
        [orderNumber, userId],
    )
    return result.rows[0] ?? null
}

export const findOrderByNumberForSync = async (
    orderNumber: string,
): Promise<OrderForPayment & { user_id: string } | null> => {
    const result = await query<OrderForPayment & { user_id: string }>(
        `SELECT id, user_id, status, mp_order_id, payment_method, payment_expires_at
         FROM orders WHERE order_number = $1`,
        [orderNumber],
    )
    return result.rows[0] ?? null
}

export const updateOrderPayment = async (
    client: PoolClient,
    orderId: string,
    updates: {
        mpOrderId?: string
        mpCheckoutUrl?: string
        status?: OrderStatus
        paymentExpiresAt?: string | null
        cancelledReason?: string | null
    },
): Promise<void> => {
    const assignments: string[] = []
    const values: unknown[] = []

    const addUpdate = (column: string, value: unknown): void => {
        values.push(value)
        assignments.push(`${column} = $${values.length}`)
    }

    if (updates.mpOrderId !== undefined) addUpdate('mp_order_id', updates.mpOrderId)
    if (updates.mpCheckoutUrl !== undefined) addUpdate('mp_checkout_url', updates.mpCheckoutUrl)
    if (updates.status !== undefined) addUpdate('status', updates.status)
    if (updates.paymentExpiresAt !== undefined)
        addUpdate('payment_expires_at', updates.paymentExpiresAt)
    if (updates.cancelledReason !== undefined)
        addUpdate('cancelled_reason', updates.cancelledReason)

    if (assignments.length === 0) return

    assignments.push('updated_at = NOW()')
    values.push(orderId)

    await client.query(
        `UPDATE orders SET ${assignments.join(', ')} WHERE id = $${values.length}`,
        values,
    )
}

export const lockOrderForUpdate = async (
    client: PoolClient,
    orderId: string,
): Promise<OrderForPayment | null> => {
    const result = await client.query<OrderForPayment>(
        `SELECT id, user_id, status, mp_order_id, payment_method, payment_expires_at
         FROM orders WHERE id = $1 FOR UPDATE`,
        [orderId],
    )
    return result.rows[0] ?? null
}
