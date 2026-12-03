import {
  createContext,
  createEffect,
  createMemo,
  createSignal,
  onMount,
  useContext,
  type Accessor,
  type JSX,
} from "solid-js";

export type Product = {
  id: string;
  name: string;
  price: number;
  description: string;
  sizes?: string[];
  stock?: number;
  stockBySize?: Record<string, number>;
  images?: string[];
};

export type CartLine = Product & { quantity: number; size?: string };

const stockFor = (product: Product, size?: string) => product.stockBySize
  ? product.stockBySize[size ?? ""] ?? 0
  : product.stock;

type CartValue = {
  items: Accessor<CartLine[]>;
  count: Accessor<number>;
  /** Increments every time something is added, so the UI can react (e.g. animate the cart icon). */
  addedTick: Accessor<number>;
  total: Accessor<number>;
  addItem: (product: Product, size?: string) => void;
  setQuantity: (id: string, size: string | undefined, quantity: number) => void;
  removeItem: (id: string, size?: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartValue>();
const STORAGE_KEY = "nilsbyik-cart";
const productIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CartLine>;
  return typeof item.id === "string" && productIdPattern.test(item.id)
    && typeof item.name === "string" && typeof item.price === "number"
    && typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity > 0;
}

export function CartProvider(props: { children: JSX.Element }) {
  const [items, setItems] = createSignal<CartLine[]>([]);
  const [ready, setReady] = createSignal(false);
  const [addedTick, setAddedTick] = createSignal(0);

  onMount(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed)) setItems(parsed.filter(isCartLine));
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
    setReady(true);
  });

  createEffect(() => {
    if (ready()) localStorage.setItem(STORAGE_KEY, JSON.stringify(items()));
  });

  const count = createMemo(() => items().reduce((sum, item) => sum + item.quantity, 0));
  const total = createMemo(() => items().reduce((sum, item) => sum + item.price * item.quantity, 0));

  const addItem = (product: Product, size?: string) => {
    const existing = items().find((item) => item.id === product.id && item.size === size);
    const available = stockFor(product, size);
    if (available !== undefined && (existing?.quantity ?? 0) >= available) return;
    if (existing) {
      setItems(items().map((item) =>
        item.id === product.id && item.size === size ? { ...item, quantity: item.quantity + 1 } : item,
      ));
    } else {
      setItems([...items(), { ...product, size, quantity: 1 }]);
    }
    setAddedTick((tick) => tick + 1);
  };

  const setQuantity = (id: string, size: string | undefined, quantity: number) => {
    if (quantity < 1) return;
    const line = items().find((item) => item.id === id && item.size === size);
    const available = line ? stockFor(line, size) : undefined;
    if (available !== undefined && quantity > available) return;
    const previous = line?.quantity ?? 0;
    setItems(items().map((item) => item.id === id && item.size === size ? { ...item, quantity } : item));
    if (quantity > previous) setAddedTick((tick) => tick + 1);
  };

  const removeItem = (id: string, size?: string) =>
    setItems(items().filter((item) => !(item.id === id && item.size === size)));

  return (
    <CartContext.Provider value={{ items, count, addedTick, total, addItem, setQuantity, removeItem, clear: () => setItems([]) }}>
      {props.children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart must be used inside CartProvider");
  return cart;
}
