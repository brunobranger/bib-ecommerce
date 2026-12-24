import type { CartItem } from '../types/cart'
import type { PaymentMethodId } from '../types/paymentMethod'

// Modelo:
//   - Non-card payment → sum(item.price * qty)
//   - Card payment → sum(item.priceList * qty) * (1 + delta)
//
// The delta can be negative, zero or positive.
// NEVER accumulates: there is no price * 1.20 * (1 + something).
export const calculateSubtotal = (
    cartItems: CartItem[],
    paymentMethod: PaymentMethodId | null,
    installmentDelta: number,
): number => {
    const subtotalBase = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0)

    if (paymentMethod !== 'credit_card') return subtotalBase

    const subtotalList = cartItems.reduce((acc, item) => acc + item.priceList * item.quantity, 0)

    // We apply the delta over priceList — only place where this calculation occurs
    return Math.round(subtotalList * (1 + installmentDelta))
}
