import { Router } from 'express'
import { getInstallments } from '../controllers/installmentController'

const router = Router()

router.get('/', getInstallments)

export default router
