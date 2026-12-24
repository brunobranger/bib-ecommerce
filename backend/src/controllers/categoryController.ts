import type { Request, Response } from 'express'
import { query } from '../db'

// GET /api/categories — returns category → subcategory tree from active products
export const getCategories = async (req: Request, res: Response): Promise<void> => {
    try {
        const result = await query(
            `SELECT DISTINCT category, subcategory
             FROM products
             WHERE is_active = TRUE
             ORDER BY category, subcategory NULLS LAST`,
        )

        const map = new Map<string, Set<string>>()
        for (const row of result.rows) {
            const category = String(row.category)
            const subcategory = row.subcategory ? String(row.subcategory) : null
            if (!map.has(category)) map.set(category, new Set())
            if (subcategory) map.get(category)!.add(subcategory)
        }

        const categories = Array.from(map.entries()).map(([name, items]) => ({
            name,
            items: Array.from(items).sort(),
        }))

        res.json(categories)
    } catch {
        res.status(500).json({ message: 'Error obteniendo categorías' })
    }
}
