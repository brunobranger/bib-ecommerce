import type { Request, Response } from 'express'
import { query } from '../db'

// GET /api/installments
export const getInstallments = async (_req: Request, res: Response): Promise<void> => {
    try {
        const result = await query(
            `SELECT id, label, delta, is_active, sort_order
             FROM installments
             WHERE is_active = TRUE
             ORDER BY sort_order ASC, label ASC`,
        )
        res.json(result.rows)
    } catch {
        res.status(500).json({ message: 'Error obteniendo cuotas' })
    }
}
