import dotenv from 'dotenv'
import path from 'node:path'
import { connectDB, closeDB } from '../db'

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

export async function connectTestDB(): Promise<void> {
    await connectDB()
}

export async function closeTestDB(): Promise<void> {
    await closeDB()
}
