import { auth } from './firebase';
import {
  ANNUAL_RATE_ARS,
  getCurrentMonthKey,
  getYearMonthKeys,
  GRILL_BG_IMAGE,
  HERO_BG_IMAGE,
  MenuDoc,
  MenuItemDoc,
  MONTHLY_RATE_ARS,
  PRO_ANNUAL_RATE_ARS,
  PRO_MONTHLY_RATE_ARS,
  SubscriptionDoc,
} from '../types/morfi';

export const DEMO_FLAGSHIP_MENU: MenuDoc = {
  slug: 'la-plancha',
  ownerId: 'demo_la_plancha',
  businessName: 'Burger & Lomos La Plancha',
  rubro: 'Hamburguesas & Comidas Rápidas',
  neighborhood: 'Av. San Martín 1240, Mendoza',
  hours: 'Todos los días · 11:30 a 01:30',
  whatsapp: '+54 9 261 555 0142',
  tagline: 'Smash burgers dobles a la plancha, papas con cheddar y combos al toque.',
  coverImage: HERO_BG_IMAGE,
  themePreset: 'burger',
  bgStyle: 'trama',
  isEnabled: true,
  enabledMonths: [getCurrentMonthKey()],
  categories: [
    'Burgers & Combos',
    'Platos Típicos',
    'Pizzas al Molde',
    'Panchos & Papas',
    'Pollo & Bebidas',
  ],
};

export const DEMO_FLAGSHIP_ITEMS: MenuItemDoc[] = [
  {
    id: 'doble-smash-cheddar',
    menuId: 'la-plancha',
    ownerId: 'demo_la_plancha',
    name: 'Combo Doble Smash Cheddar & Bacon',
    description:
      'Doble medallón smash a la plancha, doble cheddar fundido, panceta crocante, pepinillos, salsa de la casa y papas fritas.',
    category: 'Burgers & Combos',
    priceArs: 12500,
    imageUrl: '/src/assets/images/food_double_burger_1797538932337.jpg',
    highlight: 'Más vendida',
    available: true,
    isPublic: true,
    sortOrder: 1,
  },
  {
    id: 'crispy-chicken-combo',
    menuId: 'la-plancha',
    ownerId: 'demo_la_plancha',
    name: 'Combo Pollo Crispy + Papas + Gaseosa',
    description:
      'Pechuga crocante rebozada al momento, cheddar, tomate fresco, lechuga, pan brioche, papas rizadas y vaso 500ml.',
    category: 'Pollo & Bebidas',
    priceArs: 11800,
    imageUrl: '/src/assets/images/food_combo_pollo_1797538933530.jpg',
    highlight: 'Combo completo',
    available: true,
    isPublic: true,
    sortOrder: 2,
  },
  {
    id: 'super-panchos-cheddar',
    menuId: 'la-plancha',
    ownerId: 'demo_la_plancha',
    name: 'Dúo Súper Panchos + Papas Cheddar',
    description:
      'Dos panchos alemanes XL con cebolla crispy, mostaza y lluvia de verdeo, más canasta de papas con cheddar y bacon.',
    category: 'Panchos & Papas',
    priceArs: 9600,
    imageUrl: '/src/assets/images/food_panchos_papas_1797538933267.jpg',
    highlight: 'Para compartir',
    available: true,
    isPublic: true,
    sortOrder: 3,
  },
  {
    id: 'pizza-muzza-peppe',
    menuId: 'la-plancha',
    ownerId: 'demo_la_plancha',
    name: 'Pizza Muzza & Pepperoni (8 porciones)',
    description:
      'Masa crocante al molde, salsa de tomate condimentada, abundante muzzarella gratinada y rodajas de pepperoni.',
    category: 'Pizzas al Molde',
    priceArs: 13900,
    imageUrl: '/src/assets/images/food_pizza_muzza_1797538933288.jpg',
    highlight: 'Sale caliente',
    available: true,
    isPublic: true,
    sortOrder: 4,
  },
  {
    id: 'mila-napo-fritas',
    menuId: 'la-plancha',
    ownerId: 'demo_la_plancha',
    name: 'Milanesa a la Napolitana + Fritas',
    description:
      'Milanesa XL de ternera con salsa de tomate casera, jamón, muzzarella gratinada, orégano y papas fritas.',
    category: 'Platos Típicos',
    priceArs: 14200,
    imageUrl: '/src/assets/images/food_milanesa_napolitana_1797544237929.jpg',
    highlight: 'Clásico de bodegón',
    available: true,
    isPublic: true,
    sortOrder: 5,
  },
  {
    id: 'choripan-criollo-chimi',
    menuId: 'la-plancha',
    ownerId: 'demo_la_plancha',
    name: 'Choripán Criollo con Chimichurri',
    description:
      'Chorizo puro cerdo a la parrilla en pan francés crocante con salsa criolla fresca y chimi casero.',
    category: 'Platos Típicos',
    priceArs: 6800,
    imageUrl: '/src/assets/images/food_choripan_criollo_1797544237683.jpg',
    highlight: 'Al paso',
    available: true,
    isPublic: true,
    sortOrder: 6,
  },
];

export interface DemoBundle {
  menu: MenuDoc;
  subscription: SubscriptionDoc;
  items: MenuItemDoc[];
}

export function buildDemoSeedBundles(): DemoBundle[] {
  const currentYear = new Date().getFullYear();
  const currentMonth = getCurrentMonthKey();
  const allYearMonths = getYearMonthKeys(currentYear).map((m) => m.key);

  return [
    {
      menu: {
        ...DEMO_FLAGSHIP_MENU,
        enabledMonths: allYearMonths,
      },
      subscription: {
        merchantId: 'la-plancha',
        ownerId: 'demo_la_plancha',
        ownerEmail: 'pedidos@laplanchaburger.com.ar',
        ownerName: 'Martín Quiroga',
        businessName: 'Burger & Lomos La Plancha',
        planTier: 'pro',
        planType: 'anual',
        monthlyRateArs: PRO_MONTHLY_RATE_ARS,
        annualRateArs: PRO_ANNUAL_RATE_ARS,
        balanceArs: 0,
        paidTotalArs: PRO_ANNUAL_RATE_ARS,
        enabledMonths: allYearMonths,
        isEnabled: true,
        notes: 'Plan Pro 12 meses abonado por Mercado Pago.',
      },
      items: DEMO_FLAGSHIP_ITEMS,
    },
    {
      menu: {
        slug: 'pizzeria-centro',
        ownerId: 'demo_pizzeria_centro',
        businessName: 'Pizzería El Horno Express',
        rubro: 'Pizzería & Empanadas',
        neighborhood: 'Las Heras 512, Mendoza',
        hours: 'Mar a Dom · 19:00 a 01:00',
        whatsapp: '+54 9 261 555 0198',
        tagline: 'Muzzarella al molde, fugazzeta rellena y empanadas al paso.',
        coverImage: GRILL_BG_IMAGE,
        themePreset: 'pizza',
        bgStyle: 'oscuro',
        isEnabled: true,
        enabledMonths: [currentMonth],
        categories: ['Pizzas', 'Empanadas', 'Bebidas'],
      },
      subscription: {
        merchantId: 'pizzeria-centro',
        ownerId: 'demo_pizzeria_centro',
        ownerEmail: 'caja@elhornoexpress.com.ar',
        ownerName: 'Lucía Godoy',
        businessName: 'Pizzería El Horno Express',
        planTier: 'basico',
        planType: 'mensual',
        monthlyRateArs: MONTHLY_RATE_ARS,
        annualRateArs: ANNUAL_RATE_ARS,
        balanceArs: 0,
        paidTotalArs: MONTHLY_RATE_ARS,
        enabledMonths: [currentMonth],
        isEnabled: true,
        notes: 'Plan Básico al día.',
      },
      items: [
        {
          id: 'pizza-express-peppe',
          menuId: 'pizzeria-centro',
          ownerId: 'demo_pizzeria_centro',
          name: 'Grande de Muzzarella & Pepperoni',
          description: '8 porciones bien cargadas, lista en 12 minutos para retirar o comer acá.',
          category: 'Pizzas',
          priceArs: 13200,
          imageUrl: '/src/assets/images/food_pizza_muzza_1797538933288.jpg',
          highlight: 'Sale rápido',
          available: true,
          isPublic: true,
          sortOrder: 1,
        },
        {
          id: 'promo-papas-cheddar',
          menuId: 'pizzeria-centro',
          ownerId: 'demo_pizzeria_centro',
          name: 'Porción Papas con Cheddar y Panceta',
          description: 'Papas crocantes bañadas en queso cheddar caliente.',
          category: 'Pizzas',
          priceArs: 6900,
          imageUrl: '/src/assets/images/food_panchos_papas_1797538933267.jpg',
          highlight: 'Para picar',
          available: true,
          isPublic: true,
          sortOrder: 2,
        },
      ],
    },
    {
      menu: {
        slug: 'panchos-24',
        ownerId: 'demo_panchos_24',
        businessName: 'Panchos & Papas 24hs',
        rubro: 'Comida al Paso & Food Truck',
        neighborhood: 'Terminal de Ómnibus, Guaymallén',
        hours: 'Abierto 24 hs',
        whatsapp: '+54 9 261 555 0267',
        tagline: 'Panchos XL, conos de papas y combos económicos al toque.',
        coverImage: HERO_BG_IMAGE,
        themePreset: 'urbano',
        bgStyle: 'claro',
        isEnabled: false,
        enabledMonths: [],
        categories: ['Panchos', 'Combos', 'Papas'],
      },
      subscription: {
        merchantId: 'panchos-24',
        ownerId: 'demo_panchos_24',
        ownerEmail: 'dueno@panchos24mza.com.ar',
        ownerName: 'Facundo Sosa',
        businessName: 'Panchos & Papas 24hs',
        planTier: 'basico',
        planType: 'mensual',
        monthlyRateArs: MONTHLY_RATE_ARS,
        annualRateArs: ANNUAL_RATE_ARS,
        balanceArs: -10000,
        paidTotalArs: 10000,
        enabledMonths: [],
        isEnabled: false,
        notes: 'Cuota del mes pendiente de pago.',
      },
      items: [
        {
          id: 'pancho-xl-papas',
          menuId: 'panchos-24',
          ownerId: 'demo_panchos_24',
          name: 'Súper Pancho XL + Cono de Papas',
          description: 'Pan suave, salchicha larga, lluvia de papas pay, cheddar y aderezos.',
          category: 'Panchos',
          priceArs: 5500,
          imageUrl: '/src/assets/images/food_panchos_papas_1797538933267.jpg',
          highlight: 'Promo al paso',
          available: true,
          isPublic: true,
          sortOrder: 1,
        },
      ],
    },
  ];
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo preparar la imagen.'));
    reader.readAsDataURL(blob);
  });
}

export async function compressAndUploadImage(file: File, nameHint = 'plato'): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Tenés que iniciar sesión con Google para subir fotos.');
  }

  const compressedBlob = await new Promise<Blob>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1080;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen en el navegador.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('No se pudo comprimir la imagen seleccionada.'));
              return;
            }
            resolve(blob);
          },
          'image/jpeg',
          0.82,
        );
      };
      img.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });

  const safeBase =
    nameHint
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 18) || 'foto';

  const idToken = await currentUser.getIdToken();
  const dataUrl = await blobToDataUrl(compressedBlob);

  const resp = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ dataUrl, filename: safeBase }),
  });

  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('No se pudo conectar con el servicio de subida de imágenes.');
  }

  const payload = (await resp.json()) as {
    url?: string;
    error?: string;
    provider?: string;
  };

  if (!resp.ok || !payload?.url) {
    throw new Error(
      payload?.error ||
        'No se pudo subir la foto a Cloudinary. Verificá las variables en tu servidor.',
    );
  }

  return payload.url;
}

export async function downloadBackupPhoto(url: string, nameHint = 'foto'): Promise<void> {
  if (!url) return;
  const trimmed = url.trim();
  const isRelative = trimmed.startsWith('/');
  if (!isRelative) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Enlace de imagen no válido.');
      }
    } catch {
      throw new Error('Enlace de imagen no válido.');
    }
  }
  const safeName =
    nameHint
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'foto';

  const resp = await fetch(trimmed);
  if (!resp.ok) {
    throw new Error(`No se pudo descargar "${nameHint}".`);
  }
  const blob = await resp.blob();
  const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${safeName}.${ext}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
