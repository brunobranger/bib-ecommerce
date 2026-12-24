import dotenv from 'dotenv'
import path from 'node:path'
import { closeDB, connectDB, withTransaction } from '../db'
import { PRICE_LIST_MODIFIER } from '../data/products'

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

interface SeedProduct {
    name: string
    price: number
    imageFile: string
    stock: number
    category: string
    subcategory: string
    specs?: Record<string, unknown>
}

const products: SeedProduct[] = [
    {
        name: 'Auriculares Redragon Ares H120',
        price: 34000,
        imageFile: 'auriculares-redragon-ares-h120-34000pesos.jpg',
        stock: 15,
        category: 'Periféricos',
        subcategory: 'Auriculares',
    },
    {
        name: 'Auriculares Redragon Ares H120 PC',
        price: 34000,
        imageFile: 'auriculares-redragon-ares-h120-pc-7913-general-6c38d090-grn.jpg',
        stock: 15,
        category: 'Periféricos',
        subcategory: 'Auriculares',
    },
    {
        name: 'Fuente XYZ 650W 80 Plus Bronze ARGB Phantom',
        price: 84000,
        imageFile: 'fuente-xyz-650w-80-plus-bronze-argb-phantom-84000.jpg',
        stock: 10,
        category: 'Fuentes',
        subcategory: '650W',
    },
    {
        name: 'Gabinete 1st Player AU8E Black 4x120mm ARGB Fans Vidrio Templado',
        price: 60000,
        imageFile: 'Gabinete 1st Player AU8E Black 4x120mm ARGB Fans Vidrio Templado - 60mil pesos.jpg',
        stock: 8,
        category: 'Gabinetes',
        subcategory: 'Con RGB',
    },
    {
        name: 'Gabinete Zalman M4 SE Black 6x120mm FRGB Fan',
        price: 56000,
        imageFile: 'gabinete-zalman-m4-se-black-6x120mm-frgb-fan-21019-general-56000pesos.jpg',
        stock: 8,
        category: 'Gabinetes',
        subcategory: 'Con RGB',
    },
    {
        name: 'Mouse Logitech G203 Lightsync Black',
        price: 28000,
        imageFile: 'logitech-g203-lightsync-black-28k-pesos.jpg',
        stock: 20,
        category: 'Periféricos',
        subcategory: 'Mouse Gaming',
    },
    {
        name: 'Mouse Logitech G305 Wireless 2.4Ghz Lightspeed Hero Black 99g 250Hs',
        price: 45000,
        imageFile: 'Mouse Logitech G305 Wireless 2.4Ghz Lightspeed Hero Black 99g 250Hs - 45k.jpg',
        stock: 12,
        category: 'Periféricos',
        subcategory: 'Mouse Gaming',
    },
    {
        name: 'Mouse Razer DeathAdder Essential Ergonomic Black',
        price: 32000,
        imageFile: 'Mouse Razer DeathAdder Essential Ergonomic Black - 32k pesos.jpg',
        stock: 12,
        category: 'Periféricos',
        subcategory: 'Mouse Gaming',
    },
    {
        name: 'Teclado Mecánico Redragon Dragonborn K630 Retroiluminado 60% Outemu Brown White',
        price: 45000,
        imageFile: 'teclado-mecanico-redragon-dragonborn-k630-retroluminado-60-outemu-brown-white-45000pesos.jpg',
        stock: 10,
        category: 'Periféricos',
        subcategory: 'Teclados Mecánicos',
    },
    {
        name: 'Teclado Mecánico Redragon Kumara K552 Rainbow White Outemu Red ESP',
        price: 49500,
        imageFile: 'teclado-mecanico-redragon-kumara-k552-rainbow-white-outemu-red-esp-49500pesos.jpg',
        stock: 10,
        category: 'Periféricos',
        subcategory: 'Teclados Mecánicos',
    },
]

const generateSlug = (name: string): string =>
    name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')

const getImageUrl = (imageFile: string): string => {
    const base = process.env.BACKEND_URL ?? `http://localhost:${process.env.PORT ?? 3000}`
    return `${base.replace(/\/$/, '')}/images/${encodeURIComponent(imageFile)}`
}

const seed = async (): Promise<void> => {
    try {
        await connectDB()
        await withTransaction(async client => {
            for (const product of products) {
                const imageUrl = getImageUrl(product.imageFile)
                await client.query(
                    `INSERT INTO products
                        (name, slug, price, price_list, stock, category, subcategory,
                         image_url, images, is_active, creation_date, specs)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, NOW(), $10::jsonb)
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
                        specs = EXCLUDED.specs`,
                    [
                        product.name,
                        generateSlug(product.name),
                        product.price,
                        Math.round(product.price * PRICE_LIST_MODIFIER),
                        product.stock,
                        product.category,
                        product.subcategory,
                        imageUrl,
                        [imageUrl],
                        product.specs == null ? null : JSON.stringify(product.specs),
                    ],
                )
            }
        })
        console.log(`Seeded ${products.length} image products`)
    } catch (error) {
        console.error('Error seeding image products:', error)
        process.exitCode = 1
    } finally {
        await closeDB()
    }
}

void seed()
