import { Router } from 'express'
import { getShippingCarriers } from '../controllers/shippingCarrierController'

const router = Router()

router.get('/', getShippingCarriers)

export default router
