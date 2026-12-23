export type ProductCategory =
  | 'entradas'
  | 'smash'
  | 'grelhados'
  | 'crispy'
  | 'combos_smash'
  | 'combos_grelhados'
  | 'bebidas';

export type OrderStatus =
  | 'recebido'
  | 'confirmado'
  | 'preparando'
  | 'saiu_entrega'
  | 'pronto_retirada'
  | 'concluido'
  | 'cancelado';

export type FulfillmentMethod = 'delivery' | 'retirada';
export type PaymentMethod = 'pix' | 'dinheiro' | 'credito' | 'debito';
export type PixKeyType = '' | 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria';
export type DayKey = 'seg' | 'ter' | 'qua' | 'qui' | 'sex' | 'sab' | 'dom';

export interface DaySchedule {
  label: string;
  closed: boolean;
  open: string;
  close: string;
}

export type WeekSchedule = Record<DayKey, DaySchedule>;

export interface StoreSettings {
  name: string;
  tagline: string;
  address: string;
  city: string;
  whatsapp: string;
  phoneDisplay: string;
  instagram: string;
  instagramUrl: string;
  pixKey: string;
  pixKeyType: PixKeyType;
  pixHolder: string;
  acceptPix: boolean;
  acceptCash: boolean;
  acceptCredit: boolean;
  acceptDebit: boolean;
  promoActive: boolean;
  promoText: string;
  hours: WeekSchedule;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  price: number;
  promoPrice?: number | null;
  promoActive?: boolean;
  awaitingPrice: boolean;
  available: boolean;
  featured: boolean;
  imageUrl?: string;
  beverageTone?: string;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Addon {
  id: string;
  name: string;
  price: number;
  available: boolean;
  categories: ProductCategory[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Neighborhood {
  id: string;
  name: string;
  fee: number;
  active: boolean;
  estimatedMinutes?: number | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SelectedAddon {
  id: string;
  name: string;
  price: number;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  name: string;
  category: ProductCategory;
  description: string;
  unitPrice: number;
  quantity: number;
  notes: string;
  addons: SelectedAddon[];
  imageUrl?: string;
}

export interface OrderItemRecord {
  productId: string;
  name: string;
  category: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes: string;
  addons: SelectedAddon[];
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  fulfillment: FulfillmentMethod;
  customerName: string;
  customerPhone: string;
  neighborhood?: string;
  street?: string;
  number?: string;
  complement?: string;
  reference?: string;
  paymentMethod: PaymentMethod;
  needsChange: boolean;
  changeFor?: number | null;
  items: OrderItemRecord[];
  subtotal: number;
  deliveryFee: number;
  deliveryFeePending: boolean;
  total: number;
  notes?: string;
  dateKey: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  recebido: 'Pedido recebido',
  confirmado: 'Pedido confirmado',
  preparando: 'Em preparação',
  saiu_entrega: 'Saiu para entrega',
  pronto_retirada: 'Pronto para retirada',
  concluido: 'Pedido concluído',
  cancelado: 'Pedido cancelado',
};

export const ORDER_STATUS_LIST: OrderStatus[] = [
  'recebido',
  'confirmado',
  'preparando',
  'saiu_entrega',
  'pronto_retirada',
  'concluido',
  'cancelado',
];

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  credito: 'Cartão de crédito',
  debito: 'Cartão de débito',
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  entradas: 'Entradas',
  smash: 'Smash Burgers',
  grelhados: 'Hambúrgueres Grelhados',
  crispy: 'Crispy Chicken',
  combos_smash: 'Combos Smash',
  combos_grelhados: 'Combos Grelhados',
  bebidas: 'Bebidas',
};

export const CATEGORY_ORDER: ProductCategory[] = [
  'smash',
  'grelhados',
  'crispy',
  'combos_smash',
  'combos_grelhados',
  'entradas',
  'bebidas',
];

export const DAY_ORDER: DayKey[] = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

// Constraints synchronized with firebase-blueprint.json
export const LIMITS = {
  NAME_MAX: 120,
  DESCRIPTION_MAX: 500,
  PHONE_MAX: 25,
  STREET_MAX: 160,
  NUMBER_MAX: 20,
  COMPLEMENT_MAX: 120,
  REFERENCE_MAX: 160,
  NOTES_MAX: 400,
  ADDON_NAME_MAX: 80,
  NEIGHBORHOOD_MAX: 100,
  REVIEW_AUTHOR_MAX: 80,
  REVIEW_COMMENT_MAX: 400,
  MAX_ORDER_ITEMS: 30,
  MAX_ADDONS_PER_ITEM: 10,
} as const;
