import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { connectTestDB, closeTestDB } from '../tests/setup'
import {
    findOrdersByUser,
    findOrderByNumber,
    generateOrderNumber,
} from './orderRepository'

const TEST_USER_ID = '00000000-0000-0000-0000-000000000000'
const hasDatabase = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDatabase)('orderRepository', () => {
    beforeAll(async () => {
        await connectTestDB()
    })

    afterAll(async () => {
        await closeTestDB()
    })

    it('should generate order numbers with ORD- prefix', () => {
        const number = generateOrderNumber()
        expect(number).toMatch(/^ORD-\d{6}$/)
    })

    it('should return empty array for user with no orders', async () => {
        const orders = await findOrdersByUser(TEST_USER_ID)
        expect(Array.isArray(orders)).toBe(true)
        expect(orders.length).toBe(0)
    })

    it('should return null for non-existent order number', async () => {
        const order = await findOrderByNumber('ORD-999999', TEST_USER_ID)
        expect(order).toBeNull()
    })
})
