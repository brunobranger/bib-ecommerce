import type { Response } from 'express'
import type { AuthRequest } from '../middleware/auth'
import { query, withTransaction } from '../db'
import { mapUserAddress } from '../serializers'
import { getUserById } from '../repositories/userRepository'
import { HttpError } from '../utils/httpError'

const addressColumns: Record<string, string> = {
    label: 'label',
    street: 'street',
    number: 'number',
    floor: 'floor',
    apartment: 'apartment',
    city: 'city',
    zipCode: 'zip_code',
    province: 'province',
    isDefault: 'is_default',
}

const getAddresses = async (userId: string) => {
    const result = await query(
        'SELECT * FROM user_addresses WHERE user_id = $1 ORDER BY created_at',
        [userId],
    )
    return result.rows.map(mapUserAddress)
}

const respondWithAddressError = (res: Response, error: unknown, message: string): void => {
    if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message })
        return
    }
    res.status(500).json({ message })
}

// GET /api/users/me
export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        const user = await getUserById(req.userId)
        if (!user) {
            res.status(404).json({ message: 'Usuario no encontrado' })
            return
        }
        res.json(user)
    } catch {
        res.status(500).json({ message: 'Error obteniendo perfil' })
    }
}

// PUT /api/users/me
export const updateMe = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        const columns: Record<string, string> = {
            fullName: 'full_name',
            phone: 'phone',
            claseFiscal: 'clase_fiscal',
            tipoDocumento: 'tipo_documento',
            dni: 'dni',
            province: 'province',
            address: 'address',
            postalCode: 'postal_code',
        }
        const assignments: string[] = []
        const values: unknown[] = []
        for (const [field, column] of Object.entries(columns)) {
            if (Object.prototype.hasOwnProperty.call(req.body, field) && req.body[field] !== undefined) {
                values.push(req.body[field])
                assignments.push(`${column} = $${values.length}`)
            }
        }

        if (assignments.length > 0) {
            values.push(req.userId)
            const result = await query(
                `UPDATE users SET ${assignments.join(', ')}, updated_at = NOW()
                 WHERE id = $${values.length} RETURNING id`,
                values,
            )
            if (!result.rows[0]) {
                res.status(404).json({ message: 'Usuario no encontrado' })
                return
            }
        }

        const user = await getUserById(req.userId)
        if (!user) {
            res.status(404).json({ message: 'Usuario no encontrado' })
            return
        }
        res.json(user)
    } catch {
        res.status(500).json({ message: 'Error actualizando perfil' })
    }
}

// POST /api/users/addresses
export const addAddress = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        await withTransaction(async client => {
            const userResult = await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [
                req.userId,
            ])
            if (!userResult.rows[0]) throw new HttpError(404, 'Usuario no encontrado')

            const countResult = await client.query(
                'SELECT COUNT(*)::integer AS count FROM user_addresses WHERE user_id = $1',
                [req.userId],
            )
            const isDefault =
                Number(countResult.rows[0]!.count) === 0 || Boolean(req.body.isDefault)
            if (isDefault) {
                await client.query('UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1', [
                    req.userId,
                ])
            }
            await client.query(
                `INSERT INTO user_addresses
                    (user_id, label, street, number, floor, apartment, city, zip_code, province, is_default)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                [
                    req.userId,
                    req.body.label ?? '',
                    req.body.street,
                    req.body.number,
                    req.body.floor ?? '',
                    req.body.apartment ?? '',
                    req.body.city,
                    req.body.zipCode,
                    req.body.province,
                    isDefault,
                ],
            )
        })
        res.status(201).json(await getAddresses(req.userId))
    } catch (error) {
        respondWithAddressError(res, error, 'Error agregando dirección')
    }
}

// PATCH /api/users/addresses/:addressId
export const updateAddress = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        await withTransaction(async client => {
            const addressResult = await client.query(
                'SELECT * FROM user_addresses WHERE id = $1 AND user_id = $2 FOR UPDATE',
                [req.params.addressId, req.userId],
            )
            if (!addressResult.rows[0]) throw new HttpError(404, 'Dirección no encontrada')

            const assignments: string[] = []
            const values: unknown[] = []
            for (const [field, column] of Object.entries(addressColumns)) {
                if (
                    Object.prototype.hasOwnProperty.call(req.body, field) &&
                    req.body[field] !== undefined
                ) {
                    values.push(field === 'isDefault' ? Boolean(req.body[field]) : req.body[field])
                    assignments.push(`${column} = $${values.length}`)
                }
            }
            if (req.body.isDefault === true) {
                await client.query(
                    'UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1',
                    [req.userId],
                )
            }
            if (assignments.length > 0) {
                values.push(req.params.addressId, req.userId)
                await client.query(
                    `UPDATE user_addresses SET ${assignments.join(', ')}
                     WHERE id = $${values.length - 1} AND user_id = $${values.length}`,
                    values,
                )
            }
        })
        res.json(await getAddresses(req.userId))
    } catch (error) {
        respondWithAddressError(res, error, 'Error actualizando dirección')
    }
}

// DELETE /api/users/addresses/:addressId
export const deleteAddress = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        await withTransaction(async client => {
            const addressResult = await client.query(
                'SELECT is_default FROM user_addresses WHERE id = $1 AND user_id = $2 FOR UPDATE',
                [req.params.addressId, req.userId],
            )
            const address = addressResult.rows[0]
            if (!address) throw new HttpError(404, 'Dirección no encontrada')

            await client.query('DELETE FROM user_addresses WHERE id = $1', [req.params.addressId])
            if (address.is_default) {
                const nextResult = await client.query(
                    `SELECT id FROM user_addresses
                     WHERE user_id = $1 ORDER BY created_at LIMIT 1`,
                    [req.userId],
                )
                if (nextResult.rows[0]) {
                    await client.query('UPDATE user_addresses SET is_default = TRUE WHERE id = $1', [
                        nextResult.rows[0].id,
                    ])
                }
            }
        })
        res.json(await getAddresses(req.userId))
    } catch (error) {
        respondWithAddressError(res, error, 'Error eliminando dirección')
    }
}

// PATCH /api/users/addresses/:addressId/default
export const setDefaultAddress = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        await withTransaction(async client => {
            const addressResult = await client.query(
                'SELECT id FROM user_addresses WHERE id = $1 AND user_id = $2 FOR UPDATE',
                [req.params.addressId, req.userId],
            )
            if (!addressResult.rows[0]) throw new HttpError(404, 'Dirección no encontrada')

            await client.query('UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1', [
                req.userId,
            ])
            await client.query('UPDATE user_addresses SET is_default = TRUE WHERE id = $1', [
                req.params.addressId,
            ])
        })
        res.json(await getAddresses(req.userId))
    } catch (error) {
        respondWithAddressError(res, error, 'Error estableciendo dirección principal')
    }
}
