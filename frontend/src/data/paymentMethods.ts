import type { PaymentMethod } from '../types/paymentMethod'
import { configService } from '../services/configService'

export const fetchPaymentMethods = async (): Promise<PaymentMethod[]> => {
    return configService.getPaymentMethods()
}
