import type { MainCategoryName, SubcategoryName } from './category'
import type { AllProductSpecs } from './specs'
// We define Product with a generic T to accept any type of specs, according to the product
// (this is for the product technical sheet)
export type Product<T = AllProductSpecs> = {
    id: string
    slug: string
    name: string
    price: number
    priceList: number
    stock: number
    category: MainCategoryName
    subcategory?: SubcategoryName
    imageUrl?: string
    images?: string[]
    isActive: boolean
    creationDate: Date
    specs?: T
}
