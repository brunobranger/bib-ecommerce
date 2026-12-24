import type { Request, Response } from 'express'
import { query } from '../db'

// GET /api/store-config
export const getStoreConfig = async (_req: Request, res: Response): Promise<void> => {
    try {
        const result = await query(
            `SELECT key, value, description
             FROM store_config
             ORDER BY key ASC`,
        )
        const config: Record<string, string> = {}
        for (const row of result.rows) {
            config[String(row.key)] = String(row.value)
        }
        res.json(config)
    } catch {
        res.status(500).json({ message: 'Error obteniendo configuración de la tienda' })
    }
}
