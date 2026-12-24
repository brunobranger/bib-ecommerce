import { useState, useEffect, useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router'
import ProductCard from './ProductCard'
import type { Product } from '../../types/product'
import type { CategoryMenu } from '../../types/category'
import { fetchCategories } from '../../types/category'
import {
    translateCategory,
    translateSubcategory,
} from '../../types/categoryMap'
import CustomDropdown from '../common/CustomDropdown'
import { Link } from 'react-router'
import { productService } from '../../services/productService'

const formatSlug = (text: string) => text.toLowerCase().replace(/\s+/g, '-')

// ─── Sidebar for /products ────
const CategorySidebar = ({ categories }: { categories: CategoryMenu[] }) => {
    const [expanded, setExpanded] = useState<Set<string>>(
        new Set(categories.map(c => c.name)),
    )

    const toggle = (name: string) => {
        setExpanded(prev => {
            const next = new Set(prev)
            next.has(name) ? next.delete(name) : next.add(name)
            return next
        })
    }

    return (
        <ul className="space-y-0">
            <li className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">
                Todas las Categorías
            </li>
            {categories.map(category => {
                const slug = formatSlug(category.name)
                const isOpen = expanded.has(category.name)
                const hasItems = category.items && category.items.length > 0

                return (
                    <li key={category.name}>
                        <div className="flex items-center justify-between group">
                            <Link
                                to={`/category/${slug}`}
                                className="text-sm font-black uppercase tracking-widest text-gray-900 hover:text-cyan-600 transition-colors cursor-pointer block py-1.5 flex-1"
                            >
                                {translateCategory(category.name)}
                            </Link>
                            {hasItems && (
                                <button
                                    onClick={() => toggle(category.name)}
                                    className="p-1 text-gray-400 hover:text-cyan-600 transition-colors"
                                    aria-label={isOpen ? 'Contraer' : 'Expandir'}
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        strokeWidth={2.5}
                                        stroke="currentColor"
                                        className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            d="m19.5 8.25-7.5 7.5-7.5-7.5"
                                        />
                                    </svg>
                                </button>
                            )}
                        </div>
                        {hasItems && isOpen && (
                            <ul className="mb-1 border-l border-gray-200 ml-1 pl-3 space-y-0">
                                {category.items.map(subItem => (
                                    <li key={subItem}>
                                        <Link
                                            to={`/category/${slug}/${formatSlug(subItem)}`}
                                            className="text-xs text-gray-500 hover:text-cyan-600 transition-colors py-1 block"
                                        >
                                            {translateSubcategory(subItem)}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </li>
                )
            })}
        </ul>
    )
}

// ─── Componente principal ────
const ProductsSection = () => {
    const { categorySlug, subcategorySlug, slug } = useParams()
    const [searchParams, setSearchParams] = useSearchParams()
    const searchQuery = searchParams.get('search') || ''
    const sortBy = searchParams.get('sort') || 'relevance'

    const [products, setProducts] = useState<Product[]>([])
    const [categories, setCategories] = useState<CategoryMenu[]>([])
    const [categoriesLoading, setCategoriesLoading] = useState(true)
    const [loading, setLoading] = useState(true)

    const activeSlug = categorySlug ?? slug

    const currentCategory = categories.find(cat => formatSlug(cat.name) === activeSlug)
    const currentSubcategory = subcategorySlug
        ? currentCategory?.items.find(item => formatSlug(item) === subcategorySlug)
        : undefined

    useEffect(() => {
        fetchCategories()
            .then(setCategories)
            .finally(() => setCategoriesLoading(false))
    }, [])

    useEffect(() => {
        if (categoriesLoading) return
        setLoading(true)
        productService
            .getAll({
                category: currentCategory?.name,
                subcategory: currentSubcategory,
                search: searchQuery || undefined,
                sort: sortBy,
            })
            .then(setProducts)
            .catch(() => setProducts([]))
            .finally(() => setLoading(false))
    }, [currentCategory?.name, currentSubcategory, searchQuery, sortBy, categoriesLoading])

    // 👇 Sorting en el frontend
    const sortedProducts = useMemo(() => {
        const sorted = [...products]
        switch (sortBy) {
            case 'price_asc':
                return sorted.sort((a, b) => a.price - b.price)
            case 'price_desc':
                return sorted.sort((a, b) => b.price - a.price)
            case 'newest':
                return sorted.sort(
                    (a, b) =>
                        new Date(b.creationDate).getTime() - new Date(a.creationDate).getTime(),
                )
            default: // 'relevance' — respects the backend order
                return sorted
        }
    }, [products, sortBy])

    const handleSort = (newSort: string) => {
        setSearchParams(prev => {
            const next = new URLSearchParams(prev)
            next.set('sort', newSort)
            return next
        })
    }

    const pageTitle = searchQuery
        ? `Resultados: ${searchQuery}`
        : currentSubcategory
          ? translateSubcategory(currentSubcategory)
          : currentCategory
            ? translateCategory(currentCategory.name)
            : 'Productos'

    if (categoriesLoading) {
        return (
            <div className="w-full max-w-7xl mx-auto py-12 px-6">
                <div className="flex items-center justify-center min-h-[50vh]">
                    <p className="text-sm text-gray-400">Cargando categorías...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="w-full max-w-7xl mx-auto py-12 px-6">
            <section>
                {/* Titulo y filtrado */}
                <div className="flex items-end justify-between mb-10 border-b border-gray-800 pb-8">
                    <div>
                        <h2 className="text-black text-3xl font-black uppercase tracking-tighter leading-none">
                            {pageTitle}
                        </h2>
                        <div className="flex gap-2 items-center mt-1">
                            {currentCategory && (
                                <p className="text-sm text-gray-400">
                                    <Link
                                        to={`/category/${activeSlug}`}
                                        className="hover:text-cyan-600 transition-colors"
                                    >
                                        {translateCategory(currentCategory.name)}
                                    </Link>
                                    {currentSubcategory && (
                                        <>
                                            {' / '}
                                            <span className="text-cyan-600">
                                                {translateSubcategory(currentSubcategory)}
                                            </span>
                                        </>
                                    )}
                                </p>
                            )}
                            {searchQuery && (
                                <p className="text-sm text-gray-400">
                                    Mostrando {sortedProducts.length} resultados{' '}
                                </p>
                            )}
                        </div>
                    </div>
                    <div>
                        <CustomDropdown currentSort={sortBy} onSortChange={handleSort} />
                    </div>
                </div>

                {/* Sidebar + Productos */}
                <div className="flex flex-col md:flex-row gap-12">
                    <aside className="w-full md:w-64 shrink-0">
                        <ul className="space-y-2">
                            {activeSlug && currentCategory ? (
                                <>
                                    <li className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">
                                        Filtros de {translateCategory(currentCategory.name)}
                                    </li>
                                    <li>
                                        <Link
                                            to={`/category/${activeSlug}`}
                                            className={`text-sm cursor-pointer transition-colors py-1 block ${
                                                !subcategorySlug
                                                    ? 'text-cyan-600 font-bold'
                                                    : 'text-gray-600 hover:text-cyan-600'
                                            }`}
                                        >
                                            Todos
                                        </Link>
                                    </li>
                                    {currentCategory.items.map(subItem => {
                                        const subItemSlug = formatSlug(subItem)
                                        const isActive = subItemSlug === subcategorySlug
                                        return (
                                            <li key={subItem}>
                                                <Link
                                                    to={`/category/${activeSlug}/${subItemSlug}`}
                                                    className={`text-sm cursor-pointer transition-colors py-1 block ${
                                                        isActive
                                                            ? 'text-cyan-600 font-bold'
                                                            : 'text-gray-600 hover:text-cyan-600'
                                                    }`}
                                                >
                                                    {translateSubcategory(subItem)}
                                                </Link>
                                            </li>
                                        )
                                    })}
                                </>
                            ) : (
                                <li className="list-none">
                                    <CategorySidebar categories={categories} />
                                </li>
                            )}
                        </ul>
                    </aside>

                    {/* Grid de productos */}
                    <div className="flex-1">
                        {loading ? (
                            <div className="py-20 text-center">
                                <p className="text-gray-400 font-medium">Cargando productos...</p>
                            </div>
                        ) : sortedProducts.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                                {sortedProducts.map(
                                    (
                                        product: Product,
                                    ) => (
                                        <ProductCard key={product.id} product={product} />
                                    ),
                                )}
                            </div>
                        ) : (
                            <div className="py-20 text-center border-2 border-dashed border-gray-200 rounded-xl">
                                <p className="text-gray-500 font-medium">
                                    No se encontraron productos con estos criterios.
                                </p>
                                <Link
                                    to="/products"
                                    className="text-cyan-600 text-sm font-bold mt-4 block hover:underline"
                                >
                                    Ver todo el catálogo
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </section>
        </div>
    )
}

export default ProductsSection
