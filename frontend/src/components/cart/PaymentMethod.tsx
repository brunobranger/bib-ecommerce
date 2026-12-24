import { useState, useEffect } from 'react'
import { fetchPaymentMethods } from '../../data/paymentMethods'
import { configService } from '../../services/configService'
import type { PaymentMethodId } from '../../types/paymentMethod'
import MercadoPagoDetail from './MercadoPagoDetail'

interface PaymentMethodProps {
    selected: PaymentMethodId | null
    onSelect: (id: PaymentMethodId) => void
}

const paymentLabels: Record<PaymentMethodId, string> = {
    cash: 'Efectivo / Transferencia',
    bank_deposit: 'Transferencia / Depósito bancario',
    credit_card: 'Tarjeta de crédito (no disponible)',
    mercado_pago: 'Mercado Pago',
}

const PaymentMethod = ({ selected, onSelect }: PaymentMethodProps) => {
    const [methods, setMethods] = useState<Array<{ id: string; label: string; description: string }>>(
        []
    )
    const [bankDetails, setBankDetails] = useState<{
        bank: string
        account_type: string
        cbu: string
        alias: string
        holder: string
        cuit: string
    } | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        Promise.all([fetchPaymentMethods(), configService.getBankDetails()])
            .then(([methods, bank]) => {
                setMethods(methods)
                setBankDetails(bank)
            })
            .catch(() => {
                // Si falla, se muestran valores por defecto vacíos
            })
            .finally(() => setLoading(false))
    }, [])

    if (loading) {
        return (
            <div className="flex flex-col gap-4 p-6">
                <div className="text-center text-gray-400 text-sm">Cargando métodos de pago...</div>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-4">
            {methods.map(method => (
                <div
                    key={method.id}
                    className={`bg-white border rounded-2xl shadow-sm transition-all overflow-hidden
                        ${selected === method.id ? 'border-blue-900 ring-2 ring-blue-900/20' : 'border-gray-200'}`}
                >
                    {/* Cabecera clickeable */}
                    <button
                        type="button"
                        onClick={() => onSelect(method.id as PaymentMethodId)}
                        className="w-full flex items-center justify-between p-6 text-left"
                    >
                        <div className="flex items-center gap-4">
                            {/* Radio custom */}
                            <div
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0
                                ${selected === method.id ? 'border-blue-900' : 'border-gray-300'}`}
                            >
                                {selected === method.id && (
                                    <div className="w-2.5 h-2.5 rounded-full bg-blue-900" />
                                )}
                            </div>
                            <div>
                                <span className="text-base font-semibold text-black uppercase tracking-wide">
                                    {method.label}
                                </span>
                                <p className="text-xs text-gray-400 mt-0.5 normal-case tracking-normal">
                                    {method.description}
                                </p>
                            </div>
                        </div>
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            strokeWidth={2.5}
                            stroke="currentColor"
                            className={`w-5 h-5 text-blue-900 transition-transform shrink-0 ml-4
                                ${selected === method.id ? 'rotate-90' : ''}`}
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m8.25 4.5 7.5 7.5-7.5 7.5"
                            />
                        </svg>
                    </button>

                    {/* Detalle expandido */}
                    {selected === method.id && (
                        <div className="px-6 pb-6 border-t border-gray-100 pt-5">
                            {method.id === 'bank_deposit' && bankDetails && (
                                <BankDepositDetail bank={bankDetails} />
                            )}
                            {method.id === 'mercado_pago' && (
                                <MercadoPagoDetail
                                    preferenceId={null}
                                    loading={false}
                                    error={null}
                                />
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

// --- Sub-componentes de detalle ---

const BankDepositDetail = ({ bank }: { bank: { bank: string; account_type: string; cbu: string; alias: string; holder: string; cuit: string } }) => (
    <div className="flex flex-col gap-3">
        <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Datos bancarios</p>
        <div className="flex flex-col gap-2 bg-gray-50 rounded-xl p-4 text-sm">
            <div className="flex justify-between">
                <span className="text-gray-500">Banco</span>
                <span className="font-semibold text-black">{bank.bank}</span>
            </div>
            <hr className="border-gray-200" />
            <div className="flex justify-between">
                <span className="text-gray-500">Tipo de cuenta</span>
                <span className="font-semibold text-black">{bank.account_type}</span>
            </div>
            <hr className="border-gray-200" />
            <div className="flex justify-between">
                <span className="text-gray-500">Titular</span>
                <span className="font-semibold text-black">{bank.holder}</span>
            </div>
            <hr className="border-gray-200" />
            <div className="flex justify-between">
                <span className="text-gray-500">CUIT</span>
                <span className="font-semibold text-black">{bank.cuit}</span>
            </div>
            <hr className="border-gray-200" />
            <div className="flex justify-between items-center">
                <span className="text-gray-500">CBU</span>
                <span className="font-semibold text-black font-mono text-xs">
                    {bank.cbu}
                </span>
            </div>
            <hr className="border-gray-200" />
            <div className="flex justify-between">
                <span className="text-gray-500">Alias</span>
                <span className="font-semibold text-black">{bank.alias}</span>
            </div>
        </div>
        <p className="text-xs text-gray-400">
            Una vez realizado el depósito, envianos el comprobante para confirmar tu pedido.
        </p>
    </div>
)

export default PaymentMethod
