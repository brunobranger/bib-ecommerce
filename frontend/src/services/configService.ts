import type { PaymentMethod } from '../types/paymentMethod'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'

export const configService = {
    getCategories: async () => {
        const res = await fetch(`${API_URL}/categories`)
        if (!res.ok) throw new Error('Error obteniendo categorías')
        return res.json() as Promise<Array<{ name: string; items: string[] }>>
    },

    getShippingCarriers: async () => {
        const res = await fetch(`${API_URL}/shipping-carriers`)
        if (!res.ok) throw new Error('Error obteniendo carriers de envío')
        return res.json() as Promise<Array<{ id: string; name: string; price: number }>>
    },

    getPaymentMethods: async () => {
        const res = await fetch(`${API_URL}/payment-methods`)
        if (!res.ok) throw new Error('Error obteniendo métodos de pago')
        return res.json() as Promise<PaymentMethod[]>
    },

    getBankDetails: async () => {
        const res = await fetch(`${API_URL}/payment-methods/bank-deposit`)
        if (!res.ok) throw new Error('Error obteniendo datos bancarios')
        return res.json() as Promise<{
            bank: string
            account_type: string
            cbu: string
            alias: string
            holder: string
            cuit: string
        }>
    },

    getInstallments: async () => {
        const res = await fetch(`${API_URL}/installments`)
        if (!res.ok) throw new Error('Error obteniendo cuotas')
        return res.json() as Promise<Array<{ id: string; label: string; delta: number }>>
    },

    getStoreConfig: async () => {
        const res = await fetch(`${API_URL}/store-config`)
        if (!res.ok) throw new Error('Error obteniendo configuración de tienda')
        return res.json() as Promise<Record<string, string>>
    },
}
