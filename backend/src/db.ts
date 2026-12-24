import fs from 'node:fs'
import path from 'node:path'
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg'

let pool: Pool | undefined

const getPool = (): Pool => {
    if (!pool) {
        const connectionString = process.env.DATABASE_URL
        if (!connectionString) throw new Error('DATABASE_URL was not defined in .env')
        pool = new Pool({ connectionString })
        pool.on('error', error => console.error('Unexpected PostgreSQL pool error', error))
    }
    return pool
}

export const query = <Row extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: unknown[],
): Promise<QueryResult<Row>> => getPool().query<Row>(text, values)

export const withTransaction = async <Result>(
    action: (client: PoolClient) => Promise<Result>,
): Promise<Result> => {
    const client = await getPool().connect()
    try {
        await client.query('BEGIN')
        const result = await action(client)
        await client.query('COMMIT')
        return result
    } catch (error) {
        await client.query('ROLLBACK')
        throw error
    } finally {
        client.release()
    }
}

export const closeDB = async (): Promise<void> => {
    if (pool) {
        await pool.end()
        pool = undefined
    }
}

export const connectDB = async (): Promise<void> => {
    const client = await getPool().connect()
    try {
        const schema = fs.readFileSync(path.resolve(__dirname, '../sql/schema.sql'), 'utf8')
        await client.query(schema)
        console.log('PostgreSQL connected and schema ready')
    } finally {
        client.release()
    }
}

export default connectDB
