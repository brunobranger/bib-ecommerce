import type { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { query } from '../db'
import { mapUser } from '../serializers'
import { getUserByEmail, getUserById } from '../repositories/userRepository'

const generateToken = (userId: string, role: string): string => {
    const secret = process.env.JWT_SECRET
    if (!secret) throw new Error('JWT_SECRET not defined')
    return jwt.sign({ userId, role }, secret, { expiresIn: '7d' })
}

// POST /api/auth/register
export const register = async (req: Request, res: Response): Promise<void> => {
    try {
        const { fullName, email, password } = req.body
        const existingUser = await getUserByEmail(email)
        if (existingUser) {
            res.status(400).json({ message: 'Email already registered' })
            return
        }

        const clientNumberResult = await query(
            "SELECT LPAD(nextval('users_client_number_seq')::text, 6, '0') AS client_number",
        )
        const hashedPassword = await bcrypt.hash(password, 10)
        const userResult = await query(
            `INSERT INTO users (client_number, full_name, email, password)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [clientNumberResult.rows[0]!.client_number, fullName, email, hashedPassword],
        )
        const user = mapUser(userResult.rows[0]!)
        const token = generateToken(user._id, user.role)

        res.status(201).json({
            token,
            user: {
                id: user._id,
                clientNumber: user.clientNumber,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
            },
        })
    } catch (error) {
        if (isUniqueViolation(error)) {
            res.status(400).json({ message: 'Email already registered' })
            return
        }
        res.status(500).json({ message: 'Register error' })
    }
}

// POST /api/auth/login
export const login = async (req: Request, res: Response): Promise<void> => {
    try {
        const { email, password } = req.body
        const user = await getUserByEmail(email)
        if (!user) {
            res.status(401).json({ message: 'Invalid credentials' })
            return
        }

        const isMatch = await bcrypt.compare(password, user.password)
        if (!isMatch) {
            res.status(401).json({ message: 'Invalid credentials' })
            return
        }

        const token = generateToken(user._id, user.role)
        res.json({
            token,
            user: {
                id: user._id,
                clientNumber: user.clientNumber,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
            },
        })
    } catch {
        res.status(500).json({ message: 'Login error' })
    }
}

// GET /api/auth/me
export const me = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = (req as { userId?: string }).userId
        if (!userId) {
            res.status(401).json({ message: 'Token requerido' })
            return
        }
        const user = await getUserById(userId)
        if (!user) {
            res.status(404).json({ message: 'User not found' })
            return
        }
        res.json(user)
    } catch {
        res.status(500).json({ message: 'Error obtaining the user' })
    }
}

const isUniqueViolation = (error: unknown): boolean =>
    typeof error === 'object' && error !== null && 'code' in error && error.code === '23505'
