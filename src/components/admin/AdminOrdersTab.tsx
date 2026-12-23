import { useMemo, useState, type FC } from 'react';
import { Clock, MapPin, MessageCircle, Phone, User } from 'lucide-react';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_LIST,
  PAYMENT_LABELS,
  type Order,
  type OrderStatus,
} from '../../types/index.ts';
import {
  formatBRL,
  formatOrderTimestamp,
  getTodayDateKey,
} from '../../lib/format.ts';
import { updateOrderStatus } from '../../lib/firestore-service.ts';

interface AdminOrdersTabProps {
  orders: Order[];
  loading: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}

const ACTIVE_STATUSES: OrderStatus[] = [
  'recebido',
  'confirmado',
  'preparando',
  'saiu_entrega',
  'pronto_retirada',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  recebido: 'text-[#F59E0B] border-[#F59E0B]/30 bg-[#F59E0B]/10',
  confirmado: 'text-[#60A5FA] border-[#60A5FA]/30 bg-[#60A5FA]/10',
  preparando: 'text-[#D9531E] border-[#D9531E]/35 bg-[#C2410C]/15',
  saiu_entrega: 'text-[#A78BFA] border-[#A78BFA]/30 bg-[#A78BFA]/10',
  pronto_retirada: 'text-[#34D399] border-[#34D399]/30 bg-[#34D399]/10',
  concluido: 'text-[#6EE7B7] border-[#6EE7B7]/25 bg-[#1F7A4C]/15',
  cancelado: 'text-[#F87171] border-[#F87171]/30 bg-[#881D1D]/15',
};

export const AdminOrdersTab: FC<AdminOrdersTabProps> = ({
  orders,
  loading,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'andamento' | 'historico' | 'todos'>('andamento');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const todayKey = getTodayDateKey();

  const stats = useMemo(() => {
    const todayOrders = orders.filter((o) => o.dateKey === todayKey);
    const nonCanceledToday = todayOrders.filter((o) => o.status !== 'cancelado');
    const revenueToday = nonCanceledToday.reduce((sum, o) => sum + (o.total || 0), 0);
    const inProgressCount = orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).length;

    const productCounts = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of orders) {
      if (o.status === 'cancelado') continue;
      for (const item of o.items || []) {
        const prev = productCounts.get(item.name) ?? {
          name: item.name,
          qty: 0,
          revenue: 0,
        };
        prev.qty += item.quantity;
        prev.revenue += item.lineTotal;
        productCounts.set(item.name, prev);
      }
    }
    const topProducts = Array.from(productCounts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      todayCount: todayOrders.length,
      revenueToday,
      inProgressCount,
      topProducts,
    };
  }, [orders, todayKey]);

  const filteredOrders = useMemo(() => {
    if (filter === 'andamento') {
      return orders.filter((o) => ACTIVE_STATUSES.includes(o.status));
    }
    if (filter === 'historico') {
      return orders.filter(
        (o) => o.status === 'concluido' || o.status === 'cancelado',
      );
    }
    return orders;
  }, [orders, filter]);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
      onNotify(`Status atualizado para "${ORDER_STATUS_LABELS[nextStatus]}".`);
    } catch {
      onNotify('Não foi possível atualizar o status do pedido.', true);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-[#141210] border border-[#F5F0E6]/10">
          <p className="text-xs text-[#C8BCA8]">Pedidos do dia</p>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#F5F0E6] mt-2">
            {stats.todayCount}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-[#141210] border border-[#F5F0E6]/10">
          <p className="text-xs text-[#C8BCA8]">Faturamento do dia</p>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#F5F0E6] mt-2">
            {formatBRL(stats.revenueToday)}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-[#141210] border border-[#F5F0E6]/10">
          <p className="text-xs text-[#C8BCA8]">Em andamento</p>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#D9531E] mt-2">
            {stats.inProgressCount}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-[#141210] border border-[#F5F0E6]/10">
          <p className="text-xs text-[#C8BCA8]">Total registrado</p>
          <p className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#F5F0E6] mt-2">
            {orders.length}
          </p>
        </div>
      </div>

      {/* Top Selling Products */}
      {stats.topProducts.length > 0 && (
        <div className="p-6 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10">
          <h3 className="font-display text-lg font-semibold text-[#F5F0E6] mb-4">
            Produtos mais vendidos
          </h3>
          <div className="space-y-3">
            {stats.topProducts.map((p, idx) => {
              const maxQty = stats.topProducts[0]?.qty || 1;
              const widthPct = Math.max(10, Math.round((p.qty / maxQty) * 100));
              return (
                <div key={p.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-[#F5F0E6]">
                      <span className="font-mono text-[#8E8272] mr-2">
                        {idx + 1}.
                      </span>
                      {p.name}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-[#C8BCA8]">
                      {p.qty}x · {formatBRL(p.revenue)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#0C0B0A] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#881D1D] to-[#D9531E]"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-[#141210] border border-[#F5F0E6]/10 rounded-lg">
          {[
            { id: 'andamento' as const, label: `Em andamento (${stats.inProgressCount})` },
            { id: 'historico' as const, label: 'Histórico' },
            { id: 'todos' as const, label: 'Todos' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#C2410C] text-[#F5F0E6]'
                  : 'text-[#C8BCA8] hover:text-[#F5F0E6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="p-12 text-center text-sm text-[#8E8272] rounded-2xl bg-[#141210] border border-[#F5F0E6]/10">
          Carregando pedidos em tempo real...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#141210] border border-[#F5F0E6]/10">
          <p className="font-display text-lg text-[#F5F0E6] mb-1">
            Nenhum pedido nesta visualização
          </p>
          <p className="text-sm text-[#8E8272]">
            Assim que um cliente finalizar um pedido no site, ele aparece aqui automaticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const phoneDigits = order.customerPhone.replace(/\D/g, '');
            const waClientUrl = phoneDigits
              ? `https://wa.me/${phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`}?text=${encodeURIComponent(
                  `Olá ${order.customerName}! Atualização do seu pedido #${order.orderNumber} na O Porão Hamburgueria: ${ORDER_STATUS_LABELS[order.status]}.`,
                )}`
              : '';

            return (
              <article
                key={order.id}
                className="p-5 sm:p-6 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 space-y-5"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h4 className="font-mono tabular-nums text-base font-semibold text-[#F5F0E6]">
                        Pedido #{order.orderNumber}
                      </h4>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${STATUS_STYLE[order.status]}`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#C8BCA8] mt-2">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#8E8272]" />
                        {order.customerName}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-[#8E8272]" />
                        {order.customerPhone}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#8E8272]" />
                        {formatOrderTimestamp(order.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#F5F0E6]">
                      {formatBRL(order.total)}
                      {order.deliveryFeePending ? (
                        <span className="text-xs text-[#D9531E] font-sans ml-1">
                          + taxa
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-[#C8BCA8] mt-0.5">
                      {PAYMENT_LABELS[order.paymentMethod]}
                      {order.paymentMethod === 'dinheiro' && order.needsChange && order.changeFor
                        ? ` · troco p/ ${formatBRL(order.changeFor)}`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Items */}
                <div className="py-4 border-y border-[#F5F0E6]/8 space-y-2">
                  {(order.items || []).map((item, idx) => (
                    <div key={`${order.id}-${idx}`} className="flex items-start justify-between gap-4 text-sm">
                      <div>
                        <span className="font-mono tabular-nums text-[#D9531E] mr-2">
                          {item.quantity}x
                        </span>
                        <span className="text-[#F5F0E6] font-medium">{item.name}</span>
                        {item.addons && item.addons.length > 0 && (
                          <p className="text-xs text-[#C8BCA8] pl-7 mt-0.5">
                            + {item.addons.map((a) => a.name).join(', ')}
                          </p>
                        )}
                        {item.notes && (
                          <p className="text-xs text-[#D9531E]/90 pl-7 mt-0.5 italic">
                            Obs: {item.notes}
                          </p>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-[#C8BCA8] shrink-0">
                        {formatBRL(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Address & Notes */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-[#C8BCA8]">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#D9531E] shrink-0 mt-0.5" />
                    <div>
                      {order.fulfillment === 'delivery' ? (
                        <>
                          <span className="text-[#F5F0E6] font-medium">Delivery:</span>{' '}
                          {order.street}, nº {order.number} — {order.neighborhood}
                          {order.complement ? ` (${order.complement})` : ''}
                          {order.reference ? ` · Ref: ${order.reference}` : ''}
                        </>
                      ) : (
                        <span className="text-[#F5F0E6] font-medium">
                          Retirada no balcão
                        </span>
                      )}
                      {order.notes && (
                        <p className="text-[#D9531E]/90 mt-1 italic">
                          Obs do pedido: {order.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {waClientUrl && (
                    <a
                      href={waClientUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F7A4C]/20 hover:bg-[#1F7A4C]/35 border border-[#1F7A4C]/40 text-[#F5F0E6] text-xs font-medium shrink-0 self-start"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Avisar cliente
                    </a>
                  )}
                </div>

                {/* Status Action Buttons */}
                <div className="pt-2">
                  <p className="text-[11px] text-[#8E8272] mb-2">
                    Atualizar status do pedido:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ORDER_STATUS_LIST.map((st) => {
                      const active = order.status === st;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={updatingId === order.id || active}
                          onClick={() => handleStatusChange(order.id, st)}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer disabled:cursor-default ${
                            active
                              ? STATUS_STYLE[st]
                              : 'bg-[#0C0B0A] border-[#F5F0E6]/10 text-[#C8BCA8] hover:border-[#F5F0E6]/30 hover:text-[#F5F0E6]'
                          }`}
                        >
                          {ORDER_STATUS_LABELS[st]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
