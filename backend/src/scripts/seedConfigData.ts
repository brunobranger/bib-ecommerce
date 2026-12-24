import dotenv from 'dotenv'
import path from 'node:path'
import { closeDB, connectDB, withTransaction } from '../db'

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const seed = async (): Promise<void> => {
    try {
        await connectDB()
        await withTransaction(async client => {
            // ── shipping_carriers ──
            await client.query(
                `INSERT INTO shipping_carriers (name, price, is_active, sort_order)
                 VALUES ($1, $2, TRUE, 1),
                        ($3, $4, TRUE, 2)
                 ON CONFLICT (id) DO NOTHING`,
                ['OCA', 4956, 'Andreani', 5100],
            )

            // ── payment_methods ──
            await client.query(
                `INSERT INTO payment_methods (id, label, description, is_active, sort_order)
                 VALUES ('bank_deposit', 'Transferencia / Depósito bancario', 'Transferí o depositá el monto en nuestra cuenta bancaria', TRUE, 1),
                        ('mercado_pago', 'Mercado Pago', 'Serás redirigido a Mercado Pago para completar el pago', TRUE, 2)
                 ON CONFLICT (id) DO UPDATE SET
                    label = EXCLUDED.label,
                    description = EXCLUDED.description,
                    is_active = EXCLUDED.is_active`,
            )

            // ── bank_details ──
            await client.query(
                `INSERT INTO bank_details (bank, account_type, cbu, alias, holder, cuit, is_active)
                 VALUES ($1, $2, $3, $4, $5, $6, TRUE)
                 ON CONFLICT (id) DO NOTHING`,
                [
                    'Banco Galicia',
                    'Cuenta Corriente',
                    '0070999130000123456789',
                    'BiB.TECH.PAGOS',
                    'BiB Tech Store S.R.L.',
                    '30-12345678-9',
                ],
            )

            // ── installments ──
            await client.query(
                `INSERT INTO installments (id, label, delta, is_active, sort_order)
                 VALUES ('1', '1 pago', -0.05, TRUE, 1),
                        ('3', '3 cuotas', -0.02, TRUE, 2),
                        ('6', '6 cuotas sin interés', 0, TRUE, 3),
                        ('12', '12 cuotas', 0.10, TRUE, 4)
                 ON CONFLICT (id) DO UPDATE SET
                    label = EXCLUDED.label,
                    delta = EXCLUDED.delta,
                    is_active = EXCLUDED.is_active`,
            )

            // ── store_config ──
            await client.query(
                `INSERT INTO store_config (key, value, description, updated_at)
                 VALUES ('guarantee', '24 meses', 'Garantía de los productos', NOW()),
                        ('shipping_text', 'Envíos a todo el país', 'Texto de cobertura de envíos', NOW()),
                        ('store_address', 'Av. Corrientes 1234, CABA', 'Dirección del local físico', NOW()),
                        ('store_hours', 'Lunes a Viernes de 10:00 a 19:00 hs / Sábados de 10:00 a 14:00 hs', 'Horario de atención del local', NOW())
                 ON CONFLICT (key) DO UPDATE SET
                    value = EXCLUDED.value,
                    description = EXCLUDED.description,
                    updated_at = NOW()`,
            )
        })

        console.log('Config data seeded successfully')
    } catch (error) {
        console.error('Error seeding config data:', error)
        process.exitCode = 1
    } finally {
        await closeDB()
    }
}

void seed()
