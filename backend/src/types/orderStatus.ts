export const ORDER_STATUS = {
    pending: 'pending',
    pending_payment: 'pending_payment',
    awaiting_transfer: 'awaiting_transfer',
    transfer_submitted: 'transfer_submitted',
    confirmed: 'confirmed',
    shipped: 'shipped',
    delivered: 'delivered',
    cancelled: 'cancelled',
} as const

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS]

export const isPendingPaymentStatus = (status: string): status is OrderStatus => {
    return (
        status === ORDER_STATUS.pending_payment || status === ORDER_STATUS.pending
    )
}

export const PAYMENT_METHODS = {
    cash: 'cash',
    bank_deposit: 'bank_deposit',
    credit_card: 'credit_card',
    mercado_pago: 'mercado_pago',
} as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS]

export const isMercadoPagoMethod = (method: string): method is PaymentMethod => {
    return method === PAYMENT_METHODS.mercado_pago
}

export const isTransferMethod = (method: string): method is PaymentMethod => {
    return (
        method === PAYMENT_METHODS.bank_deposit || method === PAYMENT_METHODS.cash
    )
}
