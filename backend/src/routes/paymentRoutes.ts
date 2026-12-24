import { Router } from 'express'
import {
    createPaymentOrder,
    getPaymentOrderStatus,
    mpWebhook,
} from '../controllers/paymentController'
import { authMiddleware } from '../middleware/auth'

const router = Router()

// El webhook no lleva auth porque lo llama MP directamente
router.post('/webhook', mpWebhook)

router.post('/create-order', authMiddleware, createPaymentOrder)
router.get('/orders/:orderNumber', authMiddleware, getPaymentOrderStatus)

export default router
