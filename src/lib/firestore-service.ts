import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from './firebase.ts';
import { DEFAULT_STORE_SETTINGS, INITIAL_PRODUCTS } from '../data/catalog.ts';
import { sanitizeId } from './format.ts';
import {
  LIMITS,
  type Addon,
  type CustomerReview,
  type Neighborhood,
  type Order,
  type OrderStatus,
  type Product,
  type StoreSettings,
} from '../types/index.ts';

const SETTINGS_DOC = 'store';

export async function checkIsAdminUser(uid: string, email?: string | null, emailVerified?: boolean | null): Promise<boolean> {
  if (email && emailVerified && email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch (err) {
    // Non-admin users may be denied reading /admins/{uid}
    console.warn('Admin doc check returned non-admin for:', path, err instanceof Error ? err.message : '');
    return false;
  }
}

// ---------- STORE SETTINGS ----------

export function subscribeStoreSettings(
  onData: (settings: StoreSettings, existsInDb: boolean) => void,
): Unsubscribe {
  const path = `settings/${SETTINGS_DOC}`;
  return onSnapshot(
    doc(db, 'settings', SETTINGS_DOC),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<StoreSettings>;
        onData(
          {
            ...DEFAULT_STORE_SETTINGS,
            ...data,
            hours: { ...DEFAULT_STORE_SETTINGS.hours, ...(data.hours ?? {}) },
          },
          true,
        );
      } else {
        onData(DEFAULT_STORE_SETTINGS, false);
      }
    },
    (error) => {
      console.error('Error listening settings:', path, error);
      onData(DEFAULT_STORE_SETTINGS, false);
    },
  );
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  const path = `settings/${SETTINGS_DOC}`;
  try {
    const payload = {
      name: settings.name.trim().slice(0, 100),
      tagline: settings.tagline.trim().slice(0, 200),
      address: settings.address.trim().slice(0, 200),
      city: settings.city.trim().slice(0, 100),
      whatsapp: settings.whatsapp.replace(/\D/g, '').slice(0, 20) || '5544988289060',
      phoneDisplay: settings.phoneDisplay.trim().slice(0, 30),
      instagram: settings.instagram.trim().slice(0, 100),
      instagramUrl: settings.instagramUrl.trim().slice(0, 250),
      pixKey: settings.pixKey.trim().slice(0, 120),
      pixKeyType: settings.pixKeyType,
      pixHolder: settings.pixHolder.trim().slice(0, 120),
      acceptPix: Boolean(settings.acceptPix),
      acceptCash: Boolean(settings.acceptCash),
      acceptCredit: Boolean(settings.acceptCredit),
      acceptDebit: Boolean(settings.acceptDebit),
      promoActive: Boolean(settings.promoActive),
      promoText: settings.promoText.trim().slice(0, 160),
      hours: settings.hours,
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'settings', SETTINGS_DOC), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- PRODUCTS ----------

export function subscribeProducts(
  onData: (products: Product[], hasDbRecords: boolean) => void,
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(120));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(INITIAL_PRODUCTS, false);
        return;
      }
      const rows: Product[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
      onData(rows, true);
    },
    (error) => {
      console.error('Error listening products:', path, error);
      onData(INITIAL_PRODUCTS, false);
    },
  );
}

export async function seedInitialCatalog(): Promise<number> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    // Write default settings first if not present
    batch.set(doc(db, 'settings', SETTINGS_DOC), {
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    for (const p of INITIAL_PRODUCTS) {
      const ref = doc(db, 'products', p.id);
      batch.set(ref, {
        name: p.name,
        category: p.category,
        description: p.description,
        price: p.price,
        promoPrice: p.promoPrice ?? null,
        promoActive: Boolean(p.promoActive),
        awaitingPrice: Boolean(p.awaitingPrice),
        available: Boolean(p.available),
        featured: Boolean(p.featured),
        imageUrl: p.imageUrl ?? '',
        beverageTone: p.beverageTone ?? '',
        sortOrder: p.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'meta', 'seed_status'), {
      seeded: true,
      productCount: INITIAL_PRODUCTS.length,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return INITIAL_PRODUCTS.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertProduct(
  product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
  existsInDb = true,
): Promise<string> {
  const id = existingId || `${sanitizeId(product.name)}-${Date.now().toString(36).slice(-4)}`;
  const path = `products/${id}`;
  try {
    const cleanPrice = product.awaitingPrice ? 0 : Math.max(0, Number(product.price) || 0);
    const cleanPromo =
      product.promoActive && product.promoPrice && Number(product.promoPrice) > 0
        ? Math.max(0, Number(product.promoPrice))
        : null;

    const payload = {
      name: product.name.trim().slice(0, LIMITS.NAME_MAX),
      category: product.category,
      description: product.description.trim().slice(0, LIMITS.DESCRIPTION_MAX),
      price: cleanPrice,
      promoPrice: cleanPromo,
      promoActive: Boolean(product.promoActive && cleanPromo !== null),
      awaitingPrice: Boolean(product.awaitingPrice),
      available: Boolean(product.available),
      featured: Boolean(product.featured),
      imageUrl: (product.imageUrl ?? '').trim().slice(0, 500),
      beverageTone: (product.beverageTone ?? '').trim().slice(0, 40),
      sortOrder: Number.isFinite(Number(product.sortOrder)) ? Number(product.sortOrder) : 50,
      updatedAt: serverTimestamp(),
    };

    if (existingId && existsInDb) {
      await updateDoc(doc(db, 'products', existingId), payload);
    } else {
      await setDoc(doc(db, 'products', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      existingId && existsInDb ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- ADDONS ----------

export function subscribeAddons(onData: (addons: Addon[]) => void): Unsubscribe {
  const path = 'addons';
  const q = query(collection(db, path), orderBy('name', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const rows: Addon[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Addon, 'id'>),
      }));
      onData(rows);
    },
    (error) => {
      console.error('Error listening addons:', path, error);
      onData([]);
    },
  );
}

export async function upsertAddon(
  addon: Omit<Addon, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const id = existingId || `${sanitizeId(addon.name)}-${Date.now().toString(36).slice(-4)}`;
  const path = `addons/${id}`;
  try {
    const payload = {
      name: addon.name.trim().slice(0, LIMITS.ADDON_NAME_MAX),
      price: Math.max(0, Number(addon.price) || 0),
      available: Boolean(addon.available),
      categories: addon.categories.slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(db, 'addons', existingId), payload);
    } else {
      await setDoc(doc(db, 'addons', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function deleteAddon(id: string): Promise<void> {
  const path = `addons/${id}`;
  try {
    await deleteDoc(doc(db, 'addons', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- NEIGHBORHOODS ----------

export function subscribeNeighborhoods(
  onData: (rows: Neighborhood[]) => void,
): Unsubscribe {
  const path = 'neighborhoods';
  const q = query(collection(db, path), orderBy('name', 'asc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const rows: Neighborhood[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Neighborhood, 'id'>),
      }));
      onData(rows);
    },
    (error) => {
      console.error('Error listening neighborhoods:', path, error);
      onData([]);
    },
  );
}

export async function upsertNeighborhood(
  n: Omit<Neighborhood, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<void> {
  const id = existingId || `${sanitizeId(n.name)}-${Date.now().toString(36).slice(-4)}`;
  const path = `neighborhoods/${id}`;
  try {
    const payload = {
      name: n.name.trim().slice(0, LIMITS.NEIGHBORHOOD_MAX),
      fee: Math.max(0, Number(n.fee) || 0),
      active: Boolean(n.active),
      estimatedMinutes:
        n.estimatedMinutes !== null && n.estimatedMinutes !== undefined && Number(n.estimatedMinutes) > 0
          ? Math.round(Number(n.estimatedMinutes))
          : null,
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(db, 'neighborhoods', existingId), payload);
    } else {
      await setDoc(doc(db, 'neighborhoods', id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function deleteNeighborhood(id: string): Promise<void> {
  const path = `neighborhoods/${id}`;
  try {
    await deleteDoc(doc(db, 'neighborhoods', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- ORDERS ----------

export async function createOrder(
  orderData: Omit<Order, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const path = `orders/${orderId}`;
  try {
    const cleanItems = orderData.items.slice(0, LIMITS.MAX_ORDER_ITEMS).map((it) => ({
      productId: it.productId.slice(0, 120),
      name: it.name.slice(0, LIMITS.NAME_MAX),
      category: it.category.slice(0, 40),
      quantity: Math.max(1, Math.min(99, Math.round(it.quantity))),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      lineTotal: Math.max(0, Number(it.lineTotal) || 0),
      notes: (it.notes ?? '').trim().slice(0, LIMITS.NOTES_MAX),
      addons: (it.addons ?? []).slice(0, LIMITS.MAX_ADDONS_PER_ITEM).map((a) => ({
        id: a.id.slice(0, 100),
        name: a.name.slice(0, LIMITS.ADDON_NAME_MAX),
        price: Math.max(0, Number(a.price) || 0),
      })),
    }));

    const payload = {
      orderNumber: orderData.orderNumber.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20),
      status: 'recebido' as OrderStatus,
      fulfillment: orderData.fulfillment,
      customerName: orderData.customerName.trim().slice(0, LIMITS.NAME_MAX),
      customerPhone: orderData.customerPhone.trim().slice(0, LIMITS.PHONE_MAX),
      neighborhood: (orderData.neighborhood ?? '').trim().slice(0, LIMITS.NEIGHBORHOOD_MAX),
      street: (orderData.street ?? '').trim().slice(0, LIMITS.STREET_MAX),
      number: (orderData.number ?? '').trim().slice(0, LIMITS.NUMBER_MAX),
      complement: (orderData.complement ?? '').trim().slice(0, LIMITS.COMPLEMENT_MAX),
      reference: (orderData.reference ?? '').trim().slice(0, LIMITS.REFERENCE_MAX),
      paymentMethod: orderData.paymentMethod,
      needsChange: Boolean(orderData.needsChange),
      changeFor:
        orderData.needsChange && typeof orderData.changeFor === 'number' && orderData.changeFor > 0
          ? orderData.changeFor
          : null,
      items: cleanItems,
      subtotal: Math.max(0, Number(orderData.subtotal) || 0),
      deliveryFee: Math.max(0, Number(orderData.deliveryFee) || 0),
      deliveryFeePending: Boolean(orderData.deliveryFeePending),
      total: Math.max(0, Number(orderData.total) || 0),
      notes: (orderData.notes ?? '').trim().slice(0, LIMITS.NOTES_MAX),
      dateKey: orderData.dateKey,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'orders', orderId), payload);
    return orderId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeAdminOrders(
  onData: (orders: Order[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const rows: Order[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Order, 'id'>),
      }));
      onData(rows);
    },
    (error) => {
      console.error('Error listening admin orders:', error);
      onError(error);
    },
  );
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------- REVIEWS ----------

export async function fetchApprovedReviews(): Promise<CustomerReview[]> {
  const path = 'reviews';
  try {
    const q = query(
      collection(db, path),
      where('approved', '==', true),
      limit(20),
    );
    const snap = await getDocs(q);
    const rows: CustomerReview[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomerReview, 'id'>),
    }));
    rows.sort((a, b) => {
      const ta =
        a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
          ? (a.createdAt as { toMillis: () => number }).toMillis()
          : 0;
      const tb =
        b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
          ? (b.createdAt as { toMillis: () => number }).toMillis()
          : 0;
      return tb - ta;
    });
    return rows.slice(0, 12);
  } catch (error) {
    console.warn('Could not load approved reviews:', error);
    return [];
  }
}

export async function submitCustomerReview(input: {
  authorName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const path = `reviews/${id}`;
  try {
    await setDoc(doc(db, 'reviews', id), {
      authorName: input.authorName.trim().slice(0, LIMITS.REVIEW_AUTHOR_MAX),
      rating: Math.max(1, Math.min(5, Math.round(input.rating))),
      comment: input.comment.trim().slice(0, LIMITS.REVIEW_COMMENT_MAX),
      approved: false, // Aguarda aprovação do proprietário
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeAllReviews(
  onData: (rows: CustomerReview[]) => void,
): Unsubscribe {
  const path = 'reviews';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CustomerReview, 'id'>),
        })),
      );
    },
    (error) => {
      console.error('Error listening reviews:', error);
    },
  );
}

export async function toggleReviewApproval(
  id: string,
  approved: boolean,
): Promise<void> {
  const path = `reviews/${id}`;
  try {
    await updateDoc(doc(db, 'reviews', id), {
      approved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReview(id: string): Promise<void> {
  const path = `reviews/${id}`;
  try {
    await deleteDoc(doc(db, 'reviews', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
