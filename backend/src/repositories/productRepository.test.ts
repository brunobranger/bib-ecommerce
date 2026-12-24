import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { connectTestDB, closeTestDB } from '../tests/setup'
import {
    findProducts,
    findProductById,
    findProductBySlug,
    createProduct,
    updateProduct,
} from './productRepository'

const hasDatabase = Boolean(process.env.DATABASE_URL)

describe.skipIf(!hasDatabase)('productRepository', () => {
    beforeAll(async () => {
        await connectTestDB()
    })

    afterAll(async () => {
        await closeTestDB()
    })

    it('should find active products', async () => {
        const products = await findProducts()
        expect(Array.isArray(products)).toBe(true)
        expect(products.length).toBeGreaterThan(0)
        for (const product of products) {
            expect(product.is_active).toBe(true)
        }
    })

    it('should find product by slug', async () => {
        const products = await findProducts()
        const first = products[0]
        const found = await findProductBySlug(first.slug)
        expect(found).not.toBeNull()
        expect(found!.id).toBe(first.id)
    })

    it('should return null for non-existent slug', async () => {
        const found = await findProductBySlug('no-existe-slug-12345')
        expect(found).toBeNull()
    })

    it('should create and update a product', async () => {
        const slug = `test-product-${Date.now()}`
        const created = await createProduct({
            name: 'Test Product ' + Date.now(),
            slug,
            price: 10000,
            priceList: 12000,
            stock: 5,
            category: 'Test',
            subcategory: null,
            imageUrl: null,
            images: [],
            specs: null,
        })
        expect(created.id).toBeDefined()
        expect(created.slug).toBe(slug)
        expect(Number(created.price)).toBe(10000)

        const updated = await updateProduct(created.id, { price: 20000, stock: 3 })
        expect(updated).not.toBeNull()
        expect(Number(updated!.price)).toBe(20000)
        expect(updated!.stock).toBe(3)
    })
})
