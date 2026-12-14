import { Head, Link } from '@inertiajs/react';
import { Minus, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import Container from '@/components/shop/container';
import PriceDisplay from '@/components/shop/price-display';
import ProductCard from '@/components/shop/product-card';
import { Button } from '@/components/ui/button';
import { useCart } from '@/hooks/use-cart';
import { home } from '@/routes';
import * as shop from '@/routes/shop';
import type { Product, ProductVariant, VariantOptions } from '@/types/shop';

type Props = {
  product: Omit<Product, 'variants'> & {
    variants?: Array<ProductVariant & { stock: number }>;
  };
  variantOptions: VariantOptions | null;
};

function ShopProduct({ product, variantOptions }: Props) {
  const cart = useCart();
  const [selectedOptions, setSelectedOptions] = useState<
    Record<number, number>
  >({});
  const [quantity, setQuantity] = useState<number>(1);
  const [adding, setAdding] = useState<boolean>(false);

  const gallery = useMemo<string[]>(
    () => (product.images ?? []).map((image) => image.url),
    [product.images],
  );

  const [activeImage, setActiveImage] = useState<string | null>(
    product.thumbnail ?? gallery[0] ?? null,
  );

  const hasVariants = Boolean(variantOptions?.hasStructuredAttributes);

  const selectedVariantId = useMemo<number | null>(() => {
    if (!variantOptions || !hasVariants) {
      return null;
    }

    const required = variantOptions.productOptions.length;

    if (Object.keys(selectedOptions).length !== required) {
      return null;
    }

    const key = Object.values(selectedOptions)
      .sort((a, b) => a - b)
      .join('-');

    return variantOptions.variantIndex[key] ?? null;
  }, [variantOptions, hasVariants, selectedOptions]);

  const selectedVariant = useMemo(
    () =>
      selectedVariantId && product.variants
        ? (product.variants.find((v) => v.id === selectedVariantId) ?? null)
        : null,
    [selectedVariantId, product.variants],
  );

  const displayPrice = selectedVariant?.prices?.[0] ?? product.prices?.[0];

  const outOfStock = useMemo<boolean>(() => {
    if (hasVariants) {
      if (selectedVariant) {
        return selectedVariant.stock <= 0 && !selectedVariant.allow_backorder;
      }

      return (product.variants ?? []).every(
        (v) => v.stock <= 0 && !v.allow_backorder,
      );
    }

    const stock = (product as { stock?: number }).stock ?? 0;

    return stock <= 0 && !product.allow_backorder;
  }, [hasVariants, selectedVariant, product]);

  const isOptionAvailable = (attributeId: number, valueId: number): boolean =>
    variantOptions?.availabilityMatrix[attributeId]?.[valueId] ?? true;

  const selectOption = (optionId: number, valueId: number): void =>
    setSelectedOptions((prev) => ({ ...prev, [optionId]: valueId }));

  const addToCart = (): void => {
    if (adding || outOfStock) {
      return;
    }

    setAdding(true);
    cart.add({
      product_id: product.id,
      variant_id: selectedVariantId,
      quantity,
    });
    setTimeout(() => setAdding(false), 800);
  };

  return (
    <>
      <Head title={product.name} />

      <Container className="py-8 sm:py-12">
        <nav
          className="mb-8 flex items-center gap-2 text-sm text-zinc-500"
          aria-label="Breadcrumb"
        >
          <Link
            href={home.url()}
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            Home
          </Link>
          <span>/</span>
          <Link
            href={shop.index.url()}
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            Shop
          </Link>
          <span>/</span>
          <span className="text-zinc-900 dark:text-white">{product.name}</span>
        </nav>

        <div className="lg:grid lg:grid-cols-2 lg:gap-x-12">
          <div>
            <div className="aspect-square overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-800">
              {activeImage && (
                <img
                  src={activeImage}
                  alt={product.name}
                  className="size-full object-cover object-center"
                />
              )}
            </div>

            {gallery.length > 0 && (
              <div className="mt-4 grid grid-cols-4 gap-3">
                {gallery.map((url) => (
                  <button
                    key={url}
                    type="button"
                    className={[
                      'aspect-square overflow-hidden rounded-lg bg-zinc-100 ring-2 ring-transparent focus:ring-primary dark:bg-zinc-800',
                      activeImage === url ? 'ring-primary' : '',
                    ].join(' ')}
                    onClick={() => setActiveImage(url)}
                  >
                    <img
                      src={url}
                      alt=""
                      className="size-full object-cover object-center"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-8 lg:mt-0">
            <h1 className="font-heading text-3xl font-bold text-zinc-900 dark:text-white">
              {product.name}
            </h1>

            {outOfStock && (
              <p className="mt-2 inline-flex items-center rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-600 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-400 dark:ring-red-500/20">
                Out of stock
              </p>
            )}

            <div className="mt-4">
              <PriceDisplay price={displayPrice ?? null} size="lg" />
            </div>

            {hasVariants && variantOptions && (
              <div className="mt-6 space-y-5">
                {variantOptions.productOptions.map((option) => (
                  <div key={option.id}>
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                      {option.name}
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {option.values.map((value) => {
                        const selected =
                          selectedOptions[option.id] === value.id;
                        const available = isOptionAvailable(
                          option.id,
                          value.id,
                        );

                        if (option.type === 'colorpicker') {
                          return (
                            <button
                              key={value.id}
                              type="button"
                              className={[
                                'size-8 rounded-full border-2 transition',
                                selected
                                  ? 'border-primary ring-2 ring-primary ring-offset-2 dark:ring-offset-zinc-900'
                                  : available
                                    ? 'border-zinc-300 hover:border-zinc-500 dark:border-zinc-600'
                                    : 'cursor-not-allowed border-zinc-200 opacity-30 dark:border-zinc-700',
                              ].join(' ')}
                              style={
                                value.key
                                  ? { backgroundColor: value.key }
                                  : undefined
                              }
                              disabled={!available}
                              title={value.value}
                              onClick={() => selectOption(option.id, value.id)}
                            >
                              <span className="sr-only">{value.value}</span>
                            </button>
                          );
                        }

                        return (
                          <button
                            key={value.id}
                            type="button"
                            className={[
                              'rounded-lg border px-4 py-2 text-sm font-medium transition',
                              selected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : available
                                  ? 'border-zinc-300 text-zinc-900 hover:border-zinc-500 dark:border-zinc-600 dark:text-white dark:hover:border-zinc-400'
                                  : 'cursor-not-allowed border-zinc-200 text-zinc-300 dark:border-zinc-700 dark:text-zinc-600',
                            ].join(' ')}
                            disabled={!available}
                            onClick={() => selectOption(option.id, value.id)}
                          >
                            {value.value}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-8 flex items-center gap-4">
              <div className="flex items-center rounded-lg border border-zinc-300 dark:border-zinc-600">
                <button
                  type="button"
                  className="px-3 py-2 text-zinc-500 transition hover:text-zinc-900 disabled:opacity-40 dark:hover:text-white"
                  disabled={quantity <= 1}
                  aria-label="Decrease"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <span className="min-w-8 text-center text-sm font-medium text-zinc-900 dark:text-white">
                  {quantity}
                </span>
                <button
                  type="button"
                  className="px-3 py-2 text-zinc-500 transition hover:text-zinc-900 dark:hover:text-white"
                  aria-label="Increase"
                  onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                >
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>

              <Button
                type="button"
                className="flex-1"
                disabled={
                  adding || outOfStock || (hasVariants && !selectedVariantId)
                }
                onClick={addToCart}
              >
                {outOfStock
                  ? 'Out of stock'
                  : adding
                    ? 'Adding...'
                    : 'Add to Cart'}
              </Button>
            </div>

            {product.description && (
              <div className="mt-8 border-t border-zinc-200 pt-8 dark:border-zinc-700">
                <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                  Description
                </h3>
                <div
                  className="prose prose-sm mt-3 max-w-none prose-zinc dark:prose-invert"
                  dangerouslySetInnerHTML={{ __html: product.description }}
                />
              </div>
            )}
          </div>
        </div>

        {product.related_products && product.related_products.length > 0 && (
          <section className="mt-16 border-t border-zinc-200 pt-12 dark:border-zinc-700">
            <h2 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
              Related Products
            </h2>
            <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:gap-x-6">
              {product.related_products.map((related) => (
                <ProductCard key={related.id} product={related} />
              ))}
            </div>
          </section>
        )}
      </Container>
    </>
  );
}

export default ShopProduct;
