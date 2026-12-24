import type { Request, Response } from 'express'
import { query } from '../db'
import { mapProduct } from '../serializers'
import { PRICE_LIST_MODIFIER } from '../data/products'

const generateSlug = (name: string): string =>
    name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s-]/g, '')
        .trim()
        .replace(/\s+/g, '-')

const productColumns: Record<string, string> = {
    stock: 'stock',
    subcategory: 'subcategory',
    imageUrl: 'image_url',
    images: 'images',
    specs: 'specs',
    isActive: 'is_active',
}

// GET /api/products
export const getProducts = async (req: Request, res: Response): Promise<void> => {
    try {
        const conditions = ['is_active = TRUE']
        const values: unknown[] = []
        const addCondition = (condition: string, value: unknown): void => {
            values.push(value)
            conditions.push(condition.replace('?', `$${values.length}`))
        }

        if (req.query.category) addCondition('category = ?', req.query.category)
        if (req.query.subcategory) addCondition('subcategory = ?', req.query.subcategory)
        if (req.query.search) addCondition('name ILIKE ?', `%${String(req.query.search)}%`)

        const sortOptions: Record<string, string> = {
            destacados: 'creation_date DESC',
            'price-asc': 'price ASC',
            'price-des': 'price DESC',
        }
        const sort = sortOptions[String(req.query.sort)] ?? 'creation_date DESC'
        const result = await query(
            `SELECT * FROM products WHERE ${conditions.join(' AND ')} ORDER BY ${sort}`,
            values,
        )
        res.json(result.rows.map(mapProduct))
    } catch {
        res.status(500).json({ message: 'Error obteniendo productos' })
    }
}

export const getProductById = async (req: Request, res: Response): Promise<void> => {
    try {
        const result = await query('SELECT * FROM products WHERE id = $1', [req.params['id']])
        const product = result.rows[0]
        if (!product) {
            res.status(404).json({ message: 'Product not found' })
            return
        }
        res.json(mapProduct(product))
    } catch {
        res.status(500).json({ message: 'Error attempting to get product' })
    }
}

// GET /api/products/slug/:slug
export const getProductBySlug = async (req: Request, res: Response): Promise<void> => {
    try {
        const result = await query('SELECT * FROM products WHERE slug = $1', [req.params.slug])
        const product = result.rows[0]
        if (!product) {
            res.status(404).json({ message: 'Product not found' })
            return
        }
        res.json(mapProduct(product))
    } catch {
        res.status(500).json({ message: 'Error attempting to get product' })
    }
}

// POST /api/products — admin
export const createProduct = async (req: Request, res: Response): Promise<void> => {
    try {
        const { name, price, stock, category, subcategory, imageUrl, images, specs } = req.body
        const slug = generateSlug(name)

        const result = await query(
            `INSERT INTO products
                (name, slug, price, price_list, stock, category, subcategory, image_url, images, specs)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
             RETURNING *`,
            [
                name,
                slug,
                Number(price),
                Math.round(Number(price) * PRICE_LIST_MODIFIER),
                Number(stock ?? 0),
                category,
                subcategory ?? null,
                imageUrl ?? null,
                images ?? [],
                specs == null ? null : JSON.stringify(specs),
            ],
        )
        res.status(201).json(mapProduct(result.rows[0]!))
    } catch (error) {
        if (isUniqueViolation(error)) {
            res.status(400).json({ message: 'Ya existe un producto con ese nombre' })
            return
        }
        res.status(500).json({ message: 'Error creando producto' })
    }
}

// PUT /api/products/:id — admin
export const updateProduct = async (req: Request, res: Response): Promise<void> => {
    try {
        const assignments: string[] = []
        const values: unknown[] = []
        const addUpdate = (column: string, value: unknown, cast?: string): void => {
            values.push(value)
            assignments.push(`${column} = $${values.length}${cast ?? ''}`)
        }

        for (const [field, column] of Object.entries(productColumns)) {
            if (Object.prototype.hasOwnProperty.call(req.body, field) && req.body[field] !== undefined) {
                const cast = field === 'specs' ? '::jsonb' : ''
                const value =
                    field === 'specs' && req.body[field] != null
                        ? JSON.stringify(req.body[field])
                        : (req.body[field] ?? null)
                addUpdate(column, value, cast)
            }
        }
        if (req.body.name) {
            addUpdate('name', req.body.name)
            addUpdate('slug', generateSlug(req.body.name))
        }
        if (req.body.price !== undefined) {
            const price = Number(req.body.price)
            addUpdate('price', price)
            addUpdate('price_list', Math.round(price * PRICE_LIST_MODIFIER))
        }

        if (assignments.length === 0) {
            const result = await query('SELECT * FROM products WHERE id = $1', [req.params.id])
            if (!result.rows[0]) {
                res.status(404).json({ message: 'Producto no encontrado' })
                return
            }
            res.json(mapProduct(result.rows[0]))
            return
        }

        values.push(req.params.id)
        const result = await query(
            `UPDATE products SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING *`,
            values,
        )
        if (!result.rows[0]) {
            res.status(404).json({ message: 'Producto no encontrado' })
            return
        }
        res.json(mapProduct(result.rows[0]))
    } catch (error) {
        if (isUniqueViolation(error)) {
            res.status(400).json({ message: 'Ya existe un producto con ese nombre' })
            return
        }
        res.status(500).json({ message: 'Error actualizando producto' })
    }
}

const isUniqueViolation = (error: unknown): boolean =>
    typeof error === 'object' && error !== null && 'code' in error && error.code === '23505'
