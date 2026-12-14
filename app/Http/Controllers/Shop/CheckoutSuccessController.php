<?php

declare(strict_types=1);

namespace App\Http\Controllers\Shop;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;
use Shopper\Core\Models\Order;

final class CheckoutSuccessController extends Controller
{
    public function __invoke(Order $order): Response
    {
        abort_unless($order->customer_id === auth()->id(), 403);

        return Inertia::render('shop/checkout-success', [
            'order' => [
                'id' => $order->id,
                'number' => $order->number,
                'price_amount' => $order->price_amount,
                'currency_code' => $order->currency_code,
                'status' => $order->status->getLabel(),
                'payment_status' => $order->payment_status->getLabel(),
                // The provider has not confirmed the payment yet (webhook pending).
                'awaiting_payment' => $order->isAwaitingPayment()
                    && ($order->paymentMethod?->driver ?? 'manual') !== 'manual',
            ],
        ]);
    }
}
