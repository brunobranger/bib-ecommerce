import type { Request, Response } from 'express'
import { query } from '../db'

// GET /api/payment-methods
export const getPaymentMethods = async (_req: Request, res: Response): Promise<void> => {
    try {
        const result = await query(
            `SELECT id, label, description, is_active, sort_order
             FROM payment_methods
             WHERE is_active = TRUE
             ORDER BY sort_order ASC, label ASC`,
        )
        res.json(result.rows)
    } catch {
        res.status(500).json({ message: 'Error obteniendo métodos de pago' })
    }
}

// GET /api/payment-methods/bank-deposit
export const getBankDetails = async (_req: Request, res: Response): Promise<void> => {
    try {
        const result = await query(
            `SELECT bank, account_type, cbu, alias, holder, cuit
             FROM bank_details
             WHERE is_active = TRUE
             ORDER BY created_at DESC
             LIMIT 1`,
        )
        const row = result.rows[0]
        if (!row) {
            res.status(404).json({ message: 'No hay datos bancarios configurados' })
            return
        }
        res.json(row)
    } catch {
        res.status(500).json({ message: 'Error obteniendo datos bancarios' })
    }
}
