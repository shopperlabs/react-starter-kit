<?php

declare(strict_types=1);

use App\Models\Category;
use App\Models\Collection;
use App\Models\Product;
use Illuminate\Support\Facades\Cache;
use Inertia\Testing\AssertableInertia;

it('renders the public storefront pages', function (string $route): void {
    $this->get(route($route))->assertOk();
})->with(['home', 'shop.index', 'shop.categories', 'shop.search', 'shop.cart']);

it('shows a published product with its price', function (): void {
    $this->get(route('shop.product', $this->product))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('shop/product')
            ->where('product.name', $this->product->name)
            ->where('product.prices.0.amount', 2500));
});

it('hides an unpublished product', function (): void {
    $draft = Product::factory()->standard()->create(['is_visible' => false]);

    $this->get(route('shop.product', $draft))->assertNotFound();
});

it('lists the products of a category', function (): void {
    $category = Category::factory()->create(['is_enabled' => true, 'slug' => 'phones']);
    $this->product->categories()->attach($category);

    $this->get(route('shop.category', $category))
        ->assertOk()
        ->assertSee($this->product->name);
});

it('finds products by name', function (): void {
    $this->get(route('shop.search', ['q' => $this->product->name]))
        ->assertOk()
        ->assertSee($this->product->name);
});

it('shows the home page again from a cache that refuses PHP objects', function (): void {
    config(['cache.default' => 'array', 'cache.stores.array.serialize' => true, 'cache.serializable_classes' => false]);
    Cache::forgetDriver('array');
    app()->forgetScopedInstances();
    $this->product->update(['featured' => true]);
    $category = Category::factory()->create(['is_enabled' => true, 'slug' => 'phones']);
    $collection = Collection::factory()->create();
    $category->products()->attach($this->product);
    $collection->products()->attach($this->product);

    foreach (['first', 'second'] as $visit) {
        $this->get(route('home'))->assertInertia(fn (AssertableInertia $page) => $page
            ->where('featuredProducts.0.name', $this->product->name)
            ->where('featuredCollections.0.name', $collection->name)
            ->where('categories.0.name', $category->name));
    }
});
