import type { QueryResultRow } from 'pg'

export const mapProduct = (row: QueryResultRow) => ({
    _id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    price: Number(row.price),
    priceList: Number(row.price_list),
    stock: Number(row.stock),
    category: String(row.category),
    ...(row.subcategory == null ? {} : { subcategory: String(row.subcategory) }),
    ...(row.image_url == null ? {} : { imageUrl: String(row.image_url) }),
    images: row.images as string[],
    isActive: Boolean(row.is_active),
    creationDate: row.creation_date,
    ...(row.specs == null ? {} : { specs: row.specs as Record<string, unknown> }),
})

export const mapUserAddress = (row: QueryResultRow) => ({
    _id: String(row.id),
    label: String(row.label ?? ''),
    street: String(row.street),
    number: String(row.number),
    floor: String(row.floor ?? ''),
    apartment: String(row.apartment ?? ''),
    city: String(row.city),
    zipCode: String(row.zip_code),
    province: String(row.province),
    isDefault: Boolean(row.is_default),
})

export const mapUser = (row: QueryResultRow, includePassword = false) => ({
    _id: String(row.id),
    clientNumber: String(row.client_number),
    fullName: String(row.full_name),
    email: String(row.email),
    ...(includePassword ? { password: String(row.password) } : {}),
    phone: String(row.phone),
    claseFiscal: String(row.clase_fiscal),
    tipoDocumento: String(row.tipo_documento),
    dni: String(row.dni),
    province: String(row.province),
    address: String(row.address),
    postalCode: String(row.postal_code),
    role: String(row.role),
    addresses: (row.addresses as QueryResultRow[] | undefined)?.map(mapUserAddress) ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
})

export const mapCart = (row: QueryResultRow, items: QueryResultRow[]) => ({
    _id: String(row.id),
    userId: String(row.user_id),
    items: items.map(item => ({
        _id: String(item.id),
        productId: String(item.product_id),
        name: String(item.name),
        slug: String(item.slug),
        ...(item.image_url == null ? {} : { imageUrl: String(item.image_url) }),
        price: Number(item.price),
        priceList: Number(item.price_list),
        quantity: Number(item.quantity),
        stock: Number(item.stock),
        category: String(item.category),
    })),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
})

export const mapOrder = (row: QueryResultRow, items: QueryResultRow[]) => ({
    _id: String(row.id),
    orderNumber: String(row.order_number),
    userId: String(row.user_id),
    items: items.map(item => ({
        _id: String(item.id),
        productId: String(item.product_id),
        name: String(item.name),
        slug: String(item.slug),
        ...(item.image_url == null ? {} : { imageUrl: String(item.image_url) }),
        price: Number(item.price),
        quantity: Number(item.quantity),
    })),
    shippingOption: String(row.shipping_option),
    ...(row.carrier == null ? {} : { carrier: String(row.carrier) }),
    shippingCost: Number(row.shipping_cost),
    ...(row.delivery_street == null
        ? {}
        : {
              deliveryAddress: {
                  street: String(row.delivery_street),
                  city: String(row.delivery_city),
                  zip: String(row.delivery_zip),
                  name: String(row.delivery_name),
                  phone: String(row.delivery_phone),
              },
          }),
    paymentMethod: String(row.payment_method),
    subtotal: Number(row.subtotal),
    total: Number(row.total),
    status: String(row.status),
    ...(row.payment_expires_at == null ? {} : { paymentExpiresAt: row.payment_expires_at }),
    ...(row.cancelled_reason == null ? {} : { cancelledReason: String(row.cancelled_reason) }),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
})
