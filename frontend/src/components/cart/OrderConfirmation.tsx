import { Link } from 'react-router'
import type { PaymentMethodId } from '../../types/paymentMethod'

interface OrderConfirmationProps {
    success: boolean
    pending?: boolean
    errorMessage?: string
    paymentMethod: PaymentMethodId
    orderNumber: string
    onRetry?: () => void
}

const successMessages: Record<PaymentMethodId, { title: string; body: string }> = {
    cash: {
        title: '¡Pedido recibido!',
        body: 'Te enviamos los datos para completar el pago. Cuando se confirme, procesaremos tu pedido.',
    },
    bank_deposit: {
        title: '¡Pedido recibido! Esperando transferencia',
        body: 'Realizá la transferencia con los datos bancarios indicados. Tu pedido queda reservado y se procesará cuando confirmemos el pago (luego la transferencia pasará a revisión).',
    },
    credit_card: {
        title: 'Pago con tarjeta no disponible',
        body: 'Este método no está habilitado por ahora. Usá Mercado Pago o transferencia.',
    },
    mercado_pago: {
        title: '¡Pago aprobado!',
        body: 'Tu pago fue confirmado por Mercado Pago. Recibirás un mail con la confirmación y el seguimiento de tu pedido.',
    },
}

const pendingMessages: Record<PaymentMethodId, { title: string; body: string }> = {
    cash: {
        title: 'Esperando pago',
        body: 'Tu pedido fue creado y está esperando el pago. Se procesará cuando se confirme.',
    },
    bank_deposit: {
        title: 'Esperando transferencia',
        body: 'Tu pedido fue creado y está esperando la transferencia. Cuando envíes el comprobante, pasará a revisión.',
    },
    credit_card: {
        title: 'Pago pendiente',
        body: 'Este método no está habilitado por ahora.',
    },
    mercado_pago: {
        title: 'Esperando el pago',
        body: 'Tu pedido fue creado y estamos esperando la confirmación automática de Mercado Pago. Si abandonaste el checkout, podés reintentar mientras la orden siga pendiente.',
    },
}

const errorMessages: Record<PaymentMethodId, { title: string; body: string }> = {
    cash: {
        title: 'Hubo un problema',
        body: 'No pudimos procesar tu pedido. Por favor, intentá nuevamente o contactanos para ayuda.',
    },
    bank_deposit: {
        title: 'Hubo un problema',
        body: 'No pudimos procesar tu pedido. Por favor, intentá nuevamente o contactanos para ayuda.',
    },
    credit_card: {
        title: 'Pago con tarjeta no disponible',
        body: 'No procesamos cobros con tarjeta directa. Usá Mercado Pago o transferencia.',
    },
    mercado_pago: {
        title: 'No se pudo completar el pago',
        body: 'El pago no fue aprobado o la orden venció. Si el stock sigue disponible, generá un nuevo pedido.',
    },
}

const OrderConfirmation = ({
    success,
    pending = false,
    errorMessage,
    paymentMethod,
    orderNumber,
    onRetry,
}: OrderConfirmationProps) => {
    const message = pending
        ? pendingMessages[paymentMethod]
        : success
          ? successMessages[paymentMethod]
          : errorMessages[paymentMethod]
    const title = message.title
    const body = errorMessage ?? message.body

    return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center text-center gap-6 py-12">
            {success || pending ? (
                <>
                    <div
                        className={`w-20 h-20 rounded-full border-2 flex items-center justify-center ${
                            pending
                                ? 'bg-amber-50 border-amber-500'
                                : 'bg-blue-50 border-blue-900'
                        }`}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2.5}
                            stroke="currentColor"
                            className={`w-10 h-10 ${pending ? 'text-amber-600' : 'text-blue-900'}`}
                        >
                            {pending ? (
                                <>
                                    <circle cx="12" cy="12" r="9" />
                                    <path strokeLinecap="round" d="M12 7v5l3 2" />
                                </>
                            ) : (
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="m4.5 12.75 6 6 9-13.5"
                                />
                            )}
                        </svg>
                    </div>

                    <div className="flex flex-col gap-2 max-w-md">
                        <h2 className="text-2xl font-bold text-black">{title}</h2>
                        <p className="text-gray-500 text-sm leading-relaxed">{body}</p>
                    </div>

                    <div className="bg-gray-50 border border-gray-200 rounded-xl px-6 py-3 flex flex-col gap-1">
                        <span className="text-xs text-gray-400 uppercase tracking-widest">
                            Número de pedido
                        </span>
                        <span className="font-mono font-bold text-blue-900 text-lg">
                            {orderNumber}
                        </span>
                    </div>

                    <Link
                        to="/productos"
                        className="bg-blue-900 hover:bg-blue-800 text-white font-bold py-3 px-8 rounded-xl uppercase tracking-widest transition-all active:scale-95 text-sm"
                    >
                        Seguir comprando
                    </Link>
                </>
            ) : (
                <>
                    {/* Ícono error */}
                    <div className="w-20 h-20 rounded-full bg-red-50 border-2 border-red-400 flex items-center justify-center">
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2.5}
                            stroke="currentColor"
                            className="w-10 h-10 text-red-400"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M6 18 18 6M6 6l12 12"
                            />
                        </svg>
                    </div>

                    <div className="flex flex-col gap-2 max-w-md">
                        <h2 className="text-2xl font-bold text-black">{title}</h2>
                        <p className="text-gray-500 text-sm leading-relaxed">
                            {body}
                        </p>
                    </div>

                    <div className="flex flex-col gap-3 w-full max-w-xs">
                        {onRetry && (
                            <button
                                type="button"
                                onClick={onRetry}
                                className="w-full bg-blue-900 hover:bg-blue-800 text-white font-bold py-3 rounded-xl uppercase tracking-widest transition-all active:scale-95 text-sm"
                            >
                                Reintentar
                            </button>
                        )}
                        <Link
                            to="/carrito"
                            className="w-full text-center py-3 rounded-xl border border-blue-900 text-blue-900 font-bold hover:bg-blue-900/10 transition-colors text-sm"
                        >
                            Volver al carrito
                        </Link>
                    </div>
                </>
            )}
        </div>
    )
}

export default OrderConfirmation
