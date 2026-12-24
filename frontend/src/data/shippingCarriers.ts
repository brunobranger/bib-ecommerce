import type { Carrier } from '../types/carrier'
import { configService } from '../services/configService'

export const fetchShippingCarriers = async (): Promise<Carrier[]> => {
    const carriers = await configService.getShippingCarriers()
    return carriers.map(c => ({ id: c.id, name: c.name, price: c.price }))
}
