import { Router } from 'express'
import { getStoreConfig } from '../controllers/storeConfigController'

const router = Router()

router.get('/', getStoreConfig)

export default router
