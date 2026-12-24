import express from 'express'
import path from 'node:path'
import cors from 'cors'
import morgan from 'morgan'
import dotenv from 'dotenv'
import connectDB from './db'

import productRoutes from './routes/productRoutes'
import categoryRoutes from './routes/categoryRoutes'
import authRoutes from './routes/authRoutes'
import userRoutes from './routes/userRoutes'
import cartRoutes from './routes/cartRoutes'
import orderRoutes from './routes/orderRoutes'
import paymentRoutes from './routes/paymentRoutes'
import shippingCarrierRoutes from './routes/shippingCarrierRoutes'
import paymentMethodRoutes from './routes/paymentMethodRoutes'
import installmentRoutes from './routes/installmentRoutes'
import storeConfigRoutes from './routes/storeConfigRoutes'

dotenv.config()

const app = express()
const PORT = process.env.PORT ?? 3000

// Middleware
app.use(cors())
app.use(express.json())
app.use(morgan('dev'))

// Static product images
app.use('/images', express.static(path.resolve(__dirname, 'images')))

// Routes
app.use('/api/products', productRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/cart', cartRoutes)
app.use('/api/orders', orderRoutes)
app.use('/api/payments', paymentRoutes)
app.use('/api/shipping-carriers', shippingCarrierRoutes)
app.use('/api/payment-methods', paymentMethodRoutes)
app.use('/api/installments', installmentRoutes)
app.use('/api/store-config', storeConfigRoutes)

connectDB()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Server running in ${PORT}`)
        })
    })
    .catch(error => {
        console.error('Error attempting to connect PostgreSQL', error)
        process.exit(1)
    })
