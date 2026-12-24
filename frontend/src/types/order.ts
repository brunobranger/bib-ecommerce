import type { CartItem } from './cart'
import type { PaymentMethodId } from './paymentMethod'

export type OrderStatus =
    | 'pending'
    | 'pending_payment'
    | 'awaiting_transfer'
    | 'transfer_submitted'
    | 'confirmed'
    | 'shipped'
    | 'delivered'
    | 'cancelled'

export interface Order {
    id?: string // Generado por DB
    userId: string // Referencia al ID del AuthContext
    createdAt: Date
    status: OrderStatus

    // Cart Data
    items: CartItem[]
    subtotal: number // Suma de precios normales
    total: number // Total (with surcharges/shipping)

    // Logistics and Payment
    shipping: {
        carrierId: string // Relación con Carrier.id
        price: number
        address: {
            street: string
            number: string
            city: string
            zipCode: string
        }
    }

    payment: {
        methodId: PaymentMethodId
        installments?: number
        surcharge?: number // Card surcharge
    }
}
