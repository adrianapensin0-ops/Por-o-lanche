import { useEffect, useState, type FC, type FormEvent } from 'react';
import { Check, Plus, Star, Trash2 } from 'lucide-react';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  DAY_ORDER,
  LIMITS,
  type Addon,
  type CustomerReview,
  type Neighborhood,
  type PixKeyType,
  type ProductCategory,
  type StoreSettings,
} from '../../types/index.ts';
import { formatBRL } from '../../lib/format.ts';
import {
  deleteAddon,
  deleteNeighborhood,
  deleteReview,
  saveStoreSettings,
  toggleReviewApproval,
  upsertAddon,
  upsertNeighborhood,
} from '../../lib/firestore-service.ts';

// ---------- ADDONS TAB ----------

export const AdminAddonsTab: FC<{
  addons: Addon[];
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ addons, onNotify }) => {
  const [name, setName] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [selectedCats, setSelectedCats] = useState<ProductCategory[]>([
    'smash',
    'grelhados',
  ]);
  const [saving, setSaving] = useState(false);

  const toggleCat = (cat: ProductCategory) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const price = Number(priceStr.replace(/\./g, '').replace(',', '.'));
    if (!name.trim() || !Number.isFinite(price) || price < 0) {
      onNotify('Informe nome e valor válidos para o adicional.', true);
      return;
    }
    setSaving(true);
    try {
      await upsertAddon({
        name: name.trim(),
        price,
        available: true,
        categories: selectedCats,
      });
      setName('');
      setPriceStr('');
      onNotify('Adicional autorizado cadastrado.');
    } catch {
      onNotify('Erro ao cadastrar adicional.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="p-6 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 space-y-4"
      >
        <div>
          <h3 className="font-display text-lg font-semibold text-[#F5F0E6]">
            Cadastrar adicional autorizado
          </h3>
          <p className="text-xs text-[#8E8272] mt-1">
            Nenhum adicional é exibido aos clientes até que você cadastre e autorize aqui.
          </p>
        </div>

        <div className="grid sm:grid-cols-[1fr_140px_auto] gap-3 items-end">
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Nome *</label>
            <input
              type="text"
              maxLength={LIMITS.ADDON_NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Bacon extra"
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-sm text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Valor (R$) *</label>
            <input
              type="text"
              inputMode="decimal"
              value={priceStr}
              onChange={(e) => setPriceStr(e.target.value)}
              placeholder="0,00"
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-sm text-[#F5F0E6] font-mono tabular-nums focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Adicionar
          </button>
        </div>

        <div>
          <p className="text-xs text-[#C8BCA8] mb-2">Categorias onde aparece:</p>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_ORDER.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => toggleCat(cat)}
                className={`px-2.5 py-1 rounded text-xs border cursor-pointer ${
                  selectedCats.includes(cat)
                    ? 'bg-[#C2410C]/20 border-[#C2410C] text-[#F5F0E6]'
                    : 'bg-[#0C0B0A] border-[#F5F0E6]/10 text-[#8E8272]'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>
        </div>
      </form>

      {addons.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 text-center text-sm text-[#8E8272]">
          Nenhum adicional cadastrado ainda.
        </div>
      ) : (
        <div className="divide-y divide-[#F5F0E6]/8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10">
          {addons.map((a) => (
            <div key={a.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F5F0E6]">{a.name}</p>
                <p className="text-xs text-[#8E8272] mt-0.5">
                  {a.categories.length > 0
                    ? a.categories.map((c) => CATEGORY_LABELS[c]).join(' · ')
                    : 'Todas as categorias'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums text-sm text-[#F5F0E6]">
                  + {formatBRL(a.price)}
                </span>
                <button
                  type="button"
                  onClick={() => upsertAddon({ ...a, available: !a.available }, a.id)}
                  className={`px-2.5 py-1 rounded text-xs border cursor-pointer ${
                    a.available
                      ? 'border-[#1F7A4C]/50 text-[#6EE7B7] bg-[#1F7A4C]/15'
                      : 'border-[#F5F0E6]/15 text-[#8E8272]'
                  }`}
                >
                  {a.available ? 'Ativo' : 'Pausado'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteAddon(a.id).then(() => onNotify('Adicional excluído.'))}
                  aria-label={`Excluir ${a.name}`}
                  className="p-1.5 text-[#8E8272] hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ---------- NEIGHBORHOODS TAB ----------

export const AdminNeighborhoodsTab: FC<{
  neighborhoods: Neighborhood[];
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ neighborhoods, onNotify }) => {
  const [name, setName] = useState('');
  const [feeStr, setFeeStr] = useState('');
  const [minutesStr, setMinutesStr] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const fee = Number(feeStr.replace(/\./g, '').replace(',', '.'));
    if (!name.trim() || !Number.isFinite(fee) || fee < 0) {
      onNotify('Informe o nome do bairro e uma taxa válida.', true);
      return;
    }
    setSaving(true);
    try {
      await upsertNeighborhood({
        name: name.trim(),
        fee,
        active: true,
        estimatedMinutes: minutesStr ? Number(minutesStr) : null,
      });
      setName('');
      setFeeStr('');
      setMinutesStr('');
      onNotify('Bairro e taxa de entrega cadastrados.');
    } catch {
      onNotify('Erro ao salvar bairro.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="p-6 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 space-y-4"
      >
        <div>
          <h3 className="font-display text-lg font-semibold text-[#F5F0E6]">
            Bairros atendidos e taxas de entrega
          </h3>
          <p className="text-xs text-[#8E8272] mt-1">
            Nenhuma taxa fictícia é utilizada. Cadastre aqui os bairros de Umuarama e seus respectivos valores.
          </p>
        </div>

        <div className="grid sm:grid-cols-[1fr_130px_130px_auto] gap-3 items-end">
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Bairro *</label>
            <input
              type="text"
              maxLength={LIMITS.NEIGHBORHOOD_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Zona III"
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-sm text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Taxa (R$) *</label>
            <input
              type="text"
              inputMode="decimal"
              value={feeStr}
              onChange={(e) => setFeeStr(e.target.value)}
              placeholder="0,00"
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-sm text-[#F5F0E6] font-mono tabular-nums focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Prazo (min)</label>
            <input
              type="number"
              value={minutesStr}
              onChange={(e) => setMinutesStr(e.target.value)}
              placeholder="40"
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-sm text-[#F5F0E6] font-mono tabular-nums focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Salvar
          </button>
        </div>
      </form>

      {neighborhoods.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 text-center text-sm text-[#8E8272]">
          Nenhum bairro cadastrado ainda. Enquanto estiver vazio, o checkout informa "Taxa a confirmar pelo WhatsApp".
        </div>
      ) : (
        <div className="divide-y divide-[#F5F0E6]/8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10">
          {neighborhoods.map((n) => (
            <div key={n.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#F5F0E6]">{n.name}</p>
                {n.estimatedMinutes && (
                  <p className="text-xs text-[#8E8272] mt-0.5 font-mono tabular-nums">
                    Estimativa: ~{n.estimatedMinutes} min
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums text-sm text-[#F5F0E6]">
                  {formatBRL(n.fee)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    upsertNeighborhood({ ...n, active: !n.active }, n.id)
                  }
                  className={`px-2.5 py-1 rounded text-xs border cursor-pointer ${
                    n.active
                      ? 'border-[#1F7A4C]/50 text-[#6EE7B7] bg-[#1F7A4C]/15'
                      : 'border-[#F5F0E6]/15 text-[#8E8272]'
                  }`}
                >
                  {n.active ? 'Ativo' : 'Pausado'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    deleteNeighborhood(n.id).then(() => onNotify('Bairro removido.'))
                  }
                  aria-label={`Remover ${n.name}`}
                  className="p-1.5 text-[#8E8272] hover:text-[#F87171] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ---------- STORE SETTINGS & REVIEWS TAB ----------

export const AdminSettingsTab: FC<{
  settings: StoreSettings;
  reviews: CustomerReview[];
  onNotify: (msg: string, isError?: boolean) => void;
}> = ({ settings, reviews, onNotify }) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveStoreSettings(form);
      onNotify('Configurações da hamburgueria salvas!');
    } catch {
      onNotify('Erro ao salvar configurações.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <form
        onSubmit={handleSave}
        className="p-6 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 space-y-6"
      >
        <h3 className="font-display text-lg font-semibold text-[#F5F0E6]">
          Dados da loja, Pix e horários
        </h3>

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Endereço</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">WhatsApp (com DDI 55)</label>
            <input
              type="text"
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] font-mono tabular-nums focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Instagram (@)</label>
            <input
              type="text"
              value={form.instagram}
              onChange={(e) => setForm({ ...form, instagram: e.target.value })}
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8BCA8] mb-1">Link do Instagram</label>
            <input
              type="url"
              value={form.instagramUrl}
              onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
              className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
            />
          </div>
        </div>

        {/* Promo Banner */}
        <div className="pt-5 border-t border-[#F5F0E6]/10 space-y-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-[#F5F0E6] cursor-pointer">
            <input
              type="checkbox"
              checked={form.promoActive}
              onChange={(e) => setForm({ ...form, promoActive: e.target.checked })}
              className="accent-[#C2410C]"
            />
            Exibir faixa de promoção no topo do site
          </label>
          <input
            type="text"
            value={form.promoText}
            maxLength={160}
            onChange={(e) => setForm({ ...form, promoText: e.target.value })}
            placeholder="Ex: Terça do Smash: peça seu combo pelo site!"
            className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-sm text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
          />
        </div>

        {/* Pix & Payments */}
        <div className="pt-5 border-t border-[#F5F0E6]/10 space-y-4">
          <h4 className="text-sm font-semibold text-[#F5F0E6]">
            Pagamentos e chave Pix
          </h4>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#C8BCA8]">
            {[
              { key: 'acceptPix' as const, label: 'Pix' },
              { key: 'acceptCash' as const, label: 'Dinheiro' },
              { key: 'acceptCredit' as const, label: 'Cartão de crédito' },
              { key: 'acceptDebit' as const, label: 'Cartão de débito' },
            ].map((p) => (
              <label key={p.key} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form[p.key]}
                  onChange={(e) => setForm({ ...form, [p.key]: e.target.checked })}
                  className="accent-[#C2410C]"
                />
                {p.label}
              </label>
            ))}
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <div>
              <label className="block text-xs text-[#C8BCA8] mb-1">Tipo da chave Pix</label>
              <select
                value={form.pixKeyType}
                onChange={(e) =>
                  setForm({ ...form, pixKeyType: e.target.value as PixKeyType })
                }
                className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
              >
                <option value="">Não informado</option>
                <option value="cnpj">CNPJ</option>
                <option value="cpf">CPF</option>
                <option value="telefone">Telefone</option>
                <option value="email">E-mail</option>
                <option value="aleatoria">Aleatória</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8BCA8] mb-1">Chave Pix</label>
              <input
                type="text"
                value={form.pixKey}
                onChange={(e) => setForm({ ...form, pixKey: e.target.value })}
                placeholder="Cole sua chave Pix"
                className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] font-mono focus:border-[#D9531E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8BCA8] mb-1">Titular do Pix</label>
              <input
                type="text"
                value={form.pixHolder}
                onChange={(e) => setForm({ ...form, pixHolder: e.target.value })}
                className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Opening Hours */}
        <div className="pt-5 border-t border-[#F5F0E6]/10 space-y-3">
          <h4 className="text-sm font-semibold text-[#F5F0E6]">
            Horário de funcionamento
          </h4>
          <div className="space-y-2">
            {DAY_ORDER.map((dayKey) => {
              const d = form.hours[dayKey];
              return (
                <div
                  key={dayKey}
                  className="grid grid-cols-[120px_auto_1fr] sm:grid-cols-[160px_110px_1fr] items-center gap-3 text-xs"
                >
                  <span className="text-[#F5F0E6] font-medium">{d.label}</span>
                  <label className="inline-flex items-center gap-1.5 text-[#C8BCA8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={d.closed}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          hours: {
                            ...form.hours,
                            [dayKey]: { ...d, closed: e.target.checked },
                          },
                        })
                      }
                      className="accent-[#881D1D]"
                    />
                    Fechado
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      disabled={d.closed}
                      value={d.open}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          hours: {
                            ...form.hours,
                            [dayKey]: { ...d, open: e.target.value },
                          },
                        })
                      }
                      className="rounded bg-[#0C0B0A] border border-[#F5F0E6]/15 px-2 py-1 text-[#F5F0E6] font-mono disabled:opacity-35"
                    />
                    <span className="text-[#8E8272]">às</span>
                    <input
                      type="time"
                      disabled={d.closed}
                      value={d.close}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          hours: {
                            ...form.hours,
                            [dayKey]: { ...d, close: e.target.value },
                          },
                        })
                      }
                      className="rounded bg-[#0C0B0A] border border-[#F5F0E6]/15 px-2 py-1 text-[#F5F0E6] font-mono disabled:opacity-35"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] disabled:opacity-60 text-[#F5F0E6] text-sm font-semibold cursor-pointer"
        >
          {saving ? 'Salvando...' : 'Salvar configurações'}
        </button>
      </form>

      {/* Reviews Moderation */}
      <div className="p-6 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#F5F0E6]">
          Moderação de avaliações ({reviews.length})
        </h3>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#8E8272]">
            Nenhuma avaliação enviada pelos clientes ainda.
          </p>
        ) : (
          <div className="divide-y divide-[#F5F0E6]/8">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#F5F0E6]">
                      {rev.authorName}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-xs text-[#D9531E] font-mono">
                      <Star className="w-3 h-3 fill-[#D9531E]" />
                      {rev.rating}
                    </span>
                    <span className="text-xs text-[#8E8272]">
                      · {rev.approved ? 'Publicada' : 'Pendente'}
                    </span>
                  </div>
                  <p className="text-xs text-[#C8BCA8] mt-1">{rev.comment}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      toggleReviewApproval(rev.id, !rev.approved).then(() =>
                        onNotify(rev.approved ? 'Avaliação ocultada.' : 'Avaliação publicada!'),
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#1A1714] hover:bg-[#221E1A] text-xs text-[#F5F0E6] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-[#D9531E]" />
                    {rev.approved ? 'Ocultar' : 'Aprovar'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      deleteReview(rev.id).then(() => onNotify('Avaliação excluída.'))
                    }
                    className="p-1.5 text-[#8E8272] hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
