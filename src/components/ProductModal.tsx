import { useEffect, useState, type FC } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  LIMITS,
  type Addon,
  type Product,
  type SelectedAddon,
} from '../types/index.ts';
import { formatBRL, getEffectivePrice } from '../lib/format.ts';
import { ProductMedia } from './BrandMark.tsx';

interface ProductModalProps {
  product: Product | null;
  addons: Addon[];
  onClose: () => void;
  onAddToCart: (payload: {
    product: Product;
    quantity: number;
    notes: string;
    addons: SelectedAddon[];
  }) => void;
}

export const ProductModal: FC<ProductModalProps> = ({
  product,
  addons,
  onClose,
  onAddToCart,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  useEffect(() => {
    setQuantity(1);
    setNotes('');
    setSelectedAddonIds([]);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const eligibleAddons = addons.filter(
    (a) =>
      a.available &&
      (a.categories.length === 0 || a.categories.includes(product.category)),
  );

  const selectedAddons: SelectedAddon[] = eligibleAddons
    .filter((a) => selectedAddonIds.includes(a.id))
    .map((a) => ({ id: a.id, name: a.name, price: a.price }));

  const basePrice = getEffectivePrice(product);
  const addonsSum = selectedAddons.reduce((acc, a) => acc + a.price, 0);
  const unitPrice = basePrice + addonsSum;
  const total = unitPrice * quantity;
  const hasPromo =
    !product.awaitingPrice &&
    product.promoActive &&
    typeof product.promoPrice === 'number' &&
    product.promoPrice > 0 &&
    product.promoPrice < product.price;

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id)
        ? prev.filter((item) => item !== id)
        : prev.length < LIMITS.MAX_ADDONS_PER_ITEM
          ? [...prev, id]
          : prev,
    );
  };

  const handleConfirm = () => {
    if (product.awaitingPrice || !product.available) return;
    onAddToCart({
      product,
      quantity,
      notes: notes.trim(),
      addons: selectedAddons,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[92vh] bg-[#141210] border border-[#F5F0E6]/10 rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do produto"
          className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-[#0C0B0A]/80 border border-[#F5F0E6]/15 text-[#F5F0E6] flex items-center justify-center hover:bg-[#1A1714] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Image */}
        <div className="h-56 sm:h-64 w-full shrink-0 bg-[#0C0B0A]">
          <ProductMedia
            imageUrl={product.imageUrl}
            alt={product.name}
            category={product.category}
            beverageTone={product.beverageTone}
          />
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          <div>
            <p className="text-xs text-[#C8BCA8]/80 mb-1.5">
              {CATEGORY_LABELS[product.category]}
              {hasPromo ? ' · Promoção' : ''}
            </p>
            <h2
              id="product-modal-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F0E6]"
            >
              {product.name}
            </h2>
            <p className="text-sm text-[#C8BCA8] mt-2 leading-relaxed">
              {product.description}
            </p>

            <div className="mt-4 flex items-baseline gap-2.5">
              {product.awaitingPrice ? (
                <span className="text-sm font-medium text-[#D9531E]">
                  Valor aguardando confirmação do proprietário
                </span>
              ) : (
                <>
                  <span className="font-mono tabular-nums text-xl font-semibold text-[#F5F0E6]">
                    {formatBRL(basePrice)}
                  </span>
                  {hasPromo && (
                    <span className="font-mono tabular-nums text-sm text-[#8E8272] line-through">
                      {formatBRL(product.price)}
                    </span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Authorized Addons (strictly admin-configured, empty until owner adds them) */}
          {!product.awaitingPrice && eligibleAddons.length > 0 && (
            <div className="pt-5 border-t border-[#F5F0E6]/10">
              <h3 className="text-sm font-semibold text-[#F5F0E6] mb-3">
                Adicionais autorizados
              </h3>
              <div className="space-y-2">
                {eligibleAddons.map((addon) => {
                  const selected = selectedAddonIds.includes(addon.id);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#C2410C]/15 border-[#C2410C] text-[#F5F0E6]'
                          : 'bg-[#1A1714] border-[#F5F0E6]/10 text-[#C8BCA8] hover:border-[#F5F0E6]/25'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-sm">
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border ${
                            selected
                              ? 'bg-[#C2410C] border-[#C2410C] text-[#F5F0E6]'
                              : 'border-[#8E8272]'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3" />}
                        </span>
                        {addon.name}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-[#F5F0E6]">
                        + {formatBRL(addon.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes */}
          {!product.awaitingPrice && (
            <div className="pt-5 border-t border-[#F5F0E6]/10">
              <label
                htmlFor="product-notes"
                className="block text-sm font-semibold text-[#F5F0E6] mb-2"
              >
                Observações do pedido
              </label>
              <textarea
                id="product-notes"
                rows={3}
                maxLength={LIMITS.NOTES_MAX}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: retirar cebola, sem picles, ponto da carne ou algum detalhe especial..."
                className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#8E8272] focus:border-[#D9531E] focus:outline-none resize-none"
              />
              <p className="text-[11px] text-[#8E8272] mt-1 text-right font-mono tabular-nums">
                {notes.length}/{LIMITS.NOTES_MAX}
              </p>
            </div>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="p-4 sm:px-6 bg-[#0C0B0A] border-t border-[#F5F0E6]/10 flex items-center gap-3 shrink-0">
          {product.awaitingPrice ? (
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-lg bg-[#1A1714] hover:bg-[#221E1A] border border-[#F5F0E6]/15 text-[#F5F0E6] text-sm font-medium transition-colors cursor-pointer"
            >
              Fechar · Produto aguardando confirmação de valor
            </button>
          ) : !product.available ? (
            <button
              type="button"
              disabled
              className="w-full py-3 rounded-lg bg-[#1A1714] text-[#8E8272] text-sm font-medium cursor-not-allowed"
            >
              Indisponível no momento
            </button>
          ) : (
            <>
              <div className="flex items-center bg-[#1A1714] border border-[#F5F0E6]/10 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Diminuir quantidade"
                  className="p-3 text-[#C8BCA8] hover:text-[#F5F0E6] transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-mono tabular-nums text-sm font-medium text-[#F5F0E6]">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="Aumentar quantidade"
                  className="p-3 text-[#C8BCA8] hover:text-[#F5F0E6] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleConfirm}
                className="flex-1 inline-flex items-center justify-between gap-2 px-5 py-3 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>Adicionar</span>
                <span className="font-mono tabular-nums">{formatBRL(total)}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
