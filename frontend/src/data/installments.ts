import { configService } from '../services/configService'

export interface Installment {
    id: string
    label: string
    delta: number
}

export const fetchInstallments = async (): Promise<Installment[]> => {
    return configService.getInstallments()
}
