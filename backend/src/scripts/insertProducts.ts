import dotenv from 'dotenv'
import path from 'node:path'
import { closeDB, connectDB, withTransaction } from '../db'
import { rawProducts, PRICE_LIST_MODIFIER } from '../data/products'

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const generateSlug = (name: string): string =>
    name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')

const seedProducts = async (): Promise<void> => {
    try {
        await connectDB()
        await withTransaction(async client => {
            for (const product of rawProducts) {
                await client.query(
                    `INSERT INTO products
                        (name, slug, price, price_list, stock, category, subcategory,
                         image_url, images, is_active, creation_date, specs)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)
                     ON CONFLICT (slug) DO UPDATE SET
                        name = EXCLUDED.name,
                        price = EXCLUDED.price,
                        price_list = EXCLUDED.price_list,
                        stock = EXCLUDED.stock,
                        category = EXCLUDED.category,
                        subcategory = EXCLUDED.subcategory,
                        image_url = EXCLUDED.image_url,
                        images = EXCLUDED.images,
                        is_active = EXCLUDED.is_active,
                        creation_date = EXCLUDED.creation_date,
                        specs = EXCLUDED.specs`,
                    [
                        product.name,
                        generateSlug(product.name),
                        product.price,
                        Math.round(product.price * PRICE_LIST_MODIFIER),
                        product.stock,
                        product.category,
                        product.subcategory ?? null,
                        product.imageUrl ?? null,
                        product.images ?? [],
                        product.isActive,
                        product.creationDate,
                        product.specs == null ? null : JSON.stringify(product.specs),
                    ],
                )
            }
        })
        console.log(`Seeded ${rawProducts.length} products`)
    } catch (error) {
        console.error('Error seeding products:', error)
        process.exitCode = 1
    } finally {
        await closeDB()
    }
}

void seedProducts()
