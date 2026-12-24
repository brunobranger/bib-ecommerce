import { Router } from 'express'
import {
    createOrder,
    getMyOrders,
    getOrderByNumber,
    markTransferSubmitted,
} from '../controllers/orderController'
import { authMiddleware } from '../middleware/auth'

const router = Router()

router.use(authMiddleware)

router.post('/', createOrder)
router.get('/', getMyOrders)
router.get('/:orderNumber', getOrderByNumber)
router.post('/:orderNumber/transfer-submitted', markTransferSubmitted)

export default router
