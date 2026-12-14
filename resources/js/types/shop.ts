import type {
  Address as BaseAddress,
  Cart as BaseCart,
  CartLine as BaseCartLine,
  Category as BaseCategory,
  Channel,
  Collection as BaseCollection,
  Media,
  Order as BaseOrder,
  OrderItem as BaseOrderItem,
  Product as BaseProduct,
  ProductVariant as BaseProductVariant,
} from '@shopperlabs/shopper-types';

export { isNoDivisionCurrency } from '@/lib/format';
export {
  AddressType,
  OrderStatus,
  PaymentStatus,
  ShippingStatus,
} from '@shopperlabs/shopper-types';

export type {
  Brand,
  Channel,
  Country,
  Media,
  Price,
} from '@shopperlabs/shopper-types';

type CountryByZoneData = App.DTO.CountryByZoneData;

type StorefrontModel<T> = Omit<T, 'id' | 'thumbnail' | 'images'> & {
  id: number;
  thumbnail?: string | null;
  images?: Media[];
};

export type Address = Omit<BaseAddress, 'id' | 'first_name' | 'country_id'> & {
  id: number;
  first_name: string;
  country_id: number | null;
};

export type Category = StorefrontModel<BaseCategory> & {
  products_count?: number;
};

export type NavCategory = Pick<BaseCategory, 'id' | 'name' | 'slug'>;

export type Collection = StorefrontModel<BaseCollection> & {
  products_count?: number;
};

export type ProductVariant = StorefrontModel<BaseProductVariant>;

export type Product = Omit<StorefrontModel<BaseProduct>, 'variants'> & {
  variants?: ProductVariant[];
  related_products?: Product[];
};

export type VariantOptions = {
  productOptions: Array<{
    id: number;
    name: string;
    slug: string;
    type: string;
    values: Array<{ id: number; value: string; key?: string | null }>;
  }>;
  variantIndex: Record<string, number>;
  variantMap: Record<
    number,
    { id: number; values: number[]; stock: number; allow_backorder: boolean }
  >;
  availabilityMatrix: Record<number, Record<number, boolean>>;
  hasStructuredAttributes: boolean;
};

export type CartLine = Omit<BaseCartLine, 'id' | 'purchasable'> & {
  id: number;
  purchasable: Product | ProductVariant;
};

export type CartContext = {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  shippingTotal: number;
  total: number;
  taxInclusive: boolean;
  lineSubtotals: Record<number, number>;
};

export type Cart = Omit<BaseCart, 'lines'> & {
  lines: CartLine[];
};

export type OrderItem = BaseOrderItem & {
  product: Product | ProductVariant | null;
};

export type Order = Omit<
  BaseOrder,
  'shippingAddress' | 'billingAddress' | 'items'
> & {
  items: OrderItem[];
  shipping_address: BaseAddress | null;
  billing_address: BaseAddress | null;
};

export type DeliveryOption = {
  id: string;
  name: string;
  carrier_name: string | null;
  carrier_logo: string | null;
  description: string | null;
  currency: string;
  amount: number;
  estimated_days: number | null;
};

export type ZoneSession = {
  country_code: string;
  country_name: string;
  currency_code: string;
  zone_id: number;
};

export type ShopSharedProps = {
  cart_count: number;
  zone: ZoneSession | null;
  currency: string;
  channels: Channel[];
  available_zones: CountryByZoneData[];
  tax_label: string;
  nav_categories: NavCategory[];
  footer_categories: NavCategory[];
};

export type StripePayment = {
  client_secret: string;
  publishable_key: string;
};

export type { CountryByZoneData };
