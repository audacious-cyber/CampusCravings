import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  defaultInventory,
  isAvailable,
  menu,
  priceOf,
  type Status,
  type CheckoutDetails,
  type Session,
  type DemoState,
  type LineItem,
  type Role,
  type Order,
} from "@/lib/campus-model";
import { apiRequest } from "@/lib/api";

const TOKEN_KEY = "campuscravings-api-token-v1";
type ServingOrder = Pick<Order, "token" | "status" | "fulfilment">;
type ApiSnapshot = {
  state: DemoState;
  servingOrders: ServingOrder[];
  session: Session;
};
type LoginResult = { token: string; session: Session };
type OrderResult = { ok: boolean; token: number };

type CampusContext = {
  state: DemoState;
  servingOrders: ServingOrder[];
  cart: LineItem[];
  loaded: boolean;
  error: string;
  name: string;
  setName: (name: string) => void;
  changeQuantity: (id: string, delta: number) => void;
  addSmartSwap: (replacementId: string, unavailableItemId: string) => boolean;
  remove: (id: string) => void;
  submit: (details: CheckoutDetails) => Promise<number>;
  session: Session | null;
  signIn: (email: string, password: string, portal: Role) => Promise<Session | null>;
  signOut: () => void;
  payUpi: (token: number, success: boolean) => void;
  retryWhatsApp: (token: number) => void;
  advance: (token: number, target?: Status) => void;
  setStock: (id: string, available: boolean) => void;
  updatePrice: (id: string, price: number) => void;
  reset: () => void;
};

const emptyState: DemoState = {
  orders: [],
  nextToken: 128,
  inventory: defaultInventory(),
};
const Context = createContext<CampusContext | null>(null);

export function CampusProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DemoState>(emptyState);
  const [servingOrders, setServingOrders] = useState<ServingOrder[]>([]);
  const [cart, setCart] = useState<LineItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("Rounak");
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const refreshSnapshot = async (authToken: string) => {
    const snapshot = await apiRequest<ApiSnapshot>("/api/state", {}, authToken);
    setState(snapshot.state);
    setServingOrders(snapshot.servingOrders ?? []);
    setSession(snapshot.session);
    setName(snapshot.session.name);
  };

  useEffect(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    if (!savedToken) {
      setLoaded(true);
      return;
    }
    setToken(savedToken);
    refreshSnapshot(savedToken)
      .catch((err: unknown) => {
        localStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setSession(null);
        setError(err instanceof Error ? err.message : "Your session expired. Please sign in again.");
      })
      .finally(() => setLoaded(true));
    // Run once when the app opens. Polling is handled by the next effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const sync = async () => {
      try {
        const snapshot = await apiRequest<ApiSnapshot>("/api/state", {}, token);
        if (!active) return;
        setState(snapshot.state);
        setServingOrders(snapshot.servingOrders ?? []);
        setSession(snapshot.session);
        setName(snapshot.session.name);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not synchronise orders.");
      }
    };
    const interval = window.setInterval(() => void sync(), 1800);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [token]);

  const changeQuantity = (id: string, delta: number) =>
    setCart((current) => {
      const existing = current.find((line) => line.id === id);
      if (!existing) return delta > 0 ? [...current, { id, quantity: delta }] : current;
      return current
        .map((line) => (line.id === id ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0);
    });
    const addSmartSwap = (
  replacementId: string,
  unavailableItemId: string,
):  boolean => {
  const replacement = menu.find((item) => item.id === replacementId);

  if (
    !replacement ||
    !isAvailable(replacementId, state.inventory) ||
    isAvailable(unavailableItemId, state.inventory)
  ) {
    setError("This Smart Swap offer is no longer available. Refresh the menu.");
return false;
  }

  const originalPrice = priceOf(replacementId, state.inventory);
  const discountedPrice = Math.round(originalPrice * 0.8);

  setCart((current) => {
    const existing = current.find((line) => line.id === replacementId);

    if (!existing) {
      return [
        ...current,
        {
          id: replacementId,
          quantity: 1,
          price: discountedPrice,
          originalPrice,
          discountPercent: 20,
          swapForItemId: unavailableItemId,
        },
      ];
    }

    return current.map((line) =>
      line.id === replacementId
        ? {
            ...line,
            quantity: line.quantity + 1,
            price: discountedPrice,
            originalPrice,
            discountPercent: 20,
            swapForItemId: unavailableItemId,
          }
        : line,
    );
  });

  setError("");
return true;
};

  const signIn = async (email: string, password: string, portal: Role): Promise<Session | null> => {
    try {
      const result = await apiRequest<LoginResult>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password, portal }),
      });
      localStorage.setItem(TOKEN_KEY, result.token);
      setToken(result.token);
      setSession(result.session);
      setName(result.session.name);
      setError("");
      await refreshSnapshot(result.token);
      return result.session;
    } catch (err) {
      if (err && typeof err === "object" && "status" in err && (err as { status?: number }).status === 401) {
        return null;
      }
      throw err;
    }
  };

  const signOut = () => {
    const oldToken = token;
    if (oldToken) void apiRequest("/api/auth/logout", { method: "POST", body: "{}" }, oldToken).catch(() => undefined);
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setSession(null);
    setCart([]);
    setServingOrders([]);
    setState(emptyState);
    setName("Rounak");
    setError("");
  };

  const submit = async (details: CheckoutDetails): Promise<number> => {
    if (!token) throw new Error("Please sign in before placing an order.");
    const result = await apiRequest<OrderResult>("/api/orders", {
      method: "POST",
      body: JSON.stringify({ name, items: cart, details }),
    }, token);
    setCart([]);
    await refreshSnapshot(token);
    return result.token;
  };

  const runStaffAction = async (path: string, body: Record<string, unknown>) => {
    if (!token) throw new Error("Please sign in again.");
    await apiRequest(path, { method: "PATCH", body: JSON.stringify(body) }, token);
    await refreshSnapshot(token);
  };

  const payUpi = (orderToken: number, success: boolean) => {
    void runStaffAction(`/api/orders/${orderToken}/payment`, {
      success,
      reference: `STAFF-VERIFIED-${orderToken}`,
    }).catch((err: unknown) => setError(err instanceof Error ? err.message : "Payment update failed."));
  };

  const retryWhatsApp = (orderToken: number) => {
    if (!token) return;
    void apiRequest(`/api/receipts/${orderToken}/retry`, { method: "POST", body: "{}" }, token)
      .then(() => refreshSnapshot(token))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Receipt retry failed."));
  };

  const advance = (orderToken: number, target?: Status) => {
    const order = state.orders.find((o) => o.token === orderToken);
    const next = target ?? (order?.status === "Received" ? "Preparing" : order?.status === "Preparing" ? "Ready" : order?.fulfilment === "Delivery" || order?.serviceMode === "Table" ? "Delivered" : "Collected");
    void runStaffAction(`/api/orders/${orderToken}/status`, { target: next })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Order status update failed."));
  };

  const setStock = (id: string, available: boolean) => {
    void runStaffAction(`/api/inventory/${id}`, { available })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Inventory update failed."));
  };

  const updatePrice = (id: string, price: number) => {
    void runStaffAction(`/api/inventory/${id}`, { price })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Price update failed."));
  };

  const reset = () => {
    if (!token) return;
    void apiRequest("/api/demo/reset", { method: "POST", body: "{}" }, token)
      .then(() => refreshSnapshot(token))
      .then(() => {
        setCart([]);
        setError("");
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not reset demo data."));
  };

  return (
    <Context.Provider
      value={{
        state,
        servingOrders,
        cart,
        loaded,
        error,
        name,
        setName,
        changeQuantity,
        addSmartSwap,
        remove: (id) => setCart((current) => current.filter((line) => line.id !== id)),
        submit,
        session,
        signIn,
        signOut,
        payUpi,
        retryWhatsApp,
        advance,
        setStock,
        updatePrice,
        reset,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useCampus() {
  const value = useContext(Context);
  if (!value) throw new Error("CampusProvider is required");
  return value;
}
