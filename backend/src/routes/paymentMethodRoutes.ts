import { Router } from 'express'
import { getPaymentMethods, getBankDetails } from '../controllers/paymentMethodController'

const router = Router()

router.get('/', getPaymentMethods)
router.get('/bank-deposit', getBankDetails)

export default router
