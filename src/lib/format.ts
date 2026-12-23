import {
  PAYMENT_LABELS,
  type DayKey,
  type Order,
  type Product,
  type StoreSettings,
} from '../types/index.ts';

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe);
}

export function getEffectivePrice(product: Product): number {
  if (product.awaitingPrice) return 0;
  if (
    product.promoActive &&
    typeof product.promoPrice === 'number' &&
    product.promoPrice > 0 &&
    product.promoPrice < product.price
  ) {
    return product.promoPrice;
  }
  return product.price;
}

export function isValidImageUrl(url?: string): boolean {
  if (!url || !url.trim()) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return true;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidSafeHref(url?: string): string {
  if (!url || !url.trim()) return '#';
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

export function getTodayDateKey(): string {
  // Use Brazil São Paulo timezone so daily sales match Umuarama - PR
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getCurrentDayKey(): DayKey {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short',
  })
    .format(new Date())
    .toLowerCase();
  const map: Record<string, DayKey> = {
    mon: 'seg',
    tue: 'ter',
    wed: 'qua',
    thu: 'qui',
    fri: 'sex',
    sat: 'sab',
    sun: 'dom',
  };
  return map[weekday] ?? 'ter';
}

export function getOpenStatus(settings: StoreSettings): {
  isOpen: boolean;
  label: string;
  todayText: string;
} {
  const key = getCurrentDayKey();
  const today = settings.hours[key];
  if (!today || today.closed) {
    return {
      isOpen: false,
      label: 'Fechado hoje',
      todayText: `${today?.label ?? 'Hoje'}: Fechado`,
    };
  }
  const nowStr = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
  const isOpen = nowStr >= today.open && nowStr <= today.close;
  return {
    isOpen,
    label: isOpen ? `Aberto agora · até ${today.close}` : `Abre às ${today.open}`,
    todayText: `${today.label}: ${today.open} às ${today.close}`,
  };
}

export function formatPhoneBR(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `${hh}${mm}-${rand}`;
}

export function formatOrderTimestamp(ts: unknown): string {
  if (!ts) return 'Agora';
  try {
    if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
      const date = (ts as { toDate: () => Date }).toDate();
      return new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(date);
    }
    if (ts instanceof Date) {
      return new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(ts);
    }
    return 'Agora';
  } catch {
    return 'Agora';
  }
}

export function buildWhatsAppOrderUrl(
  order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>,
  settings: StoreSettings,
): string {
  const phone = settings.whatsapp.replace(/\D/g, '') || '5544988289060';
  const lines: string[] = [];

  lines.push(`*NOVO PEDIDO — ${settings.name.toUpperCase()}*`);
  lines.push(`*Pedido:* #${order.orderNumber}`);
  lines.push('');
  lines.push(`*Cliente:* ${order.customerName}`);
  lines.push(`*Telefone:* ${order.customerPhone}`);
  lines.push('');
  lines.push('*ITENS DO PEDIDO:*');

  order.items.forEach((item, idx) => {
    lines.push(`${idx + 1}. *${item.quantity}x ${item.name}* — ${formatBRL(item.lineTotal)}`);
    if (item.addons && item.addons.length > 0) {
      const addonsText = item.addons
        .map((a) => `${a.name} (+${formatBRL(a.price)})`)
        .join(', ');
      lines.push(`   Adicionais: ${addonsText}`);
    }
    if (item.notes && item.notes.trim()) {
      lines.push(`   Obs: ${item.notes.trim()}`);
    }
  });

  lines.push('');
  if (order.fulfillment === 'delivery') {
    lines.push('*ENTREGA (DELIVERY)*');
    lines.push(`Endereço: ${order.street ?? ''}, nº ${order.number ?? ''}`);
    lines.push(`Bairro: ${order.neighborhood ?? ''}`);
    if (order.complement?.trim()) lines.push(`Complemento: ${order.complement.trim()}`);
    if (order.reference?.trim()) lines.push(`Referência: ${order.reference.trim()}`);
  } else {
    lines.push('*RETIRADA NO BALCÃO*');
    lines.push(`Local: ${settings.address}, ${settings.city}`);
  }

  lines.push('');
  lines.push(`*Forma de pagamento:* ${PAYMENT_LABELS[order.paymentMethod]}`);
  if (order.paymentMethod === 'dinheiro') {
    if (order.needsChange && order.changeFor) {
      lines.push(`Troco para: ${formatBRL(order.changeFor)}`);
    } else {
      lines.push('Não precisa de troco');
    }
  }
  if (order.paymentMethod === 'pix' && settings.pixKey) {
    lines.push(`Chave Pix: ${settings.pixKey} (enviarei o comprovante)`);
  }

  if (order.notes?.trim()) {
    lines.push('');
    lines.push(`*Observações gerais:* ${order.notes.trim()}`);
  }

  lines.push('');
  lines.push(`Subtotal: ${formatBRL(order.subtotal)}`);
  if (order.fulfillment === 'delivery') {
    lines.push(
      `Taxa de entrega: ${
        order.deliveryFeePending ? 'A confirmar pelo bairro' : formatBRL(order.deliveryFee)
      }`,
    );
  } else {
    lines.push('Taxa de entrega: Retirada (R$ 0,00)');
  }
  lines.push(
    `*TOTAL: ${formatBRL(order.total)}${order.deliveryFeePending ? ' + taxa' : ''}*`,
  );

  const text = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${phone}?text=${text}`;
}

export function buildGeneralWhatsAppUrl(settings: StoreSettings, message: string): string {
  const phone = settings.whatsapp.replace(/\D/g, '') || '5544988289060';
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function sanitizeId(raw: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `item-${Date.now()}`;
}
