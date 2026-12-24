-- Order/payment state model: separate payment state and add expiration for MP reservations.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders
    ADD CONSTRAINT orders_status_check CHECK (
        status IN (
            'pending',              -- legacy
            'pending_payment',      -- Mercado Pago: waiting for provider confirmation
            'awaiting_transfer',    -- bank transfer/cash: waiting for customer transfer
            'transfer_submitted',   -- customer notified transfer / proof submitted, under review
            'confirmed',            -- paid/confirmed
            'shipped',
            'delivered',
            'cancelled'
        )
    );

ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_expires_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_reason TEXT;

-- Backfill legacy pending orders.
UPDATE orders
SET status = 'pending_payment',
    payment_expires_at = COALESCE(payment_expires_at, created_at + interval '30 minutes')
WHERE status = 'pending' AND payment_method = 'mercado_pago';

UPDATE orders
SET status = 'awaiting_transfer'
WHERE status = 'pending' AND payment_method IN ('bank_deposit', 'cash');

-- Legacy credit_card "pending" orders were never charged by this app; leave as pending for manual review.
