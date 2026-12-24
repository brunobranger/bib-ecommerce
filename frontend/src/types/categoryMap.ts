export const CATEGORY_MAP_ES: Record<string, string> = {
    Cases: 'Gabinetes',
    Cooling: 'Refrigeración',
    'Graphics Cards': 'Placas de video',
    Monitors: 'Monitores',
    Motherboards: 'Motherboards',
    Outlet: 'Outlet',
    Peripherals: 'Periféricos',
    'Power Supplies': 'Fuentes',
    Processors: 'Procesadores',
    RAM: 'Memorias RAM',
    Storage: 'Almacenamiento',
}

export const SUBCATEGORY_MAP_ES: Record<string, string> = {
    'CPU Coolers': 'Disipadores CPU',
    Fans: 'Ventiladores',
    'Liquid Cooling': 'Refrigeración Líquida',
    'Thermal Paste': 'Pasta Térmica',
    'Mouse Pads': 'Alfombrillas',
    Headphones: 'Auriculares',
    Microphones: 'Micrófonos',
    'Gaming Mice': 'Mouses Gaming',
    'Mechanical Keyboards': 'Teclados Mecánicos',
    RGB: 'Con RGB',
    Minimalist: 'Minimalistas',
    'AMD Radeon': 'AMD Radeon',
    NVIDIA: 'NVIDIA',
    AMD: 'AMD',
    Intel: 'Intel',
    DDR4: 'DDR4',
    DDR5: 'DDR5',
    HDD: 'HDD',
    'SSD M.2 NVMe': 'SSD M.2 NVMe',
    'SSD SATA': 'SSD SATA',
    '1000W': '1000W',
    '650W': '650W',
    '750W': '650W',
    '850W': '850W',
    '1080p': '1080p',
    '2K': '2K',
    '4K': '4K',
}

export const translateCategory = (category: string): string => {
    return CATEGORY_MAP_ES[category] ?? category
}

export const translateSubcategory = (subcategory: string | null): string | null => {
    if (subcategory === null || subcategory === '') return subcategory
    return SUBCATEGORY_MAP_ES[subcategory] ?? subcategory
}
