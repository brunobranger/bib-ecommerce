import type { Request, Response } from 'express'
import { query } from '../db'

// GET /api/shipping-carriers
export const getShippingCarriers = async (_req: Request, res: Response): Promise<void> => {
    try {
        const result = await query(
            `SELECT id, name, price, is_active, sort_order
             FROM shipping_carriers
             WHERE is_active = TRUE
             ORDER BY sort_order ASC, name ASC`,
        )
        res.json(result.rows)
    } catch {
        res.status(500).json({ message: 'Error obteniendo carriers de envío' })
    }
}
