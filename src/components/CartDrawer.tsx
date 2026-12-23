import type { FC } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import type { CartItem } from '../types/index.ts';
import { formatBRL } from '../lib/format.ts';
import { ProductMedia } from './BrandMark.tsx';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onClearCart: () => void;
  onCheckout: () => void;
}

export const CartDrawer: FC<CartDrawerProps> = ({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onCheckout,
}) => {
  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0,
  );
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Carrinho de compras"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-[#12100E] border-l border-[#F5F0E6]/10 h-full flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#F5F0E6]/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#F5F0E6]">
              Seu carrinho
            </h2>
            <p className="text-xs text-[#8E8272] mt-0.5 font-mono tabular-nums">
              {totalCount} {totalCount === 1 ? 'item' : 'itens'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                className="text-xs text-[#8E8272] hover:text-[#D9531E] transition-colors px-2 py-1 cursor-pointer"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar carrinho"
              className="p-2 rounded-lg text-[#C8BCA8] hover:text-[#F5F0E6] hover:bg-[#1A1714] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-14 h-14 rounded-2xl bg-[#1A1714] border border-[#F5F0E6]/10 flex items-center justify-center mb-4 text-[#8E8272]">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="font-display text-lg text-[#F5F0E6] mb-1">
                Seu carrinho está vazio
              </p>
              <p className="text-sm text-[#8E8272] max-w-xs mb-6">
                Escolha seus hambúrgueres, combos ou entradas no cardápio para montar o pedido.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-sm font-medium transition-colors cursor-pointer"
              >
                Ver cardápio
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#F5F0E6]/8">
              {items.map((item) => (
                <li key={item.cartKey} className="py-4 flex gap-3.5">
                  <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-[#1A1714]">
                    <ProductMedia
                      imageUrl={item.imageUrl}
                      alt={item.name}
                      category={item.category}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F5F0E6] leading-snug">
                        {item.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartKey)}
                        aria-label={`Remover ${item.name}`}
                        className="text-[#8E8272] hover:text-[#D9531E] p-0.5 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {item.addons.length > 0 && (
                      <p className="text-xs text-[#C8BCA8]/80 mt-1 leading-snug">
                        + {item.addons.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    {item.notes && (
                      <p className="text-xs text-[#D9531E]/90 mt-1 italic break-words">
                        Obs: {item.notes}
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center bg-[#1A1714] border border-[#F5F0E6]/10 rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey, -1)}
                          aria-label={`Diminuir quantidade de ${item.name}`}
                          className="px-2.5 py-1 text-[#C8BCA8] hover:text-[#F5F0E6] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono tabular-nums text-xs text-[#F5F0E6]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.cartKey, 1)}
                          aria-label={`Aumentar quantidade de ${item.name}`}
                          className="px-2.5 py-1 text-[#C8BCA8] hover:text-[#F5F0E6] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        <span className="block font-mono tabular-nums text-sm font-medium text-[#F5F0E6]">
                          {formatBRL(item.unitPrice * item.quantity)}
                        </span>
                        {item.quantity > 1 && (
                          <span className="block font-mono tabular-nums text-[11px] text-[#8E8272]">
                            {formatBRL(item.unitPrice)} cada
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Summary Footer */}
        {items.length > 0 && (
          <div className="px-6 py-5 bg-[#0C0B0A] border-t border-[#F5F0E6]/10 space-y-3">
            <div className="flex items-center justify-between text-sm text-[#C8BCA8]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-[#F5F0E6]">
                {formatBRL(subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-[#8E8272]">
              <span>Taxa de entrega</span>
              <span>Calculada na finalização</span>
            </div>
            <div className="pt-3 border-t border-[#F5F0E6]/10 flex items-center justify-between">
              <span className="text-sm font-semibold text-[#F5F0E6]">Total estimado</span>
              <span className="font-mono tabular-nums text-lg font-semibold text-[#F5F0E6]">
                {formatBRL(subtotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full py-3.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-sm font-semibold transition-colors cursor-pointer"
            >
              Finalizar pedido
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
