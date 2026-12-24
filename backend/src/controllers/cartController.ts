import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { query, withTransaction } from '../db'
import { mapCart } from '../serializers'
import { HttpError } from '../utils/httpError'

const getCartForUser = async (userId: string) => {
    const cartResult = await query('SELECT * FROM carts WHERE user_id = $1', [userId])
    const cart = cartResult.rows[0]
    if (!cart) return null

    const itemsResult = await query(
        'SELECT * FROM cart_items WHERE cart_id = $1 ORDER BY created_at',
        [cart.id],
    )
    return mapCart(cart, itemsResult.rows)
}

const respondWithCartError = (res: Response, error: unknown, message: string): void => {
    if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message })
        return
    }
    res.status(500).json({ message })
}

// GET /api/cart
export const getCart = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        res.json((await getCartForUser(req.userId)) ?? { items: [] })
    } catch {
        res.status(500).json({ message: 'Error obtaining cart' })
    }
}

// POST /api/cart/items — adds or increments an item
export const addItem = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        const { productId } = req.body
        const quantity = Number(req.body.quantity ?? 1)
        if (!Number.isInteger(quantity) || quantity < 1) {
            res.status(400).json({ message: 'Invalid quantity' })
            return
        }

        await withTransaction(async client => {
            const productResult = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [
                productId,
            ])
            const product = productResult.rows[0]
            if (!product) throw new HttpError(404, 'Product not found')
            if (Number(product.stock) < quantity) throw new HttpError(400, 'Insufficient stock')

            const cartResult = await client.query(
                `INSERT INTO carts (user_id) VALUES ($1)
                 ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
                 RETURNING *`,
                [userId],
            )
            const cart = cartResult.rows[0]!

            const itemResult = await client.query(
                'SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2 FOR UPDATE',
                [cart.id, productId],
            )
            const existing = itemResult.rows[0]
            const nextQuantity = Number(existing?.quantity ?? 0) + quantity
            if (nextQuantity > Number(product.stock)) {
                throw new HttpError(400, 'Insufficient stock')
            }

            if (existing) {
                await client.query(
                    `UPDATE cart_items
                     SET quantity = $1, name = $2, slug = $3, image_url = $4,
                         price = $5, price_list = $6, stock = $7, category = $8
                     WHERE id = $9`,
                    [
                        nextQuantity,
                        product.name,
                        product.slug,
                        product.image_url,
                        product.price,
                        product.price_list,
                        product.stock,
                        product.category,
                        existing.id,
                    ],
                )
            } else {
                await client.query(
                    `INSERT INTO cart_items
                        (cart_id, product_id, name, slug, image_url, price, price_list, quantity, stock, category)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                    [
                        cart.id,
                        productId,
                        product.name,
                        product.slug,
                        product.image_url,
                        product.price,
                        product.price_list,
                        quantity,
                        product.stock,
                        product.category,
                    ],
                )
            }
            await client.query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cart.id])
        })

        res.json((await getCartForUser(userId)) ?? { items: [] })
    } catch (error) {
        respondWithCartError(res, error, 'Error adding item')
    }
}

// PUT /api/cart/items/:productId — changes quantity
export const updateItem = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }

        await withTransaction(async client => {
            const cartResult = await client.query('SELECT * FROM carts WHERE user_id = $1 FOR UPDATE', [
                userId,
            ])
            const cart = cartResult.rows[0]
            if (!cart) throw new HttpError(404, 'Cart not found')

            const itemResult = await client.query(
                'SELECT * FROM cart_items WHERE cart_id = $1 AND product_id = $2 FOR UPDATE',
                [cart.id, req.params.productId],
            )
            const item = itemResult.rows[0]
            if (!item) throw new HttpError(404, 'Item not found')

            const nextQuantity =
                req.body.action === 'inc' ? Number(item.quantity) + 1 : Number(item.quantity) - 1
            if (nextQuantity < 1) {
                await client.query('DELETE FROM cart_items WHERE id = $1', [item.id])
            } else if (nextQuantity > Number(item.stock)) {
                throw new HttpError(400, 'Insufficient stock')
            } else {
                await client.query('UPDATE cart_items SET quantity = $1 WHERE id = $2', [
                    nextQuantity,
                    item.id,
                ])
            }
            await client.query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cart.id])
        })

        res.json((await getCartForUser(userId)) ?? { items: [] })
    } catch (error) {
        respondWithCartError(res, error, 'Error updating item')
    }
}

// DELETE /api/cart/items/:productId — deletes an item
export const removeItem = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const userId = req.userId
        if (!userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        const cartResult = await query('SELECT id FROM carts WHERE user_id = $1', [userId])
        const cartId = cartResult.rows[0]?.id
        if (!cartId) {
            res.status(404).json({ message: 'Cart not found' })
            return
        }
        await query('DELETE FROM cart_items WHERE cart_id = $1 AND product_id = $2', [
            cartId,
            req.params.productId,
        ])
        await query('UPDATE carts SET updated_at = NOW() WHERE id = $1', [cartId])
        res.json((await getCartForUser(userId)) ?? { items: [] })
    } catch {
        res.status(500).json({ message: 'Error deleting item' })
    }
}

// DELETE /api/cart — clears the full cart (post-purchase)
export const clearCart = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        await query('DELETE FROM carts WHERE user_id = $1', [req.userId])
        res.json({ message: 'Cart empty successfully' })
    } catch {
        res.status(500).json({ message: 'Error clearing cart' })
    }
}
