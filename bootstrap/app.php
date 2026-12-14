<?php

declare(strict_types=1);

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Shopper\Cart\Exceptions\CartCompletedException;
use Shopper\Cart\Exceptions\PaymentSessionCollectedException;
use Shopper\Core\Exceptions\PaymentProviderUnavailableException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function (): void {
            Route::group([], __DIR__.'/../routes/webhooks.php');
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->dontReportWhen(fn (Throwable $exception): bool => ($exception instanceof LockTimeoutException || $exception instanceof PaymentSessionCollectedException || $exception instanceof CartCompletedException)
            && request()->hasSession());

        $exceptions->render(function (CartCompletedException $exception, Request $request): ?RedirectResponse {
            if (! $request->hasSession()) {
                return null;
            }

            Inertia::flash('toast', ['type' => 'success', 'message' => __('Your order has already been placed.')]);

            return redirect()->route('account.orders');
        });

        $exceptions->render(function (LockTimeoutException|PaymentSessionCollectedException|PaymentProviderUnavailableException $exception, Request $request): ?RedirectResponse {
            if (! $request->hasSession()) {
                return null;
            }

            Inertia::flash('toast', ['type' => 'error', 'message' => match (true) {
                $exception instanceof LockTimeoutException => __('Your cart is being updated, please try again in a moment.'),
                $exception instanceof PaymentSessionCollectedException => $exception->getMessage(),
                default => __('The payment provider is unavailable, please try again in a moment.'),
            }]);

            return back();
        });
    })->create();
