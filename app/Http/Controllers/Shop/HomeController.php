<?php

declare(strict_types=1);

namespace App\Http\Controllers\Shop;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Collection;
use App\Models\Product;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

final class HomeController extends Controller
{
    public function __invoke(): Response
    {
        $currencyCode = current_currency();

        return Inertia::render('shop/home', [
            'featuredProducts' => fn () => Cache::remember(
                key: "home.featured_products.{$currencyCode}",
                ttl: 900,
                callback: fn () => Product::query()
                    ->select('id', 'name', 'slug', 'brand_id')
                    ->with(['media', 'brand'])
                    ->withCurrentPrices()
                    ->where('featured', true)
                    ->scopes('publish')
                    ->limit(8)
                    ->get(),
            ),
            'featuredCollections' => fn () => Cache::remember(
                key: 'home.collections',
                ttl: 7200,
                callback: fn () => Collection::query()
                    ->has('products')
                    ->withCount('products')
                    ->with('media')
                    ->orderByDesc('products_count')
                    ->limit(3)
                    ->get(),
            ),
            'categories' => fn () => Cache::remember(
                key: 'home.categories',
                ttl: 7200,
                callback: fn () => Category::query()
                    ->whereNull('parent_id')
                    ->where('is_enabled', true)
                    ->has('products')
                    ->withCount(['products' => fn ($query) => $query->whereNull(shopper_table('products').'.deleted_at')])
                    ->orderByDesc('products_count')
                    ->with('media')
                    ->limit(8)
                    ->get(),
            ),
        ]);
    }
}
