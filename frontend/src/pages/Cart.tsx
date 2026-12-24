import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useCart } from '../hooks/useCart'
import ProductList from '../components/cart/ProductList'
import OrderSummary from '../components/cart/OrderSummary'
import ShippingMethod from '../components/cart/ShippingMethod'
import PaymentMethod from '../components/cart/PaymentMethod'
import CreditCardForm from '../components/cart/CreditCardForm'
import Billing from '../components/cart/Billing'
import OrderConfirmation from '../components/cart/OrderConfirmation'
import { fetchShippingCarriers } from '../data/shippingCarriers'
import { calculateSubtotal } from '../utils/priceUtils'
import type { PaymentMethodId } from '../types/paymentMethod'
import { OrderServiceError, orderService } from '../services/orderService'
import { useAuth } from '../context/AuthContext'
import { useNavigate } from 'react-router'

type Step = 'cart' | 'shipping' | 'payment' | 'credit_card' | 'billing' | 'confirmation'
type ShippingOption = 'pickup' | 'delivery' | null

const VALID_STEPS: Step[] = [
    'cart',
    'shipping',
    'payment',
    'credit_card',
    'billing',
    'confirmation',
]

const STEP_ORDER: Record<Step, number> = {
    cart: 0,
    shipping: 1,
    payment: 2,
    credit_card: 3,
    billing: 4,
    confirmation: 5,
}

const CartScreen = () => {
    const { cartItems, clearCart, refreshCart } = useCart()
    const { isAuthenticated, user } = useAuth()
    const navigate = useNavigate()

    const [searchParams, setSearchParams] = useSearchParams()
    const [shippingOption, setShippingOption] = useState<ShippingOption>(null)
    const [selectedCarrier, setSelectedCarrier] = useState<string | null>(null)
    const [selectedPayment, setSelectedPayment] = useState<PaymentMethodId | null>(null)
    const [cardValid, setCardValid] = useState(false)
    const [installmentDelta, setInstallmentDelta] = useState(0)
    const [orderSuccess, setOrderSuccess] = useState<boolean | null>(null)
    const [paymentPending, setPaymentPending] = useState(false)
    const [paymentErrorMessage, setPaymentErrorMessage] = useState('')
    const [paymentRetryUnavailable, setPaymentRetryUnavailable] = useState(false)
    const [isCheckingPayment, setIsCheckingPayment] = useState(false)
    const [orderNumber, setOrderNumber] = useState('')
    const [carriers, setCarriers] = useState<Array<{ id: string; name: string; price: number }>>(
        []
    )
    const [carriersLoading, setCarriersLoading] = useState(true)
    // User delivery address (comes from profile, not hardcoded)
    const [userAddress, setUserAddress] = useState<{
        street: string
        city: string
        zip: string
        name: string
        phone: string
    } | null>(null)

    const rawStep = searchParams.get('step') as Step | null
    const step: Step = rawStep && VALID_STEPS.includes(rawStep) ? rawStep : 'cart'

    const mpResult = searchParams.get('mp') // 'success' | 'failure' | 'pending' | null

    useEffect(() => {
        if (!mpResult) return
        const returnedOrderNumber = searchParams.get('orderNumber')
        setSelectedPayment('mercado_pago')
        setOrderNumber(returnedOrderNumber ?? '')
        setIsCheckingPayment(true)
        setSearchParams({ step: 'confirmation' })

        if (!returnedOrderNumber) {
            setOrderSuccess(false)
            setPaymentPending(false)
            setIsCheckingPayment(false)
            return
        }

        void orderService
            .getPaymentOrderStatus(returnedOrderNumber)
            .then(async result => {
                const confirmed = result.status === 'confirmed'
                const pending = result.status === 'pending_payment' || result.status === 'pending'
                setOrderSuccess(confirmed)
                setPaymentPending(pending)
                if (confirmed) {
                    try {
                        await clearCart()
                    } catch (error) {
                        console.error('Could not clear the cart after payment:', error)
                    }
                }
                if (!confirmed && !pending) {
                    setPaymentErrorMessage(
                        'El pago no se completó o la orden venció. Si querés comprar, generá un nuevo pedido.',
                    )
                }
            })
            .catch(error => {
                console.error('Could not verify Mercado Pago payment:', error)
                setOrderSuccess(false)
                setPaymentPending(true)
                setPaymentErrorMessage('No pudimos verificar el pago todavía. Podés reintentar la verificación.')
            })
            .finally(() => setIsCheckingPayment(false))
    }, [mpResult])

    // Load shipping carriers from the backend
    useEffect(() => {
        fetchShippingCarriers()
            .then(setCarriers)
            .finally(() => setCarriersLoading(false))
    }, [])

    // Load user address from their profile (if authenticated)
    useEffect(() => {
        if (!isAuthenticated || !user) return
        const defaultAddr = user.addresses?.find(a => a.isDefault) ?? user.addresses?.[0]
        if (defaultAddr) {
            setUserAddress({
                street: `${defaultAddr.street} ${defaultAddr.number}${defaultAddr.floor ? `, piso ${defaultAddr.floor}` : ''}${defaultAddr.apartment ? ` apt ${defaultAddr.apartment}` : ''}`,
                city: defaultAddr.city,
                zip: defaultAddr.zipCode,
                name: user.fullName,
                phone: user.phone,
            })
        }
    }, [isAuthenticated, user])

    const setStep = (nextStep: Step) => {
        if (nextStep === 'cart') {
            setSearchParams({})
        } else {
            setSearchParams({ step: nextStep })
        }
    }

    const isEmpty = cartItems.length === 0

    useEffect(() => {
        if (isEmpty && step !== 'cart' && step !== 'confirmation' && orderSuccess === null) {
            setStep('cart')
            return
        }
        if (
            step !== 'confirmation' &&
            STEP_ORDER[step] >= STEP_ORDER['payment'] &&
            shippingOption === null
        ) {
            setStep('shipping')
            return
        }
        if (
            step !== 'confirmation' &&
            STEP_ORDER[step] >= STEP_ORDER['billing'] &&
            selectedPayment === null
        ) {
            setStep('payment')
            return
        }
        if (step === 'credit_card' && selectedPayment !== 'credit_card') {
            setStep('payment')
            return
        }
        if (step === 'confirmation' && orderSuccess === null && !isCheckingPayment && !mpResult) {
            setStep('cart')
            return
        }
    }, [step, isEmpty, shippingOption, selectedPayment, orderSuccess, isCheckingPayment, mpResult])

    // Refrescar el carrito al entrar al step 'cart' (volver desde shipping/payment)
    useEffect(() => {
        if (step === 'cart') {
            refreshCart()
        }
    }, [step, refreshCart])

    const shippingCost =
        shippingOption === 'delivery'
            ? (carriers.find(c => c.id === selectedCarrier)?.price ?? null)
            : shippingOption === 'pickup'
              ? 0
              : null

    const subtotal = calculateSubtotal(cartItems, selectedPayment, installmentDelta)
    const total = subtotal + (shippingCost ?? 0)

    const canContinueFromShipping =
        shippingOption === 'pickup' || (shippingOption === 'delivery' && selectedCarrier !== null)

    const canContinue =
        step === 'shipping'
            ? canContinueFromShipping
            : step === 'payment'
              ? selectedPayment !== null
              : step === 'credit_card'
                ? cardValid
                : true

    const stepConfig: Record<Step, { title: string; backTo: string | null }> = {
        cart: { title: 'Mi carrito', backTo: '/' },
        shipping: { title: 'Elegí la forma de entrega', backTo: null },
        payment: { title: 'Elegí el método de pago', backTo: null },
        credit_card: { title: 'Datos de la tarjeta', backTo: null },
        billing: { title: 'Revisá tu pedido', backTo: null },
        confirmation: {
            title: paymentPending
                ? selectedPayment === 'mercado_pago'
                    ? 'Esperando el pago'
                    : 'Esperando transferencia'
                : orderSuccess
                  ? '¡Listo!'
                  : 'Ups...',
            backTo: null,
        },
    }

    const { title, backTo } = stepConfig[step]

    const handleBack = () => {
        if (step === 'shipping') setStep('cart')
        if (step === 'payment') setStep('shipping')
        if (step === 'credit_card') setStep('payment')
        if (step === 'billing')
            setStep(selectedPayment === 'credit_card' ? 'credit_card' : 'payment')
    }

    const handleNext = () => {
        if (step === 'cart') {
            if (!isAuthenticated) {
                navigate('/ingresar', { state: { from: '/carrito' } })
                return
            }
            setStep('shipping')
        }
        if (step === 'shipping') setStep('payment')
        if (step === 'payment')
            selectedPayment === 'credit_card' ? setStep('credit_card') : setStep('billing')
        if (step === 'credit_card') setStep('billing')
    }

    const handleConfirmOrder = async () => {
        setPaymentErrorMessage('')
        setPaymentRetryUnavailable(false)
        try {
            const order = await orderService.createOrder({
                shippingOption: shippingOption!,
                carrier: selectedCarrier ?? undefined,
                shippingCost: shippingCost ?? 0,
                deliveryAddress:
                    shippingOption === 'delivery' ? (userAddress ?? undefined) : undefined,
                paymentMethod: selectedPayment!,
                subtotal,
                total,
            })
            setOrderNumber(order.orderNumber)

            if (selectedPayment === 'mercado_pago') {
                try {
                    const mpData = await orderService.createPaymentOrder(order.orderNumber)
                    window.location.href = mpData.checkoutUrl
                } catch (error) {
                    setOrderSuccess(false)
                    setPaymentPending(false)
                    setPaymentErrorMessage(
                        error instanceof Error ? error.message : 'No se pudo iniciar el pago.',
                    )
                    setStep('confirmation')
                }
            } else {
                try {
                    await clearCart()
                } catch (error) {
                    console.error('Could not clear local cart after order creation:', error)
                }
                setOrderSuccess(false)
                setPaymentPending(true)
                setPaymentErrorMessage('')
                setStep('confirmation')
            }
        } catch (error) {
            setOrderSuccess(false)
            setPaymentPending(false)
            setPaymentErrorMessage(
                error instanceof Error ? error.message : 'No se pudo crear el pedido.',
            )
            setStep('confirmation')
        }
    }

    const handleRetry = async () => {
        if (selectedPayment !== 'mercado_pago') {
            setStep('credit_card')
            return
        }
        if (!orderNumber) {
            setPaymentRetryUnavailable(true)
            setPaymentErrorMessage(
                'No encontramos el número del pedido para reintentar el pago. Volvé al carrito y comenzá un pedido nuevo.',
            )
            return
        }
        try {
            const mpData = await orderService.createPaymentOrder(orderNumber)
            window.location.href = mpData.checkoutUrl
        } catch (error) {
            if (error instanceof OrderServiceError && error.status === 409) {
                setPaymentRetryUnavailable(true)
                setPaymentErrorMessage(
                    'Este pedido ya no está pendiente de pago. Volvé al carrito y comenzá un pedido nuevo.',
                )
                return
            }
            console.error('Could not retry Mercado Pago checkout:', error)
        }
    }

    const selectedCarrierObj = carriers.find(c => c.id === selectedCarrier) ?? null

    return (
        <div className="w-full max-w-7xl mx-auto py-12 px-4">
            <div className="flex items-center gap-4 mb-2">
                {backTo ? (
                    <Link
                        to={backTo}
                        className="text-blue-600 hover:text-blue-500 transition-colors"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={3}
                            stroke="currentColor"
                            className="w-6 h-6"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M15.75 19.5L8.25 12l7.5-7.5"
                            />
                        </svg>
                    </Link>
                ) : step !== 'confirmation' ? (
                    <button
                        type="button"
                        onClick={handleBack}
                        className="text-blue-600 hover:text-blue-500 transition-colors"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={3}
                            stroke="currentColor"
                            className="w-6 h-6"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M15.75 19.5L8.25 12l7.5-7.5"
                            />
                        </svg>
                    </button>
                ) : null}
                <h2 className="text-3xl font-bold tracking-tight">{title}</h2>
            </div>

            <hr className="opacity-20 mb-8 border-black" />

            {isEmpty && orderSuccess === null && !isCheckingPayment && !mpResult ? (
                <div className="min-h-[50vh] flex items-center justify-center flex-col">
                    <svg
                        width="100px"
                        height="100px"
                        viewBox="0 0 24 24"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <g id="SVGRepo_bgCarrier" strokeWidth="0"></g>
                        <g
                            id="SVGRepo_tracerCarrier"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        ></g>
                        <g id="SVGRepo_iconCarrier">
                            {' '}
                            <g clipPath="url(#clip0_15_35)">
                                {' '}
                                <rect width="24" height="24" fill="white"></rect>{' '}
                                <path
                                    d="M5.33331 6H19.8672C20.4687 6 20.9341 6.52718 20.8595 7.12403L20.1095 13.124C20.0469 13.6245 19.6215 14 19.1172 14H16.5555H9.44442H7.99998"
                                    stroke="#000000"
                                    strokeLinejoin="round"
                                ></path>{' '}
                                <path
                                    d="M2 4H4.23362C4.68578 4 5.08169 4.30341 5.19924 4.74003L8.30076 16.26C8.41831 16.6966 8.81422 17 9.26638 17H19"
                                    stroke="#000000"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                ></path>{' '}
                                <circle
                                    cx="10"
                                    cy="20"
                                    r="1"
                                    stroke="#000000"
                                    strokeLinejoin="round"
                                ></circle>{' '}
                                <circle
                                    cx="17.5"
                                    cy="20"
                                    r="1"
                                    stroke="#000000"
                                    strokeLinejoin="round"
                                ></circle>{' '}
                            </g>{' '}
                            <defs>
                                {' '}
                                <clipPath id="clip0_15_35">
                                    {' '}
                                    <rect width="24" height="24" fill="white"></rect>{' '}
                                </clipPath>
                                {' '}
                            </defs>
                        </g>
                    </svg>
                    <span className="text-2xl font-bold">Tu carrito esta vacío</span>
                    <span>Cuando agregues un producto, vas a poder verlo en este lugar.</span>
                    <Link
                        to="/productos"
                        className="bg-blue-900 p-2 rounded-lg text-lg text-white mt-10 hover:bg-blue-800 transition-all"
                    >
                        Ver productos
                    </Link>
                </div>
            ) : carriersLoading ? (
                <div className="min-h-[50vh] flex items-center justify-center">
                    <p className="text-sm text-gray-400">Cargando opciones de envío...</p>
                </div>
            ) : step === 'confirmation' ? (
                isCheckingPayment ? (
                    <p className="py-16 text-center">Verificando el estado del pago...</p>
                ) : (
                    <OrderConfirmation
                        success={orderSuccess ?? false}
                        pending={paymentPending}
                        errorMessage={paymentErrorMessage || undefined}
                        paymentMethod={selectedPayment ?? 'mercado_pago'}
                        orderNumber={orderNumber}
                        onRetry={paymentRetryUnavailable ? undefined : handleRetry}
                    />
                )
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    <div className="lg:col-span-8">
                        {step === 'cart' && <ProductList />}
                        {step === 'shipping' && (
                            <ShippingMethod
                                selected={shippingOption}
                                onSelect={setShippingOption}
                                selectedCarrier={selectedCarrier}
                                onSelectCarrier={setSelectedCarrier}
                            />
                        )}
                        {step === 'payment' && (
                            <PaymentMethod
                                selected={selectedPayment}
                                onSelect={setSelectedPayment}
                            />
                        )}
                        {step === 'credit_card' && (
                            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                                <CreditCardForm
                                    onDataChange={(_data, isValid, delta) => {
                                        setCardValid(isValid)
                                        setInstallmentDelta(delta)
                                    }}
                                />
                            </div>
                        )}
                        {step === 'billing' && (
                            <Billing
                                cartItems={cartItems}
                                shippingOption={shippingOption}
                                selectedCarrier={selectedCarrierObj}
                                shippingCost={shippingCost}
                                deliveryAddress={
                                    shippingOption === 'delivery' ? userAddress : null
                                }
                                paymentMethod={selectedPayment!}
                                subtotal={subtotal}
                                total={total}
                                onConfirm={handleConfirmOrder}
                                onBack={handleBack}
                            />
                        )}
                    </div>

                    {step !== 'billing' && (
                        <OrderSummary
                            step={step}
                            onNext={handleNext}
                            onBack={handleBack}
                            subtotal={subtotal}
                            total={total}
                            shippingCost={shippingCost}
                            canContinue={canContinue}
                        />
                    )}
                </div>
            )}
        </div>
    )
}

export default CartScreen
