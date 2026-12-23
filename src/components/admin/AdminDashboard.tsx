import { useEffect, useState, type FC } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ClipboardList,
  Lock,
  LogOut,
  MapPin,
  PlusSquare,
  Settings,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  Addon,
  CustomerReview,
  Neighborhood,
  Order,
  Product,
  StoreSettings,
} from '../../types/index.ts';
import { logOut, signInWithGoogle } from '../../lib/firebase.ts';
import {
  subscribeAdminOrders,
  subscribeAllReviews,
} from '../../lib/firestore-service.ts';
import { AdminOrdersTab } from './AdminOrdersTab.tsx';
import { AdminProductsTab } from './AdminProductsTab.tsx';
import {
  AdminAddonsTab,
  AdminNeighborhoodsTab,
  AdminSettingsTab,
} from './AdminConfigTabs.tsx';

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  checkingAdmin: boolean;
  products: Product[];
  hasDbProducts: boolean;
  addons: Addon[];
  neighborhoods: Neighborhood[];
  settings: StoreSettings;
  onBackToSite: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

type AdminTab = 'pedidos' | 'cardapio' | 'adicionais' | 'bairros' | 'config';

export const AdminDashboard: FC<AdminDashboardProps> = ({
  user,
  authReady,
  isAdmin,
  checkingAdmin,
  products,
  hasDbProducts,
  addons,
  neighborhoods,
  settings,
  onBackToSite,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('pedidos');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [loginBusy, setLoginBusy] = useState(false);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;
    setOrdersLoading(true);
    const unsubOrders = subscribeAdminOrders(
      (rows) => {
        setOrders(rows);
        setOrdersLoading(false);
      },
      () => {
        setOrdersLoading(false);
        onNotify('Sem permissão para carregar pedidos. Verifique o login administrativo.', true);
      },
    );
    const unsubReviews = subscribeAllReviews(setReviews);
    return () => {
      unsubOrders();
      unsubReviews();
    };
  }, [authReady, user, isAdmin, onNotify]);

  const handleLogin = async () => {
    setLoginBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Admin login error:', err);
      onNotify('Não foi possível concluir o login com Google.', true);
    } finally {
      setLoginBusy(false);
    }
  };

  if (!authReady || checkingAdmin) {
    return (
      <div className="min-h-screen pt-24 pb-16 px-4 flex items-center justify-center">
        <p className="text-sm text-[#C8BCA8]">Verificando acesso...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen pt-28 pb-16 px-4 flex items-center justify-center">
        <div className="max-w-md w-full p-8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 text-center space-y-6">
          <div className="w-12 h-12 rounded-xl bg-[#C2410C]/15 text-[#D9531E] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#F5F0E6]">
              Painel Administrativo
            </h1>
            <p className="text-sm text-[#C8BCA8] mt-2 leading-relaxed">
              Área exclusiva para gestão de pedidos, cardápio, preços, bairros e configurações de O Porão Hamburgueria.
            </p>
          </div>
          <button
            type="button"
            disabled={loginBusy}
            onClick={handleLogin}
            className="w-full py-3 px-5 rounded-lg bg-[#C2410C] hover:bg-[#D9531E] disabled:opacity-60 text-[#F5F0E6] text-sm font-semibold transition-colors cursor-pointer"
          >
            {loginBusy ? 'Conectando...' : 'Entrar com Google'}
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs text-[#8E8272] hover:text-[#F5F0E6] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao site
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen pt-28 pb-16 px-4 flex items-center justify-center">
        <div className="max-w-md w-full p-8 rounded-2xl bg-[#141210] border border-[#F5F0E6]/10 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#881D1D]/25 text-[#F87171] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold text-[#F5F0E6]">
              Acesso não autorizado
            </h1>
            <p className="text-sm text-[#C8BCA8] mt-2 leading-relaxed">
              A conta <span className="text-[#F5F0E6] font-mono text-xs">{user.email}</span> não possui permissão de administrador.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => logOut()}
              className="w-full py-2.5 rounded-lg bg-[#1A1714] hover:bg-[#221E1A] border border-[#F5F0E6]/15 text-[#F5F0E6] text-sm font-medium cursor-pointer"
            >
              Trocar conta Google
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="py-2 text-xs text-[#8E8272] hover:text-[#F5F0E6] cursor-pointer"
            >
              Voltar ao cardápio
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: FC<{ className?: string }> }[] = [
    { id: 'pedidos', label: 'Pedidos', icon: ClipboardList },
    { id: 'cardapio', label: 'Cardápio', icon: UtensilsCrossed },
    { id: 'adicionais', label: 'Adicionais', icon: PlusSquare },
    { id: 'bairros', label: 'Bairros e taxas', icon: MapPin },
    { id: 'config', label: 'Configurações', icon: Settings },
  ];

  return (
    <main className="min-h-screen pt-24 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#F5F0E6]/10">
          <div>
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-xs text-[#C8BCA8] hover:text-[#F5F0E6] mb-2 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar para a loja
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5F0E6]">
              Gestão O Porão
            </h1>
            <p className="text-xs text-[#8E8272] mt-1">{user.email}</p>
          </div>

          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1714] hover:bg-[#221E1A] border border-[#F5F0E6]/10 text-xs text-[#C8BCA8] hover:text-[#F5F0E6] self-start cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-[#F5F0E6]/8">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#D9531E] text-[#F5F0E6]'
                    : 'border-transparent text-[#8E8272] hover:text-[#C8BCA8]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        {activeTab === 'pedidos' && (
          <AdminOrdersTab
            orders={orders}
            loading={ordersLoading}
            onNotify={onNotify}
          />
        )}
        {activeTab === 'cardapio' && (
          <AdminProductsTab
            products={products}
            hasDbProducts={hasDbProducts}
            onNotify={onNotify}
          />
        )}
        {activeTab === 'adicionais' && (
          <AdminAddonsTab addons={addons} onNotify={onNotify} />
        )}
        {activeTab === 'bairros' && (
          <AdminNeighborhoodsTab
            neighborhoods={neighborhoods}
            onNotify={onNotify}
          />
        )}
        {activeTab === 'config' && (
          <AdminSettingsTab
            settings={settings}
            reviews={reviews}
            onNotify={onNotify}
          />
        )}
      </div>
    </main>
  );
};
