CREATE SEQUENCE IF NOT EXISTS users_client_number_seq;

CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    price NUMERIC(14, 2) NOT NULL CHECK (price >= 0),
    price_list NUMERIC(14, 2) NOT NULL CHECK (price_list >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    category TEXT NOT NULL,
    subcategory TEXT,
    image_url TEXT,
    images TEXT[] NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    creation_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    specs JSONB
);

CREATE INDEX IF NOT EXISTS products_category_idx ON products (category);
CREATE INDEX IF NOT EXISTS products_active_creation_idx ON products (is_active, creation_date DESC);

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    client_number TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    clase_fiscal TEXT NOT NULL DEFAULT 'Consumidor Final',
    tipo_documento TEXT NOT NULL DEFAULT 'DNI',
    dni TEXT NOT NULL DEFAULT '',
    province TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    postal_code TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

SELECT setval(
    'users_client_number_seq',
    GREATEST(
        COALESCE(
            (SELECT MAX(client_number::BIGINT) FROM users WHERE client_number ~ '^[0-9]+$'),
            0
        ),
        1
    ),
    EXISTS (SELECT 1 FROM users WHERE client_number ~ '^[0-9]+$')
);

CREATE TABLE IF NOT EXISTS user_addresses (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    label TEXT NOT NULL DEFAULT '',
    street TEXT NOT NULL,
    number TEXT NOT NULL,
    floor TEXT NOT NULL DEFAULT '',
    apartment TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL,
    zip_code TEXT NOT NULL,
    province TEXT NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS user_addresses_user_idx ON user_addresses (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS user_addresses_one_default_idx
    ON user_addresses (user_id) WHERE is_default = TRUE;

CREATE TABLE IF NOT EXISTS carts (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    user_id TEXT NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS cart_items (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    cart_id TEXT NOT NULL REFERENCES carts (id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    image_url TEXT,
    price NUMERIC(14, 2) NOT NULL,
    price_list NUMERIC(14, 2) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    stock INTEGER NOT NULL CHECK (stock >= 0),
    category TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (cart_id, product_id)
);

CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    order_number TEXT NOT NULL UNIQUE,
    user_id TEXT NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    shipping_option TEXT NOT NULL CHECK (shipping_option IN ('pickup', 'delivery')),
    carrier TEXT,
    shipping_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    delivery_street TEXT,
    delivery_city TEXT,
    delivery_zip TEXT,
    delivery_name TEXT,
    delivery_phone TEXT,
    payment_method TEXT NOT NULL CHECK (
        payment_method IN ('cash', 'bank_deposit', 'credit_card', 'mercado_pago')
    ),
    subtotal NUMERIC(14, 2) NOT NULL,
    total NUMERIC(14, 2) NOT NULL,
    mp_order_id TEXT,
    mp_checkout_url TEXT,
    mp_idempotency_key TEXT NOT NULL DEFAULT gen_random_uuid()::text,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (
        status IN (
            'pending',
            'pending_payment',
            'awaiting_transfer',
            'transfer_submitted',
            'confirmed',
            'shipped',
            'delivered',
            'cancelled'
        )
    ),
    payment_expires_at TIMESTAMPTZ,
    cancelled_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS mp_order_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS mp_checkout_url TEXT;
ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS mp_idempotency_key TEXT NOT NULL DEFAULT gen_random_uuid()::text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_expires_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_reason TEXT;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders
    ADD CONSTRAINT orders_status_check CHECK (
        status IN (
            'pending',
            'pending_payment',
            'awaiting_transfer',
            'transfer_submitted',
            'confirmed',
            'shipped',
            'delivered',
            'cancelled'
        )
    );
CREATE UNIQUE INDEX IF NOT EXISTS orders_mp_order_id_idx
    ON orders (mp_order_id) WHERE mp_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS orders_user_created_idx ON orders (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    order_id TEXT NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    image_url TEXT,
    price NUMERIC(14, 2) NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id);

CREATE TABLE IF NOT EXISTS shipping_carriers (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL,
    price NUMERIC(14, 2) NOT NULL CHECK (price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_methods (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    label TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bank_details (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    bank TEXT NOT NULL,
    account_type TEXT NOT NULL,
    cbu TEXT NOT NULL,
    alias TEXT NOT NULL,
    holder TEXT NOT NULL,
    cuit TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS installments (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    label TEXT NOT NULL,
    delta NUMERIC(5, 4) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
