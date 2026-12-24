import type { PaymentMethod } from '../types/orderStatus'

const isValidPaymentMethod = (value: unknown): value is PaymentMethod => {
    return [
        'cash',
        'bank_deposit',
        'credit_card',
        'mercado_pago',
    ].includes(String(value))
}

const isValidShippingOption = (value: unknown): value is 'pickup' | 'delivery' => {
    return value === 'pickup' || value === 'delivery'
}

const toPositiveCents = (value: unknown, fieldName: string): number => {
    const amount = Number(value)
    if (!Number.isFinite(amount) || amount < 0) {
        throw new Error(`Importe inválido para ${fieldName}`)
    }
    return Math.round(amount * 100)
}

export interface CreateOrderBody {
    shippingOption: 'pickup' | 'delivery'
    carrier?: string | null
    shippingCost: number
    deliveryAddress?: {
        street: string
        city: string
        zip: string
        name: string
        phone: string
    } | null
    paymentMethod: PaymentMethod
    subtotal: number
    total: number
}

export const validateCreateOrderBody = (body: unknown): CreateOrderBody => {
    if (!body || typeof body !== 'object') {
        throw new Error('Cuerpo de la solicitud inválido')
    }

    const raw = body as Record<string, unknown>

    if (!isValidShippingOption(raw.shippingOption)) {
        throw new Error('shippingOption debe ser "pickup" o "delivery"')
    }

    const rawAddress = raw.deliveryAddress as
        | { street: unknown; city: unknown; zip: unknown; name: unknown; phone: unknown }
        | undefined
        | null

    if (rawAddress !== undefined && rawAddress !== null) {
        for (const field of ['street', 'city', 'zip', 'name', 'phone'] as const) {
            if (
                typeof rawAddress[field] !== 'string' ||
                rawAddress[field].trim().length === 0
            ) {
                throw new Error(`deliveryAddress.${field} es requerido`)
            }
        }
    }

    if (!isValidPaymentMethod(raw.paymentMethod)) {
        throw new Error('paymentMethod inválido')
    }

    const shippingCost = toPositiveCents(raw.shippingCost ?? 0, 'shippingCost')
    const subtotal = toPositiveCents(raw.subtotal, 'subtotal')
    const total = toPositiveCents(raw.total, 'total')

    if (total < subtotal + shippingCost) {
        throw new Error('El total es menor que el subtotal más el envío')
    }

    return {
        shippingOption: raw.shippingOption,
        carrier: typeof raw.carrier === 'string' ? raw.carrier : null,
        shippingCost: shippingCost / 100,
        deliveryAddress:
            rawAddress == null
                ? null
                : {
                      street: String(rawAddress.street),
                      city: String(rawAddress.city),
                      zip: String(rawAddress.zip),
                      name: String(rawAddress.name),
                      phone: String(rawAddress.phone),
                  },
        paymentMethod: raw.paymentMethod,
        subtotal: subtotal / 100,
        total: total / 100,
    }
}

export const validatePaymentMethod = (
    method: unknown,
): PaymentMethod => {
    if (!isValidPaymentMethod(method)) {
        throw new Error('Método de pago inválido')
    }
    return method
}
