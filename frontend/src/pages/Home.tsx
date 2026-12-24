import { useState, useEffect } from 'react'
import HeroSection from '../components/layout/HeroSection'
import CarouselSection from '../components/layout/CarouselSection'
import PromoBanners from '../components/layout/PromoBanners'
import { productService } from '../services/productService'
import type { Product } from '../types/product'

const Home = () => {
    const [products, setProducts] = useState<Product[]>([])

    useEffect(() => {
        productService
            .getAll({})
            .then(setProducts)
            .catch(() => setProducts([]))
    }, [])

    return (
        <div>
            <HeroSection />
            <CarouselSection firstPart="Últimos" secondPart="Ingresos" products={products} />
            <PromoBanners />
            <CarouselSection firstPart="Productos" secondPart="Destacados" products={products} />
            <CarouselSection firstPart="Productos en" secondPart="Oferta" products={products} />
        </div>
    )
}

export default Home
