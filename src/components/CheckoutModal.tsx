import { useEffect, useMemo, useState, type FC } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  MessageCircle,
  Store,
  Truck,
  X,
} from 'lucide-react';
import {
  LIMITS,
  PAYMENT_LABELS,
  type CartItem,
  type FulfillmentMethod,
  type Neighborhood,
  type Order,
  type PaymentMethod,
  type StoreSettings,
} from '../types/index.ts';
import {
  buildWhatsAppOrderUrl,
  formatBRL,
  formatPhoneBR,
  generateOrderNumber,
  getTodayDateKey,
} from '../lib/format.ts';
import { createOrder } from '../lib/firestore-service.ts';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  neighborhoods: Neighborhood[];
  onClose: () => void;
  onOrderCompleted: () => void;
}

export const CheckoutModal: FC<CheckoutModalProps> = ({
  open,
  items,
  settings,
  neighborhoods,
  onClose,
  onOrderCompleted,
}) => {
  const [step, setStep] = useState<'entrega' | 'pagamento' | 'confirmado'>('entrega');
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('delivery');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState('');
  const [customNeighborhood, setCustomNeighborhood] = useState('');
  const [street, setStreet] = useState('');
  const [number, setNumber] = useState('');
  const [complement, setComplement] = useState('');
  const [reference, setReference] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  const availablePayments = useMemo<PaymentMethod[]>(() => {
    const list: PaymentMethod[] = [];
    if (settings.acceptPix) list.push('pix');
    if (settings.acceptCash) list.push('dinheiro');
    if (settings.acceptCredit) list.push('credito');
    if (settings.acceptDebit) list.push('debito');
    return list.length > 0 ? list : ['pix', 'dinheiro', 'credito', 'debito'];
  }, [settings]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    availablePayments[0] ?? 'pix',
  );
  useEffect(() => {
    if (!availablePayments.includes(paymentMethod)) {
      setPaymentMethod(availablePayments[0] ?? 'pix');
    }
  }, [availablePayments, paymentMethod]);
  const [needsChange, setNeedsChange] = useState(false);
  const [changeForInput, setChangeForInput] = useState('');
  const [pixCopied, setPixCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<{
    orderNumber: string;
    whatsappUrl: string;
    total: number;
    deliveryFeePending: boolean;
    fulfillment: FulfillmentMethod;
    paymentMethod: PaymentMethod;
  } | null>(null);

  if (!open) return null;

  const activeNeighborhoods = neighborhoods.filter((n) => n.active);
  const hasRegisteredNeighborhoods = activeNeighborhoods.length > 0;
  const chosenNeighborhood = activeNeighborhoods.find(
    (n) => n.id === selectedNeighborhoodId,
  );

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );
  const deliveryFee =
    fulfillment === 'delivery' && chosenNeighborhood ? chosenNeighborhood.fee : 0;
  const deliveryFeePending =
    fulfillment === 'delivery' && !chosenNeighborhood;
  const total = subtotal + deliveryFee;

  const handleClose = () => {
    if (step === 'confirmado') {
      setStep('entrega');
      setConfirmedOrder(null);
      setErrorMsg('');
    }
    onClose();
  };

  const validateDeliveryStep = (): boolean => {
    setErrorMsg('');
    if (customerName.trim().length < 2) {
      setErrorMsg('Informe seu nome completo.');
      return false;
    }
    const phoneDigits = customerPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      setErrorMsg('Informe um telefone/WhatsApp válido com DDD.');
      return false;
    }
    if (fulfillment === 'delivery') {
      if (hasRegisteredNeighborhoods && !chosenNeighborhood && !customNeighborhood.trim()) {
        setErrorMsg('Selecione o seu bairro.');
        return false;
      }
      if (!hasRegisteredNeighborhoods && !customNeighborhood.trim()) {
        setErrorMsg('Informe o seu bairro.');
        return false;
      }
      if (street.trim().length < 3) {
        setErrorMsg('Informe o nome da rua.');
        return false;
      }
      if (!number.trim()) {
        setErrorMsg('Informe o número da residência.');
        return false;
      }
    }
    return true;
  };

  const handleNextStep = () => {
    if (validateDeliveryStep()) {
      setStep('pagamento');
    }
  };

  const handleCopyPix = async () => {
    if (!settings.pixKey) return;
    try {
      await navigator.clipboard.writeText(settings.pixKey);
      setPixCopied(true);
      setTimeout(() => setPixCopied(false), 2200);
    } catch {
      setErrorMsg('Não foi possível copiar automaticamente. Copie a chave manualmente.');
    }
  };

  const handleSubmitOrder = async () => {
    setErrorMsg('');
    if (items.length === 0) {
      setErrorMsg('Seu carrinho está vazio.');
      return;
    }

    let changeForValue: number | null = null;
    if (paymentMethod === 'dinheiro' && needsChange) {
      const parsed = Number(changeForInput.replace(/\./g, '').replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed < total) {
        setErrorMsg(
          `Informe um valor de troco igual ou maior que ${formatBRL(total)}.`,
        );
        return;
      }
      changeForValue = parsed;
    }

    setSubmitting(true);
    try {
      const orderNumber = generateOrderNumber();
      const resolvedNeighborhood =
        fulfillment === 'delivery'
          ? chosenNeighborhood?.name ?? customNeighborhood.trim()
          : '';

      const orderPayload: Omit<Order, 'id' | 'status' | 'createdAt' | 'updatedAt'> = {
        orderNumber,
        fulfillment,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        neighborhood: resolvedNeighborhood,
        street: fulfillment === 'delivery' ? street.trim() : '',
        number: fulfillment === 'delivery' ? number.trim() : '',
        complement: fulfillment === 'delivery' ? complement.trim() : '',
        reference: fulfillment === 'delivery' ? reference.trim() : '',
        paymentMethod,
        needsChange: paymentMethod === 'dinheiro' && needsChange,
        changeFor: changeForValue,
        items: items.map((it) => ({
          productId: it.productId,
          name: it.name,
          category: it.category,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          lineTotal: it.unitPrice * it.quantity,
          notes: it.notes,
          addons: it.addons,
        })),
        subtotal,
        deliveryFee,
        deliveryFeePending,
        total,
        notes: orderNotes.trim(),
        dateKey: getTodayDateKey(),
      };

      await createOrder(orderPayload);

      const whatsappUrl = buildWhatsAppOrderUrl(
        { ...orderPayload, status: 'recebido' },
        settings,
      );

      setConfirmedOrder({
        orderNumber,
        whatsappUrl,
        total,
        deliveryFeePending,
        fulfillment,
        paymentMethod,
      });
      setStep('confirmado');
      onOrderCompleted();
    } catch (err) {
      console.error('Failed to save order:', err);
      setErrorMsg(
        'Não foi possível registrar seu pedido no sistema agora. Tente novamente em instantes.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Finalização do pedido"
    >
      <div className="w-full max-w-xl max-h-[94vh] bg-[#141210] border border-[#F5F0E6]/10 rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0C0B0A] border-b border-[#F5F0E6]/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {step === 'pagamento' && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setStep('entrega');
                }}
                aria-label="Voltar para entrega"
                className="p-1.5 rounded-lg text-[#C8BCA8] hover:text-[#F5F0E6] hover:bg-[#1A1714] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 className="font-display text-lg font-semibold text-[#F5F0E6]">
                {step === 'entrega' && 'Como deseja receber seu pedido?'}
                {step === 'pagamento' && 'Forma de pagamento'}
                {step === 'confirmado' && 'Pedido registrado'}
              </h2>
              {step !== 'confirmado' && (
                <p className="text-xs text-[#8E8272]">
                  Etapa {step === 'entrega' ? '1' : '2'} de 2
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar checkout"
            className="p-2 rounded-lg text-[#C8BCA8] hover:text-[#F5F0E6] hover:bg-[#1A1714] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-[#881D1D]/20 border border-[#A92525]/50 text-sm text-[#F5F0E6]">
              {errorMsg}
            </div>
          )}

          {step === 'entrega' && (
            <>
              {/* Fulfillment Choice */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFulfillment('delivery')}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    fulfillment === 'delivery'
                      ? 'bg-[#C2410C]/15 border-[#C2410C] text-[#F5F0E6]'
                      : 'bg-[#1A1714] border-[#F5F0E6]/10 text-[#C8BCA8] hover:border-[#F5F0E6]/25'
                  }`}
                >
                  <Truck className="w-5 h-5 mb-2 text-[#D9531E]" />
                  <span className="block text-sm font-semibold">Delivery</span>
                  <span className="block text-xs text-[#8E8272] mt-0.5">
                    Receber em casa
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment('retirada')}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    fulfillment === 'retirada'
                      ? 'bg-[#C2410C]/15 border-[#C2410C] text-[#F5F0E6]'
                      : 'bg-[#1A1714] border-[#F5F0E6]/10 text-[#C8BCA8] hover:border-[#F5F0E6]/25'
                  }`}
                >
                  <Store className="w-5 h-5 mb-2 text-[#D9531E]" />
                  <span className="block text-sm font-semibold">Retirada</span>
                  <span className="block text-xs text-[#8E8272] mt-0.5">
                    Buscar no balcão
                  </span>
                </button>
              </div>

              {fulfillment === 'retirada' && (
                <div className="p-4 rounded-xl bg-[#1A1714] border border-[#F5F0E6]/10 flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#D9531E] shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-semibold text-[#F5F0E6]">
                      Endereço para retirada
                    </p>
                    <p className="text-[#C8BCA8] mt-0.5">
                      {settings.address}, {settings.city}
                    </p>
                  </div>
                </div>
              )}

              {/* Customer Info */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                    Nome completo *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    maxLength={LIMITS.NAME_MAX}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Seu nome"
                    className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                    Telefone / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    value={customerPhone}
                    maxLength={LIMITS.PHONE_MAX}
                    onChange={(e) => setCustomerPhone(formatPhoneBR(e.target.value))}
                    placeholder="(44) 99999-9999"
                    className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Delivery Fields */}
              {fulfillment === 'delivery' && (
                <div className="space-y-4 pt-3 border-t border-[#F5F0E6]/10">
                  <div>
                    <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                      Bairro *
                    </label>
                    {hasRegisteredNeighborhoods ? (
                      <select
                        value={selectedNeighborhoodId}
                        onChange={(e) => {
                          setSelectedNeighborhoodId(e.target.value);
                          setCustomNeighborhood('');
                        }}
                        className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
                      >
                        <option value="">Selecione seu bairro...</option>
                        {activeNeighborhoods.map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.name} — {formatBRL(n.fee)}
                            {n.estimatedMinutes ? ` (~${n.estimatedMinutes} min)` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={customNeighborhood}
                          maxLength={LIMITS.NEIGHBORHOOD_MAX}
                          onChange={(e) => setCustomNeighborhood(e.target.value)}
                          placeholder="Digite seu bairro"
                          className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                        />
                        <p className="text-xs text-[#C8BCA8]/80 mt-1.5">
                          Taxa de entrega a confirmar com a hamburgueria pelo WhatsApp.
                        </p>
                      </>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-[1fr_110px] gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                        Rua / Avenida *
                      </label>
                      <input
                        type="text"
                        value={street}
                        maxLength={LIMITS.STREET_MAX}
                        onChange={(e) => setStreet(e.target.value)}
                        placeholder="Nome da rua"
                        className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                        Número *
                      </label>
                      <input
                        type="text"
                        value={number}
                        maxLength={LIMITS.NUMBER_MAX}
                        onChange={(e) => setNumber(e.target.value)}
                        placeholder="Ex: 123"
                        className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                        Complemento
                      </label>
                      <input
                        type="text"
                        value={complement}
                        maxLength={LIMITS.COMPLEMENT_MAX}
                        onChange={(e) => setComplement(e.target.value)}
                        placeholder="Apto, casa dos fundos..."
                        className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                        Ponto de referência
                      </label>
                      <input
                        type="text"
                        value={reference}
                        maxLength={LIMITS.REFERENCE_MAX}
                        onChange={(e) => setReference(e.target.value)}
                        placeholder="Próximo a..."
                        className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#C8BCA8] mb-1.5">
                  Observações gerais (opcional)
                </label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.NOTES_MAX}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Algum detalhe adicional sobre a entrega ou retirada?"
                  className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none resize-none"
                />
              </div>
            </>
          )}

          {step === 'pagamento' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                {availablePayments.map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      paymentMethod === method
                        ? 'bg-[#C2410C]/15 border-[#C2410C] text-[#F5F0E6]'
                        : 'bg-[#1A1714] border-[#F5F0E6]/10 text-[#C8BCA8] hover:border-[#F5F0E6]/25'
                    }`}
                  >
                    <span className="text-sm font-semibold">
                      {PAYMENT_LABELS[method]}
                    </span>
                  </button>
                ))}
              </div>

              {paymentMethod === 'pix' && (
                <div className="p-4 rounded-xl bg-[#1A1714] border border-[#F5F0E6]/10 space-y-2">
                  <p className="text-sm font-semibold text-[#F5F0E6]">
                    Pagamento via Pix
                  </p>
                  {settings.pixKey ? (
                    <>
                      <p className="text-xs text-[#C8BCA8]">
                        Titular: {settings.pixHolder || settings.name}
                        {settings.pixKeyType ? ` · Tipo: ${settings.pixKeyType}` : ''}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <code className="flex-1 bg-[#0C0B0A] border border-[#F5F0E6]/10 rounded-lg px-3 py-2 text-xs text-[#F5F0E6] font-mono break-all">
                          {settings.pixKey}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyPix}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-xs font-medium shrink-0 cursor-pointer"
                        >
                          {pixCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copiar
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-[#8E8272] pt-1">
                        Após finalizar, envie o comprovante pelo WhatsApp para confirmação do pagamento.
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[#C8BCA8] leading-relaxed">
                      A chave Pix será enviada pela hamburgueria na confirmação do pedido via WhatsApp. Nenhum pagamento é processado automaticamente pelo site.
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'dinheiro' && (
                <div className="p-4 rounded-xl bg-[#1A1714] border border-[#F5F0E6]/10 space-y-3">
                  <p className="text-sm font-semibold text-[#F5F0E6]">
                    Precisa de troco?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNeedsChange(false)}
                      className={`px-4 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        !needsChange
                          ? 'bg-[#C2410C]/20 border-[#C2410C] text-[#F5F0E6]'
                          : 'bg-[#0C0B0A] border-[#F5F0E6]/10 text-[#C8BCA8]'
                      }`}
                    >
                      Não preciso de troco
                    </button>
                    <button
                      type="button"
                      onClick={() => setNeedsChange(true)}
                      className={`px-4 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                        needsChange
                          ? 'bg-[#C2410C]/20 border-[#C2410C] text-[#F5F0E6]'
                          : 'bg-[#0C0B0A] border-[#F5F0E6]/10 text-[#C8BCA8]'
                      }`}
                    >
                      Sim, preciso de troco
                    </button>
                  </div>
                  {needsChange && (
                    <div>
                      <label className="block text-xs text-[#C8BCA8] mb-1.5">
                        Troco para qual valor? (R$)
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={changeForInput}
                        onChange={(e) => setChangeForInput(e.target.value)}
                        placeholder="Ex: 100,00"
                        className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] font-mono tabular-nums focus:border-[#D9531E] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              {(paymentMethod === 'credito' || paymentMethod === 'debito') && (
                <div className="p-4 rounded-xl bg-[#1A1714] border border-[#F5F0E6]/10 text-xs text-[#C8BCA8] leading-relaxed">
                  O pagamento em {PAYMENT_LABELS[paymentMethod].toLowerCase()} é feito na maquininha no momento da entrega ou retirada.
                </div>
              )}

              {/* Order Summary */}
              <div className="pt-4 border-t border-[#F5F0E6]/10 space-y-2 text-sm">
                <div className="flex justify-between text-[#C8BCA8]">
                  <span>Subtotal ({items.reduce((s, i) => s + i.quantity, 0)} itens)</span>
                  <span className="font-mono tabular-nums">{formatBRL(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#C8BCA8]">
                  <span>
                    {fulfillment === 'delivery' ? 'Taxa de entrega' : 'Retirada no balcão'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {fulfillment === 'retirada'
                      ? 'R$ 0,00'
                      : deliveryFeePending
                        ? 'A confirmar'
                        : formatBRL(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-semibold text-[#F5F0E6] pt-2 border-t border-[#F5F0E6]/10">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">
                    {formatBRL(total)}
                    {deliveryFeePending ? ' + taxa' : ''}
                  </span>
                </div>
              </div>
            </>
          )}

          {step === 'confirmado' && confirmedOrder && (
            <div className="py-4 text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-[#C2410C]/20 text-[#D9531E] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <p className="text-xs font-mono text-[#C8BCA8]">
                  Pedido #{confirmedOrder.orderNumber}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#F5F0E6] mt-1">
                  Pedido salvo com sucesso
                </h3>
                <p className="text-sm text-[#C8BCA8] mt-2 max-w-sm mx-auto leading-relaxed">
                  Agora clique no botão abaixo para enviar a mensagem organizada do seu pedido para o WhatsApp da hamburgueria e confirmar o preparo.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#1A1714] border border-[#F5F0E6]/10 text-left text-sm space-y-1.5">
                <div className="flex justify-between text-[#C8BCA8]">
                  <span>Recebimento</span>
                  <span className="text-[#F5F0E6] font-medium">
                    {confirmedOrder.fulfillment === 'delivery'
                      ? 'Delivery'
                      : 'Retirada no balcão'}
                  </span>
                </div>
                <div className="flex justify-between text-[#C8BCA8]">
                  <span>Pagamento</span>
                  <span className="text-[#F5F0E6] font-medium">
                    {PAYMENT_LABELS[confirmedOrder.paymentMethod]}
                  </span>
                </div>
                <div className="flex justify-between text-[#C8BCA8] pt-1.5 border-t border-[#F5F0E6]/10">
                  <span>Total</span>
                  <span className="font-mono tabular-nums font-semibold text-[#F5F0E6]">
                    {formatBRL(confirmedOrder.total)}
                    {confirmedOrder.deliveryFeePending ? ' + taxa' : ''}
                  </span>
                </div>
              </div>

              <a
                href={confirmedOrder.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2.5 py-3.5 px-6 rounded-lg bg-[#1F7A4C] hover:bg-[#25915A] text-[#F5F0E6] text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                Confirmar envio pelo WhatsApp
              </a>

              <button
                type="button"
                onClick={handleClose}
                className="text-sm text-[#8E8272] hover:text-[#F5F0E6] transition-colors cursor-pointer"
              >
                Voltar ao cardápio
              </button>
            </div>
          )}
        </div>

        {/* Bottom CTA */}
        {step !== 'confirmado' && (
          <div className="px-6 py-4 bg-[#0C0B0A] border-t border-[#F5F0E6]/10 flex items-center justify-between gap-4">
            <div>
              <span className="block text-[11px] text-[#8E8272]">Total</span>
              <span className="font-mono tabular-nums text-base font-semibold text-[#F5F0E6]">
                {formatBRL(total)}
                {deliveryFeePending ? ' + taxa' : ''}
              </span>
            </div>

            {step === 'entrega' ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="px-6 py-3 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-sm font-semibold transition-colors cursor-pointer"
              >
                Ir para pagamento
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitOrder}
                className="px-6 py-3 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] disabled:opacity-60 text-[#F5F0E6] text-sm font-semibold transition-colors cursor-pointer"
              >
                {submitting ? 'Registrando...' : 'Finalizar pedido'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
