import { describe, it, expect } from 'vitest'
import { validateCreateOrderBody } from './validation'

describe('validateCreateOrderBody', () => {
    it('should accept a valid body', () => {
        const body = {
            shippingOption: 'delivery',
            carrier: 'oca',
            shippingCost: 4956,
            deliveryAddress: {
                street: 'Av. Santa Fe 3456',
                city: 'Buenos Aires',
                zip: '1425',
                name: 'Juan Pérez',
                phone: '1155556666',
            },
            paymentMethod: 'mercado_pago',
            subtotal: 10000,
            total: 14956,
        }

        const result = validateCreateOrderBody(body)
        expect(result.shippingOption).toBe('delivery')
        expect(result.paymentMethod).toBe('mercado_pago')
        expect(result.subtotal).toBe(10000)
        expect(result.total).toBe(14956)
    })

    it('should reject invalid shippingOption', () => {
        const body: any = {
            shippingOption: 'pickup_point',
            paymentMethod: 'mercado_pago',
            subtotal: 10000,
            total: 10000,
        }
        expect(() => validateCreateOrderBody(body)).toThrow('shippingOption')
    })

    it('should reject invalid paymentMethod', () => {
        const body: any = {
            shippingOption: 'delivery',
            paymentMethod: 'paypal',
            subtotal: 10000,
            total: 10000,
        }
        expect(() => validateCreateOrderBody(body)).toThrow('paymentMethod')
    })

    it('should reject negative subtotal', () => {
        const body: any = {
            shippingOption: 'delivery',
            paymentMethod: 'mercado_pago',
            subtotal: -100,
            total: 100,
        }
        expect(() => validateCreateOrderBody(body)).toThrow('subtotal')
    })

    it('should reject total lower than subtotal + shipping', () => {
        const body: any = {
            shippingOption: 'delivery',
            shippingCost: 5000,
            paymentMethod: 'mercado_pago',
            subtotal: 10000,
            total: 12000,
        }
        expect(() => validateCreateOrderBody(body)).toThrow('total')
    })

    it('should accept pickup with null deliveryAddress', () => {
        const body: any = {
            shippingOption: 'pickup',
            shippingCost: 0,
            paymentMethod: 'cash',
            subtotal: 10000,
            total: 10000,
        }
        const result = validateCreateOrderBody(body)
        expect(result.deliveryAddress).toBeNull()
    })
})
