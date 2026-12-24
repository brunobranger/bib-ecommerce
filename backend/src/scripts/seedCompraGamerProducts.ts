import dotenv from 'dotenv'
import fs from 'node:fs/promises'
import path from 'node:path'
import { closeDB, connectDB, query, withTransaction } from '../db'

dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const CG_PRODUCTS_URL = 'https://static.compragamer.com/productos'
const CG_MARCAS_URL = 'https://static.compragamer.com/marcas'
const CG_IMAGE_BASE = 'https://imagenes.compragamer.com/productos/compragamer_Imganen_general_'
const IMAGES_DIR = path.resolve(__dirname, '../images/cg')
const PRODUCTS_PER_CATEGORY = 14
const OUTLET_PRODUCTS = 10
const DOWNLOAD_CONCURRENCY = 6

interface CGProduct {
    id_producto: number
    nombre: string
    id_categoria: number
    id_subcategoria: number
    id_marca: number
    precioEspecial: number
    precioLista: number
    stock: number
    vendible: number
    es_outlet: boolean
    imagenes?: { nombre: string; orden: number }[]
}

interface CGBrand {
    id: number
    nombre: string
}

interface SelectedProduct {
    cg: CGProduct
    category: string
    subcategory: string | null
    brand: string
    imageFile: string
    imageUrl: string
}

const categoryBySubcategory: Record<number, string> = {
    27: 'Procesadores',
    48: 'Procesadores',
    6: 'Placas de video',
    62: 'Placas de video',
    116: 'Placas de video',
    15: 'Memorias RAM',
    81: 'Almacenamiento',
    19: 'Almacenamiento',
    26: 'Motherboards',
    49: 'Motherboards',
    34: 'Fuentes',
    7: 'Gabinetes',
    36: 'Refrigeración',
    35: 'Refrigeración',
    67: 'Refrigeración',
    5: 'Monitores',
    39: 'Periféricos',
    2: 'Periféricos',
    8: 'Periféricos',
    13: 'Periféricos',
    74: 'Periféricos',
    38: 'Periféricos',
}

const inferSubcategory = (cg: CGProduct): string | null => {
    const name = cg.nombre
    switch (cg.id_subcategoria) {
        case 27:
            return 'AMD'
        case 48:
            return 'Intel'
        case 6:
            return 'NVIDIA'
        case 62:
            return 'AMD Radeon'
        case 116:
            return 'Intel'
        case 15:
            return /DDR5/i.test(name) ? 'DDR5' : 'DDR4'
        case 81:
            return /M\.2|NVMe/i.test(name) ? 'SSD M.2 NVMe' : 'SSD SATA'
        case 19:
            return 'HDD'
        case 26:
        case 49:
            return null
        case 34: {
            const watt = name.match(/\b(\d{3,4})\s*W\b/i)?.[1]
            const allowed = ['500W', '650W', '750W', '850W', '1000W']
            if (!watt) return null
            const value = Number(watt)
            return allowed.reduce((closest, current) =>
                Math.abs(Number(current.slice(0, -1)) - value) <
                Math.abs(Number(closest.slice(0, -1)) - value)
                    ? current
                    : closest,
            )
        }
        case 7:
            if (/RGB|ARGB|FRGB/i.test(name)) return 'Con RGB'
            if (/Mini ITX|Mini Tower/i.test(name)) return 'Mini Tower'
            if (/Full Tower/i.test(name)) return 'Full Tower'
            if (/Mid Tower|ATX/i.test(name)) return 'Mid Tower'
            return 'Minimalistas'
        case 36:
            return /Water Cooler|L[ií]quida|AIO|\b(240|360)\b/i.test(name)
                ? 'Refrigeración Líquida'
                : 'Coolers CPU'
        case 35:
            return 'Ventiladores'
        case 67:
            return 'Pasta Térmica'
        case 5:
            if (/4K|UHD|2160/i.test(name)) return '4K'
            if (/2K|QHD|1440/i.test(name)) return '2K'
            return '1080p'
        case 39:
            return 'Teclados Mecánicos'
        case 2:
            return 'Mouse Gaming'
        case 8:
            return 'Auriculares'
        case 13:
            return 'Webcams'
        case 74:
            return 'Micrófonos'
        case 38:
            return 'Alfombrillas'
        default:
            return null
    }
}

const normalize = (value: string): string =>
    value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .trim()
        .replace(/\s+/g, ' ')

const tokenize = (value: string): Set<string> =>
    new Set(normalize(value).split(' ').filter(token => token.length > 1))

const modelCodes = (value: string): Set<string> =>
    new Set(
        normalize(value)
            .split(' ')
            .filter(
                token =>
                    /^[a-z]{1,6}\d{2,5}[a-z]{0,3}$/.test(token) &&
                    !/^(ddr\d|usb\d|pcie\d|sata\d|\d+w|\d+mhz)$/.test(token),
            ),
    )

const generateSlug = (name: string): string =>
    normalize(name).replace(/\s+/g, '-')

const isDuplicate = (cg: CGProduct, existing: { name: string; slug: string }[]): boolean => {
    const candidateTokens = tokenize(cg.nombre)
    const candidateSlug = generateSlug(cg.nombre)
    const candidateCodes = modelCodes(cg.nombre)

    return existing.some(product => {
        if (product.slug === candidateSlug) return true

        const tokens = tokenize(product.name)
        const shared = [...candidateTokens].filter(token => tokens.has(token)).length
        const union = new Set([...candidateTokens, ...tokens]).size
        if (union > 0 && shared / union >= 0.6) return true

        const codes = modelCodes(product.name)
        const sharedCodes = [...candidateCodes].filter(code => codes.has(code))
        return sharedCodes.length > 0 && shared >= 3
    })
}

const getLocalImageUrl = (imageFile: string): string => {
    const base = process.env.BACKEND_URL ?? `http://localhost:${process.env.PORT ?? 3000}`
    return `${base.replace(/\/$/, '')}/images/cg/${encodeURIComponent(imageFile)}`
}

const getRemoteImageUrl = (cg: CGProduct): string => {
    const imageName = cg.imagenes?.[0]?.nombre
    if (!imageName) return ''
    return `${CG_IMAGE_BASE}${imageName}.jpg`
}

const selectProducts = (
    all: CGProduct[],
    brands: Map<number, string>,
    existing: { name: string; slug: string }[],
): SelectedProduct[] => {
    const valid = all.filter(
        cg =>
            cg.vendible === 1 &&
            cg.stock > 0 &&
            cg.precioEspecial > 0 &&
            !!cg.imagenes?.[0]?.nombre &&
            (categoryBySubcategory[cg.id_subcategoria] !== undefined || cg.es_outlet),
    )

    const selected: SelectedProduct[] = []
    const usedIds = new Set<number>()

    const toSelected = (
        cg: CGProduct,
        category: string,
        subcategory: string | null,
        imageFile: string,
        imageUrl: string,
    ): SelectedProduct => ({
        cg,
        category,
        subcategory,
        brand: brands.get(cg.id_marca) ?? '',
        imageFile,
        imageUrl,
    })

    const byCategory = new Map<string, CGProduct[]>()
    for (const cg of valid) {
        const category = categoryBySubcategory[cg.id_subcategoria]
        if (!category) continue
        const list = byCategory.get(category) ?? []
        list.push(cg)
        byCategory.set(category, list)
    }

    for (const [category, list] of byCategory) {
        const buckets = new Map<string, CGProduct[]>()
        for (const cg of list.sort((a, b) => a.id_producto - b.id_producto)) {
            if (isDuplicate(cg, existing)) continue
            const sub = inferSubcategory(cg) ?? 'sin-subcategoria'
            const bucket = buckets.get(sub) ?? []
            bucket.push(cg)
            buckets.set(sub, bucket)
        }

        let added = 0
        const keys = [...buckets.keys()].sort()
        let round = 0
        while (added < PRODUCTS_PER_CATEGORY && round < 50) {
            let progressed = false
            for (const key of keys) {
                const cg = buckets.get(key)?.[round]
                if (!cg) continue
                progressed = true
                if (usedIds.has(cg.id_producto)) continue
                const imageFile = `${cg.id_producto}.jpg`
                const localUrl = getLocalImageUrl(imageFile)
                const remoteUrl = getRemoteImageUrl(cg)
                selected.push(toSelected(cg, category, inferSubcategory(cg), imageFile, localUrl))
                usedIds.add(cg.id_producto)
                added++
                if (added >= PRODUCTS_PER_CATEGORY) break
            }
            if (!progressed) break
            round++
        }
    }

    let outletAdded = 0
    for (const cg of valid
        .filter(cg => cg.es_outlet)
        .sort((a, b) => a.id_producto - b.id_producto)) {
        if (outletAdded >= OUTLET_PRODUCTS) break
        if (usedIds.has(cg.id_producto) || isDuplicate(cg, existing)) continue
        const imageFile = `${cg.id_producto}.jpg`
        const localUrl = getLocalImageUrl(imageFile)
        const remoteUrl = getRemoteImageUrl(cg)
        selected.push(toSelected(cg, 'Outlet', null, imageFile, localUrl))
        usedIds.add(cg.id_producto)
        outletAdded++
    }

    return selected
}

const downloadImages = async (products: SelectedProduct[]): Promise<SelectedProduct[]> => {
    await fs.mkdir(IMAGES_DIR, { recursive: true })
    const results: SelectedProduct[] = []

    for (let i = 0; i < products.length; i += DOWNLOAD_CONCURRENCY) {
        const batch = products.slice(i, i + DOWNLOAD_CONCURRENCY)
        const batchResults = await Promise.all(
            batch.map(async product => {
                const dest = path.join(IMAGES_DIR, product.imageFile)
                try {
                    const stat = await fs.stat(dest)
                    if (stat.size > 0) return product
                } catch {
                    // Archivo todavía no existe
                }

                try {
                    const imageName = product.cg.imagenes?.[0]?.nombre
                    if (!imageName) return product
                    const response = await fetch(`${CG_IMAGE_BASE}${imageName}.jpg`, {
                        signal: AbortSignal.timeout(20000),
                    })
                    if (!response.ok) return product
                    const buffer = Buffer.from(await response.arrayBuffer())
                    if (buffer.length === 0) return product
                    await fs.writeFile(dest, buffer)
                    return product
                } catch (error) {
                    console.warn(`Fallo al descargar ${product.cg.nombre}, usando remoto:`, error)
                    return product
                }
            }),
        )
        results.push(...batchResults)
    }

    return results
}

const seed = async (): Promise<void> => {
    try {
        await connectDB()
        const [{ rows: existing }, productsResponse, brandsResponse] = await Promise.all([
            query<{ name: string; slug: string }>('SELECT name, slug FROM products'),
            fetch(CG_PRODUCTS_URL, { signal: AbortSignal.timeout(30000) }),
            fetch(CG_MARCAS_URL, { signal: AbortSignal.timeout(30000) }),
        ])

        if (!productsResponse.ok) throw new Error(`Error fetching products: ${productsResponse.status}`)
        const cgProducts = (await productsResponse.json()) as CGProduct[]
        const brands = new Map<number, string>()
        if (brandsResponse.ok) {
            const cgBrands = (await brandsResponse.json()) as CGBrand[]
            for (const brand of cgBrands) brands.set(brand.id, brand.nombre)
        }

        const selected = selectProducts(cgProducts, brands, existing)
        console.log(`Seleccionados ${selected.length} productos de Compra Gamer`)
        const withImages = await downloadImages(selected)

        // Si alguna imagen no se pudo descargar localmente, usar URL remota como fallback
        const finalProducts = await Promise.all(
            withImages.map(async product => {
                const dest = path.join(IMAGES_DIR, product.imageFile)
                const localUrl = getLocalImageUrl(product.imageFile)
                const remoteUrl = getRemoteImageUrl(product.cg)
                const hasLocalImage = await fs
                    .access(dest)
                    .then(() => true)
                    .catch(() => false)
                return { ...product, imageUrl: hasLocalImage ? localUrl : remoteUrl }
            }),
        )

        await withTransaction(async client => {
            for (const product of finalProducts) {
                await client.query(
                    `INSERT INTO products
                        (name, slug, price, price_list, stock, category, subcategory,
                         image_url, images, is_active, creation_date, specs)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE, NOW(), NULL)
                     ON CONFLICT (slug) DO UPDATE SET
                        name = EXCLUDED.name,
                        price = EXCLUDED.price,
                        price_list = EXCLUDED.price_list,
                        stock = EXCLUDED.stock,
                        category = EXCLUDED.category,
                        subcategory = EXCLUDED.subcategory,
                        image_url = EXCLUDED.image_url,
                        images = EXCLUDED.images,
                        is_active = EXCLUDED.is_active`,
                    [
                        product.cg.nombre.trim(),
                        generateSlug(product.cg.nombre),
                        product.cg.precioEspecial,
                        product.cg.precioLista,
                        Math.min(product.cg.stock, 20),
                        product.category,
                        product.subcategory,
                        product.imageUrl,
                        [product.imageUrl],
                    ],
                )
            }
        })

        console.log(`Cargados ${withImages.length} productos de Compra Gamer`)
    } catch (error) {
        console.error('Error cargando productos de Compra Gamer:', error)
        process.exitCode = 1
    } finally {
        await closeDB()
    }
}

void seed()
