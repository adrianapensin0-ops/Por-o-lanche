import { useState, type FC, type FormEvent } from 'react';
import {
  AlertCircle,
  Database,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  LIMITS,
  type Product,
  type ProductCategory,
} from '../../types/index.ts';
import { IMAGES } from '../../data/catalog.ts';
import { formatBRL, getEffectivePrice } from '../../lib/format.ts';
import {
  deleteProduct,
  seedInitialCatalog,
  upsertProduct,
} from '../../lib/firestore-service.ts';
import { ProductMedia } from '../BrandMark.tsx';

interface AdminProductsTabProps {
  products: Product[];
  hasDbProducts: boolean;
  onNotify: (msg: string, isError?: boolean) => void;
}

const IMAGE_PRESETS = [
  { label: 'Hero Defumado', url: IMAGES.hero },
  { label: 'Smash Burger', url: IMAGES.smash },
  { label: 'Hambúrguer Grelhado', url: IMAGES.grelhado },
  { label: 'Crispy Chicken', url: IMAGES.crispy },
  { label: 'Combo Completo', url: IMAGES.combo },
  { label: 'Entradas / Petiscos', url: IMAGES.entradas },
];

export const AdminProductsTab: FC<AdminProductsTabProps> = ({
  products,
  hasDbProducts,
  onNotify,
}) => {
  const [catFilter, setCatFilter] = useState<ProductCategory | 'todos'>('todos');
  const [editing, setEditing] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('smash');
  const [description, setDescription] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [promoPriceStr, setPromoPriceStr] = useState('');
  const [promoActive, setPromoActive] = useState(false);
  const [awaitingPrice, setAwaitingPrice] = useState(false);
  const [available, setAvailable] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('50');

  const openNew = () => {
    setEditing(null);
    setName('');
    setCategory('smash');
    setDescription('');
    setPriceStr('');
    setPromoPriceStr('');
    setPromoActive(false);
    setAwaitingPrice(false);
    setAvailable(true);
    setFeatured(false);
    setImageUrl(IMAGES.smash);
    setSortOrder(String(products.length + 10));
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setDescription(p.description);
    setPriceStr(p.awaitingPrice ? '' : String(p.price).replace('.', ','));
    setPromoPriceStr(
      p.promoPrice ? String(p.promoPrice).replace('.', ',') : '',
    );
    setPromoActive(Boolean(p.promoActive));
    setAwaitingPrice(Boolean(p.awaitingPrice));
    setAvailable(Boolean(p.available));
    setFeatured(Boolean(p.featured));
    setImageUrl(p.imageUrl ?? '');
    setSortOrder(String(p.sortOrder ?? 50));
    setModalOpen(true);
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const count = await seedInitialCatalog();
      onNotify(`Cardápio inicial com ${count} produtos salvo no banco de dados!`);
    } catch {
      onNotify('Erro ao salvar cardápio inicial no banco.', true);
    } finally {
      setSeeding(false);
    }
  };

  const parseDecimal = (val: string): number => {
    const parsed = Number(val.replace(/\./g, '').replace(',', '.'));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('Informe o nome do produto.', true);
      return;
    }
    const priceNum = awaitingPrice ? 0 : parseDecimal(priceStr);
    if (!awaitingPrice && priceNum <= 0) {
      onNotify('Informe um preço válido maior que zero ou marque "Aguardando valor".', true);
      return;
    }
    const promoNum = promoActive ? parseDecimal(promoPriceStr) : null;

    setSaving(true);
    try {
      await upsertProduct(
        {
          name: name.trim(),
          category,
          description: description.trim(),
          price: priceNum,
          promoPrice: promoNum && promoNum > 0 ? promoNum : null,
          promoActive: Boolean(promoActive && promoNum && promoNum > 0),
          awaitingPrice,
          available,
          featured,
          imageUrl: imageUrl.trim(),
          beverageTone: editing?.beverageTone ?? '',
          sortOrder: Number(sortOrder) || 50,
        },
        editing?.id,
        hasDbProducts,
      );
      onNotify(editing ? 'Produto atualizado!' : 'Novo produto cadastrado!');
      setModalOpen(false);
    } catch {
      onNotify('Não foi possível salvar o produto.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async (p: Product) => {
    if (!hasDbProducts) {
      onNotify('Primeiro salve o cardápio inicial no banco acima.', true);
      return;
    }
    try {
      await upsertProduct(
        {
          ...p,
          available: !p.available,
        },
        p.id,
      );
      onNotify(
        p.available ? `"${p.name}" pausado no cardápio.` : `"${p.name}" reativado.`,
      );
    } catch {
      onNotify('Erro ao alterar disponibilidade.', true);
    }
  };

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleDelete = async (p: Product) => {
    if (!hasDbProducts) return;
    if (confirmDeleteId !== p.id) {
      setConfirmDeleteId(p.id);
      window.setTimeout(() => {
        setConfirmDeleteId((curr) => (curr === p.id ? null : curr));
      }, 3500);
      return;
    }
    try {
      await deleteProduct(p.id);
      setConfirmDeleteId(null);
      onNotify(`"${p.name}" excluído do cardápio.`);
    } catch {
      onNotify('Erro ao excluir produto.', true);
    }
  };

  const filtered =
    catFilter === 'todos'
      ? products
      : products.filter((p) => p.category === catFilter);

  const awaitingItems = products.filter((p) => p.awaitingPrice);

  return (
    <div className="space-y-6">
      {!hasDbProducts && (
        <div className="p-5 rounded-2xl bg-[#C2410C]/15 border border-[#C2410C]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#D9531E] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F0E6]">
                Cardápio ainda não sincronizado no banco de dados
              </h3>
              <p className="text-xs text-[#C8BCA8] mt-1 leading-relaxed">
                O site está exibindo o catálogo oficial inicial de {products.length} produtos. Clique ao lado para gravar todos os itens no banco e liberar edição, preços e promoções em tempo real.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-5 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] disabled:opacity-60 text-[#F5F0E6] text-xs font-semibold shrink-0 cursor-pointer"
          >
            {seeding ? 'Salvando...' : 'Salvar cardápio inicial'}
          </button>
        </div>
      )}

      {awaitingItems.length > 0 && (
        <div className="p-4 rounded-xl bg-[#1A1714] border border-[#D9531E]/40 flex items-center gap-3 text-xs text-[#F5F0E6]">
          <AlertCircle className="w-4 h-4 text-[#D9531E] shrink-0" />
          <span>
            <strong>Atenção:</strong>{' '}
            {awaitingItems.map((i) => i.name).join(', ')} está aguardando confirmação de preço (não exibe R$ 0,01). Edite o item para publicar o valor correto.
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setCatFilter('todos')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
              catFilter === 'todos'
                ? 'bg-[#C2410C] text-[#F5F0E6]'
                : 'bg-[#141210] text-[#C8BCA8] hover:text-[#F5F0E6]'
            }`}
          >
            Todos ({products.length})
          </button>
          {CATEGORY_ORDER.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                catFilter === cat
                  ? 'bg-[#C2410C] text-[#F5F0E6]'
                  : 'bg-[#141210] text-[#C8BCA8] hover:text-[#F5F0E6]'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-xs font-semibold shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo produto
        </button>
      </div>

      {/* Product Grid/List */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((p) => (
          <div
            key={p.id}
            className={`rounded-xl bg-[#141210] border border-[#F5F0E6]/10 overflow-hidden flex flex-col ${
              !p.available ? 'opacity-65' : ''
            }`}
          >
            <div className="h-32 w-full bg-[#0C0B0A]">
              <ProductMedia
                imageUrl={p.imageUrl}
                alt={p.name}
                category={p.category}
                beverageTone={p.beverageTone}
              />
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <p className="text-[11px] text-[#8E8272]">
                  {CATEGORY_LABELS[p.category]}
                  {p.featured ? ' · Destaque' : ''}
                  {p.promoActive ? ' · Promoção' : ''}
                </p>
                <h4 className="text-sm font-semibold text-[#F5F0E6] mt-0.5">
                  {p.name}
                </h4>
                <p className="text-xs text-[#C8BCA8] line-clamp-2 mt-1">
                  {p.description}
                </p>
              </div>

              <div className="pt-3 border-t border-[#F5F0E6]/8 flex items-center justify-between gap-2">
                {p.awaitingPrice ? (
                  <span className="text-xs font-medium text-[#D9531E]">
                    Aguardando preço
                  </span>
                ) : (
                  <span className="font-mono tabular-nums text-sm font-semibold text-[#F5F0E6]">
                    {formatBRL(getEffectivePrice(p))}
                  </span>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleAvailable(p)}
                    className={`px-2 py-1 rounded text-[11px] font-medium border cursor-pointer ${
                      p.available
                        ? 'border-[#1F7A4C]/50 text-[#6EE7B7] bg-[#1F7A4C]/15'
                        : 'border-[#F5F0E6]/15 text-[#8E8272] bg-[#0C0B0A]'
                    }`}
                  >
                    {p.available ? 'Ativo' : 'Pausado'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    aria-label={`Editar ${p.name}`}
                    className="p-1.5 rounded bg-[#1A1714] hover:bg-[#221E1A] text-[#C8BCA8] hover:text-[#F5F0E6] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {hasDbProducts && (
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      aria-label={confirmDeleteId === p.id ? `Confirmar exclusão de ${p.name}` : `Excluir ${p.name}`}
                      className={`inline-flex items-center gap-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                        confirmDeleteId === p.id
                          ? 'px-2 py-1 bg-[#881D1D] text-[#F5F0E6]'
                          : 'p-1.5 bg-[#1A1714] hover:bg-[#881D1D]/30 text-[#8E8272] hover:text-[#F87171]'
                      }`}
                    >
                      {confirmDeleteId === p.id ? (
                        'Confirmar?'
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[92vh] bg-[#141210] border border-[#F5F0E6]/15 rounded-2xl overflow-hidden flex flex-col"
          >
            <div className="px-6 py-4 bg-[#0C0B0A] border-b border-[#F5F0E6]/10 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#F5F0E6]">
                {editing ? `Editar: ${editing.name}` : 'Cadastrar novo produto'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#8E8272] hover:text-[#F5F0E6] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div>
                <label className="block text-xs text-[#C8BCA8] mb-1">Nome *</label>
                <input
                  type="text"
                  maxLength={LIMITS.NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#C8BCA8] mb-1">Categoria</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
                  >
                    {CATEGORY_ORDER.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#C8BCA8] mb-1">Ordem</label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] font-mono tabular-nums focus:border-[#D9531E] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#C8BCA8] mb-1">
                  Ingredientes / descrição
                </label>
                <textarea
                  rows={3}
                  maxLength={LIMITS.DESCRIPTION_MAX}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#C8BCA8] mb-1">Preço (R$)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={awaitingPrice}
                    value={priceStr}
                    onChange={(e) => setPriceStr(e.target.value)}
                    placeholder="Ex: 34,00"
                    className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] font-mono tabular-nums disabled:opacity-40 focus:border-[#D9531E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8BCA8] mb-1">
                    Preço promocional (R$)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    disabled={!promoActive || awaitingPrice}
                    value={promoPriceStr}
                    onChange={(e) => setPromoPriceStr(e.target.value)}
                    placeholder="Ex: 29,90"
                    className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-[#F5F0E6] font-mono tabular-nums disabled:opacity-40 focus:border-[#D9531E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#C8BCA8]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={available}
                    onChange={(e) => setAvailable(e.target.checked)}
                    className="accent-[#C2410C]"
                  />
                  Disponível para venda
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={(e) => setFeatured(e.target.checked)}
                    className="accent-[#C2410C]"
                  />
                  Destaque na página inicial
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoActive}
                    onChange={(e) => setPromoActive(e.target.checked)}
                    className="accent-[#C2410C]"
                  />
                  Ativar promoção
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={awaitingPrice}
                    onChange={(e) => setAwaitingPrice(e.target.checked)}
                    className="accent-[#C2410C]"
                  />
                  Aguardando confirmação de preço
                </label>
              </div>

              <div>
                <label className="block text-xs text-[#C8BCA8] mb-1">
                  URL da fotografia
                </label>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... ou selecione uma foto abaixo"
                  className="w-full rounded-lg bg-[#0C0B0A] border border-[#F5F0E6]/15 px-3 py-2 text-xs text-[#F5F0E6] focus:border-[#D9531E] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      className="px-2 py-1 rounded bg-[#1A1714] hover:bg-[#221E1A] text-[11px] text-[#C8BCA8] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#0C0B0A] border-t border-[#F5F0E6]/10 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs text-[#C8BCA8] hover:text-[#F5F0E6] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] disabled:opacity-60 text-[#F5F0E6] text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Salvar produto'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
