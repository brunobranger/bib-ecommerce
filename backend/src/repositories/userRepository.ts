import { query } from '../db'
import { mapUser, mapUserAddress } from '../serializers'

export const getUserById = async (userId: string, includePassword = false) => {
    const userResult = await query('SELECT * FROM users WHERE id = $1', [userId])
    const user = userResult.rows[0]
    if (!user) return null

    const addressResult = await query(
        'SELECT * FROM user_addresses WHERE user_id = $1 ORDER BY created_at',
        [userId],
    )
    return mapUser({ ...user, addresses: addressResult.rows }, includePassword)
}

export const getUserByEmail = async (email: string) => {
    const userResult = await query('SELECT * FROM users WHERE email = $1', [email])
    const user = userResult.rows[0]
    if (!user) return null

    const addressResult = await query(
        'SELECT * FROM user_addresses WHERE user_id = $1 ORDER BY created_at',
        [user.id],
    )
    return {
        ...mapUser({ ...user, addresses: addressResult.rows }, true),
        password: String(user.password),
        addresses: addressResult.rows.map(mapUserAddress),
    }
}
