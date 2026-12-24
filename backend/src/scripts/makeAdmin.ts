import dotenv from 'dotenv'
import path from 'node:path'
import { closeDB, connectDB, query } from '../db'

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const makeAdmin = async (): Promise<void> => {
    const email = process.argv[2]
    if (!email) {
        console.error('Uso: npm run make-admin -- <email>')
        process.exitCode = 1
        return
    }

    try {
        await connectDB()
        const result = await query(
            'UPDATE users SET role = $1, updated_at = NOW() WHERE email = $2 RETURNING full_name, email',
            ['admin', email],
        )
        const user = result.rows[0]
        if (!user) {
            console.error('User not found:', email)
            process.exitCode = 1
            return
        }
        console.log(`${user.full_name} (${user.email}) ahora es admin`)
    } catch (error) {
        console.error('Error updating role:', error)
        process.exitCode = 1
    } finally {
        await closeDB()
    }
}

void makeAdmin()
