import { query } from '../db'

export interface ProductRow {
    id: string
    name: string
    slug: string
    price: number
    price_list: number
    stock: number
    category: string
    subcategory: string | null
    image_url: string | null
    images: string[]
    is_active: boolean
    creation_date: string
    specs: Record<string, unknown> | null
}

export interface ProductFilters {
    category?: string
    subcategory?: string
    search?: string
    sort?: string
}

const buildConditions = (filters: ProductFilters): { conditions: string[]; values: unknown[] } => {
    const conditions: string[] = ['is_active = TRUE']
    const values: unknown[] = []

    if (filters.category) {
        values.push(filters.category)
        conditions.push(`category = $${values.length}`)
    }
    if (filters.subcategory) {
        values.push(filters.subcategory)
        conditions.push(`subcategory = $${values.length}`)
    }
    if (filters.search) {
        values.push(`%${filters.search}%`)
        conditions.push(`name ILIKE $${values.length}`)
    }

    return { conditions, values }
}

const sortOptions: Record<string, string> = {
    destacados: 'creation_date DESC',
    'price-asc': 'price ASC',
    'price-des': 'price DESC',
}

export const findProducts = async (
    filters: ProductFilters = {},
): Promise<ProductRow[]> => {
    const { conditions, values } = buildConditions(filters)
    const sort = sortOptions[filters.sort ?? ''] ?? 'creation_date DESC'
    const result = await query<ProductRow>(
        `SELECT * FROM products WHERE ${conditions.join(' AND ')} ORDER BY ${sort}`,
        values,
    )
    return result.rows
}

export const findProductById = async (id: string): Promise<ProductRow | null> => {
    const result = await query<ProductRow>('SELECT * FROM products WHERE id = $1', [id])
    return result.rows[0] ?? null
}

export const findProductBySlug = async (slug: string): Promise<ProductRow | null> => {
    const result = await query<ProductRow>('SELECT * FROM products WHERE slug = $1', [slug])
    return result.rows[0] ?? null
}

export const createProduct = async (data: {
    name: string
    slug: string
    price: number
    priceList: number
    stock: number
    category: string
    subcategory: string | null
    imageUrl: string | null
    images: string[]
    specs: Record<string, unknown> | null
}): Promise<ProductRow> => {
    const result = await query<ProductRow>(
        `INSERT INTO products
            (name, slug, price, price_list, stock, category, subcategory,
             image_url, images, specs)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
         RETURNING *`,
        [
            data.name,
            data.slug,
            data.price,
            data.priceList,
            data.stock,
            data.category,
            data.subcategory,
            data.imageUrl,
            data.images,
            data.specs == null ? null : JSON.stringify(data.specs),
        ],
    )
    return result.rows[0]!
}

export const updateProduct = async (
    id: string,
    data: Partial<{
        name: string
        price: number
        stock: number
        category: string
        subcategory: string | null
        imageUrl: string | null
        images: string[]
        specs: Record<string, unknown> | null
        isActive: boolean
    }>,
): Promise<ProductRow | null> => {
    const assignments: string[] = []
    const values: unknown[] = []

    const addUpdate = (column: string, value: unknown, cast?: string): void => {
        values.push(value)
        assignments.push(`${column} = $${values.length}${cast ?? ''}`)
    }

    if (data.name !== undefined) {
        addUpdate('name', data.name)
    }
    if (data.price !== undefined) {
        addUpdate('price', data.price)
    }
    if (data.stock !== undefined) {
        addUpdate('stock', data.stock)
    }
    if (data.category !== undefined) {
        addUpdate('category', data.category)
    }
    if (data.subcategory !== undefined) {
        addUpdate('subcategory', data.subcategory)
    }
    if (data.imageUrl !== undefined) {
        addUpdate('image_url', data.imageUrl)
    }
    if (data.images !== undefined) {
        addUpdate('images', data.images)
    }
    if (data.specs !== undefined) {
        addUpdate('specs', data.specs == null ? null : JSON.stringify(data.specs), '::jsonb')
    }
    if (data.isActive !== undefined) {
        addUpdate('is_active', data.isActive)
    }

    if (assignments.length === 0) {
        return findProductById(id)
    }

    values.push(id)
    const result = await query<ProductRow>(
        `UPDATE products SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
        values,
    )
    return result.rows[0] ?? null
}
