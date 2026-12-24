import { configService } from '../services/configService'

export interface CategoryMenu {
    readonly name: string
    readonly items: readonly string[]
}

// Extracción de tipos automática
export type MainCategoryName = string
export type SubcategoryName = string

// backend Fetches the category → subcategory tree from backend
export const fetchCategories = async (): Promise<CategoryMenu[]> => {
    return configService.getCategories()
}
