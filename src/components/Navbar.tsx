import { useState, type FC } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { BrandMark } from './BrandMark.tsx';

interface NavbarProps {
  cartCount: number;
  onOpenCart: () => void;
  onNavigateAdmin: () => void;
  onNavigateHome: () => void;
  isAdminView: boolean;
  promoActive?: boolean;
  promoText?: string;
}

export const Navbar: FC<NavbarProps> = ({
  cartCount,
  onOpenCart,
  onNavigateAdmin,
  onNavigateHome,
  isAdminView,
  promoActive,
  promoText,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrollToSection = (id: string) => {
    setMobileOpen(false);
    if (isAdminView) {
      onNavigateHome();
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="fixed top-0 inset-x-0 z-40">
      {promoActive && promoText && !isAdminView && (
        <div className="bg-[#881D1D] text-[#F5F0E6] text-xs py-1.5 px-4 text-center font-medium truncate">
          {promoText}
        </div>
      )}

      <div className="bg-[#0C0B0A]/90 backdrop-blur-md border-b border-[#F5F0E6]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand mark */}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigateHome();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 text-[#F5F0E6] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandMark className="w-6 h-6 shrink-0" />
            <span className="font-display text-lg font-semibold tracking-tight whitespace-nowrap shrink-0">
              O Porão
            </span>
          </button>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#C8BCA8]"
            aria-label="Navegação principal"
          >
            <button
              type="button"
              onClick={() => scrollToSection('cardapio')}
              className="hover:text-[#F5F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cardápio
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('combos')}
              className="hover:text-[#F5F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Combos
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sobre')}
              className="hover:text-[#F5F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              A Casa
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('avaliacoes')}
              className="hover:text-[#F5F0E6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Avaliações
            </button>
            <button
              type="button"
              onClick={onNavigateAdmin}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAdminView ? 'text-[#D9531E]' : 'hover:text-[#F5F0E6]'
              }`}
            >
              Painel
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Abrir carrinho com ${cartCount} itens`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] text-[#F5F0E6] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Carrinho</span>
              <span className="font-mono tabular-nums text-xs bg-[#0C0B0A]/30 px-1.5 py-0.5 rounded">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              className="md:hidden p-2 rounded-lg text-[#F5F0E6] hover:bg-[#1A1714] transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#12100E] border-b border-[#F5F0E6]/10 px-6 py-4 space-y-1">
          {[
            { id: 'cardapio', label: 'Cardápio' },
            { id: 'combos', label: 'Combos' },
            { id: 'sobre', label: 'A Casa' },
            { id: 'avaliacoes', label: 'Avaliações' },
            { id: 'localizacao', label: 'Localização' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="w-full text-left py-3 text-sm font-medium text-[#F5F0E6] border-b border-[#F5F0E6]/5 cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigateAdmin();
            }}
            className="w-full text-left py-3 text-sm font-medium text-[#D9531E] cursor-pointer"
          >
            Painel administrativo
          </button>
        </div>
      )}
    </header>
  );
};
