import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface TrayProduct {
  id: string;
  title: string;
  profile_slug: string;
  trade_name: string;
  city?: string | null;
  country?: string | null;
  whatsapp?: string | null;
  price_amount?: number | null;
  currency: string;
  unit: string;
  moq: number;
  trade_mode: "b2c" | "b2b" | "both";
  image_url?: string | null;
  delivery_time?: string | null;
  warranty_note?: string | null;
  category?: string | null;
}

export interface CartProduct extends TrayProduct {
  qty: number;
}

interface TradeTrayState {
  compareItems: TrayProduct[];
  cartItems: CartProduct[];
  drawerTab: "closed" | "compare" | "cart";
  setDrawerTab: (tab: "closed" | "compare" | "cart") => void;
  toggleCompare: (item: TrayProduct) => void;
  removeCompare: (id: string) => void;
  clearCompare: () => void;
  isCompared: (id: string) => boolean;
  addToCart: (item: TrayProduct) => void;
  updateCartQty: (id: string, qty: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
}

const COMPARE_KEY = "chanikya.tray.compare.v1";
const CART_KEY = "chanikya.tray.cart.v1";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const TradeTrayContext = createContext<TradeTrayState | null>(null);

export function TradeTrayProvider({ children }: { children: React.ReactNode }) {
  const [compareItems, setCompareItems] = useState<TrayProduct[]>(() => readStorage(COMPARE_KEY, []));
  const [cartItems, setCartItems] = useState<CartProduct[]>(() => readStorage(CART_KEY, []));
  const [drawerTab, setDrawerTab] = useState<"closed" | "compare" | "cart">("closed");

  useEffect(() => {
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(compareItems));
    } catch {
      // ignore
    }
  }, [compareItems]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore
    }
  }, [cartItems]);

  const isCompared = useCallback(
    (id: string) => compareItems.some((c) => c.id === id),
    [compareItems],
  );

  const toggleCompare = useCallback((item: TrayProduct) => {
    setCompareItems((prev) => {
      if (prev.some((c) => c.id === item.id)) return prev.filter((c) => c.id !== item.id);
      return [...prev.slice(-3), item];
    });
  }, []);

  const removeCompare = useCallback((id: string) => {
    setCompareItems((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearCompare = useCallback(() => setCompareItems([]), []);

  const addToCart = useCallback((item: TrayProduct) => {
    setCartItems((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        return prev.map((c) => (c.id === item.id ? { ...c, qty: c.qty + Math.max(1, item.moq) } : c));
      }
      return [...prev, { ...item, qty: Math.max(1, item.moq) }];
    });
  }, []);

  const updateCartQty = useCallback((id: string, qty: number) => {
    setCartItems((prev) =>
      prev.map((c) => (c.id === id ? { ...c, qty: Math.max(1, qty) } : c)),
    );
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCartItems((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const clearCart = useCallback(() => setCartItems([]), []);

  return (
    <TradeTrayContext.Provider
      value={{
        compareItems,
        cartItems,
        drawerTab,
        setDrawerTab,
        toggleCompare,
        removeCompare,
        clearCompare,
        isCompared,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </TradeTrayContext.Provider>
  );
}

export function useTradeTray() {
  const ctx = useContext(TradeTrayContext);
  if (!ctx) throw new Error("useTradeTray must be used inside TradeTrayProvider");
  return ctx;
}
