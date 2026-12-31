<?php

declare(strict_types=1);

namespace App\Http\Controllers\Shop;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Collection;
use App\Models\Product;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

final class HomeController extends Controller
{
    private const int CACHE_TTL = 7200;

    public function __invoke(): Response
    {
        return Inertia::render('shop/home', [
            'featuredProducts' => fn () => Product::query()
                ->select('id', 'name', 'slug', 'brand_id')
                ->with(['media', 'brand'])
                ->withCurrentPrices()
                ->where('featured', true)
                ->scopes('publish')
                ->limit(8)
                ->get(),
            'featuredCollections' => fn () => $this->featuredCollections(),
            'categories' => fn () => $this->categories(),
        ]);
    }

    /**
     * @return EloquentCollection<int, Collection>
     */
    private function featuredCollections(): EloquentCollection
    {
        $ids = Cache::remember(
            key: 'home.collection_ids',
            ttl: fn (array $ids): int => $ids === [] ? 10 : self::CACHE_TTL,
            callback: fn (): array => Collection::query()
                ->has('products')
                ->withCount('products')
                ->orderByDesc('products_count')
                ->limit(3)
                ->get()
                ->modelKeys(),
        );

        return Collection::query()
            ->with('media')
            ->findMany($ids)
            ->sortBy(fn (Collection $collection): int => array_search($collection->id, $ids, true))
            ->values();
    }

    /**
     * @return EloquentCollection<int, Category>
     */
    private function categories(): EloquentCollection
    {
        $ids = Cache::remember(
            key: 'home.category_ids',
            ttl: fn (array $ids): int => $ids === [] ? 10 : self::CACHE_TTL,
            callback: fn (): array => Category::query()
                ->whereNull('parent_id')
                ->where('is_enabled', true)
                ->has('products')
                ->withCount(['products' => fn ($query) => $query->whereNull(shopper_table('products').'.deleted_at')])
                ->orderByDesc('products_count')
                ->limit(8)
                ->get()
                ->modelKeys(),
        );

        return Category::query()
            ->with('media')
            ->findMany($ids)
            ->sortBy(fn (Category $category): int => array_search($category->id, $ids, true))
            ->values();
    }
}
