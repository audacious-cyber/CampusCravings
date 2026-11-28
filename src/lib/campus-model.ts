const burger = "/images/burger.webp";
const sandwich = "/images/sandwich.webp";
const dosa = "/images/dosa.webp";
const biryani = "/images/biryani.webp";
const fries = "/images/fries.webp";
const coffee = "/images/coffee.webp";
const chai = "/images/chai.webp";
const lime = "/images/lime.webp";
export const categories = ["All Items", "Breakfast", "Snacks", "Meals", "Beverages"] as const;
export const menu = [
  {
    id: "burger",
    name: "Veg Burger",
    description: "A golden crunch. A seriously good bite.",
    price: 70,
    category: "Snacks",
    image: burger,
    tag: "CAMPUS FAVOURITE",
  },
  {
    id: "sandwich",
    name: "Paneer Sandwich",
    description: "Grilled paneer, fresh veggies, toasted love.",
    price: 60,
    category: "Snacks",
    image: sandwich,
    tag: "FRESHLY GRILLED",
  },
  {
    id: "dosa",
    name: "Masala Dosa",
    description: "Crispy, golden, and filled with comfort.",
    price: 80,
    category: "Breakfast",
    image: dosa,
    tag: "CLASSIC COMFORT",
  },
  {
    id: "biryani",
    name: "Veg Biryani",
    description: "Fragrant rice. Big flavour. Full satisfaction.",
    price: 100,
    category: "Meals",
    image: biryani,
    tag: "LUNCH SORTED",
  },
  {
    id: "fries",
    name: "French Fries",
    description: "Golden, salted, and made for sharing.",
    price: 60,
    category: "Snacks",
    image: fries,
    tag: "THE PERFECT SIDE",
  },
  {
    id: "coffee",
    name: "Cold Coffee",
    description: "Your afternoon pick-me-up, on ice.",
    price: 50,
    category: "Beverages",
    image: coffee,
    tag: "BREAK ESSENTIAL",
  },
  {
    id: "chai",
    name: "Chai",
    description: "A little cup of campus conversations.",
    price: 15,
    category: "Beverages",
    image: chai,
    tag: "FRESHLY BREWED",
  },
  {
    id: "lime",
    name: "Fresh Lime Soda",
    description: "Fresh lime, fizz, and a refreshing finish.",
    price: 35,
    category: "Beverages",
    image: lime,
    tag: "KEEP IT FRESH",
  },
];
export type Status = "Received" | "Preparing" | "Ready" | "Collected" | "Delivered";
export type Fulfilment = "Pickup" | "Delivery";
export const DELIVERY_FEE = 20;
/** Price is captured per line at order time so later price edits never change history. */
export type LineItem = {
  id: string;
  quantity: number;
  price?: number;
  originalPrice?: number;
  discountPercent?: number;
  swapForItemId?: string;
};
export type Order = {
  token: number;
  orderId: string;
  student: string;
  items: LineItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  fulfilment: Fulfilment;
 room: string;
tableNumber?: string;
serviceMode?: "Counter" | "Table";
estimatedWaitMinutes?: number;
  status: Status;
  createdAt: string;
  completedAt: string;
  mine: boolean;
  payment: Payment;
  whatsapp: string;
  consent: boolean;
  receipt: ReceiptDelivery;
};
export type PaymentMethod = "UPI" | "Counter";
export type PaymentStatus = "Pending" | "Successful" | "Failed" | "PayAtCounter";
export type Payment = { method: PaymentMethod; status: PaymentStatus; reference: string };
/** WhatsApp delivery is recorded separately from the order so a failure never cancels it. */
export type ReceiptDelivery = { status: "DemoNotSent" | "NoConsent"; attempts: number };
export type CheckoutDetails = {
  method: PaymentMethod;
  whatsapp: string;
  consent: boolean;
  fulfilment?: Fulfilment;
  room?: string;
  serviceMode?: "Counter" | "Table";
  tableNumber?: string;
};
/** Stock availability and price live apart from orders. */
export type Inventory = Record<string, { available: boolean; price: number }>;
export type DemoState = { orders: Order[]; nextToken: number; inventory: Inventory };
export const defaultInventory = (): Inventory =>
  Object.fromEntries(menu.map((i) => [i.id, { available: true, price: i.price }]));
export const priceOf = (id: string, inventory?: Inventory) =>
  inventory?.[id]?.price ?? menu.find((i) => i.id === id)?.price ?? 0;
export const isAvailable = (id: string, inventory?: Inventory) =>
  inventory?.[id]?.available ?? true;
export const totalFor = (items: LineItem[], inventory?: Inventory) =>
  items.reduce((sum, l) => sum + (l.price ?? priceOf(l.id, inventory)) * l.quantity, 0);
export const deliveryFeeFor = (f: Fulfilment) => (f === "Delivery" ? DELIVERY_FEE : 0);
function defaultPayment(method: PaymentMethod): Payment {
  return { method, status: method === "UPI" ? "Pending" : "PayAtCounter", reference: "" };
}
/** Returns +91XXXXXXXXXX for a valid Indian mobile number, otherwise null. */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "");
  const match = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(digits);
  return match ? `+91${match[1]}` : null;
}
function seedOrder(
  token: number,
  student: string,
  items: { id: string; quantity: number }[],
  status: Status,
  minsAgo: number,
  method: PaymentMethod,
  room = "",
): Order {
  const lines = items.map((l) => ({ ...l, price: priceOf(l.id) }));
  const subtotal = totalFor(lines);
  const fulfilment: Fulfilment = room ? "Delivery" : "Pickup";
  const fee = deliveryFeeFor(fulfilment);
  return {
    token,
    
    student,
    items: lines,
    subtotal,
    deliveryFee: fee,
    total: subtotal + fee,
    fulfilment,
    room,
    status,
    createdAt: new Date(Date.now() - minsAgo * 60000).toISOString(),
    completedAt: "",
    mine: false,
    payment:
      method === "UPI"
        ? { method, status: "Successful", reference: "DEMO-VERIFIED-SEED" }
        : defaultPayment(method),
    whatsapp: "",
    consent: false,
    receipt: { status: "NoConsent", attempts: 0 },
  };
}
export function seedState(): DemoState {
  return {
    nextToken: 128,
    inventory: defaultInventory(),
    orders: [
      seedOrder(127, "Aarav Sharma", [{ id: "burger", quantity: 1 }, { id: "coffee", quantity: 1 }], "Preparing", 4, "UPI"),
      seedOrder(126, "Ishita Patel", [{ id: "biryani", quantity: 2 }], "Received", 6, "Counter", "B-214"),
      seedOrder(125, "Kabir Mehta", [{ id: "dosa", quantity: 1 }, { id: "chai", quantity: 2 }], "Ready", 10, "Counter"),
      seedOrder(124, "Ananya Rao", [{ id: "sandwich", quantity: 1 }], "Ready", 12, "Counter"),
    ],
  };
}
export function placeOrder(
  state: DemoState,
  items: LineItem[],
  student: string,
  details: CheckoutDetails = { method: "Counter", whatsapp: "", consent: false },
): DemoState {
  if (
    !items.length ||
    items.some(
      (l) => !menu.some((i) => i.id === l.id) || !Number.isInteger(l.quantity) || l.quantity < 1,
    )
  )
    throw new Error("Please add a valid item to your cart.");
  // Stock is re-checked at placement, not only when the item was added.
  const out = items.filter((l) => !isAvailable(l.id, state.inventory));
  if (out.length)
    throw new Error(
      `${out.map((l) => menu.find((i) => i.id === l.id)?.name).join(", ")} just went out of stock. Remove it to continue.`,
    );
  const phone = details.whatsapp ? normalizeIndianPhone(details.whatsapp) : "";
  if (phone === null) throw new Error("Enter a valid Indian WhatsApp number, e.g. +91 98765 43210.");
  const fulfilment = details.fulfilment ?? "Pickup";
  const room = fulfilment === "Delivery" ? (details.room ?? "").trim().slice(0, 30) : "";
  if (fulfilment === "Delivery" && !room) throw new Error("Enter your room number for delivery.");

  const serviceMode = fulfilment === "Pickup" && details.serviceMode === "Table"
    ? "Table"
    : "Counter";
  const tableNumber = serviceMode === "Table"
    ? (details.tableNumber ?? "").trim().slice(0, 12)
    : "";
  if (serviceMode === "Table" && !tableNumber)
    throw new Error("Enter your canteen table number.");

  const lines = items.map((l) => ({ id: l.id, quantity: l.quantity, price: priceOf(l.id, state.inventory) }));
  const subtotal = totalFor(lines);
  const fee = deliveryFeeFor(fulfilment);
  const order: Order = {
    token: state.nextToken,
    student: student.trim() || "Rounak",
    items: lines,
    subtotal,
    deliveryFee: fee,
    total: subtotal + fee,
    fulfilment,
    room,
    serviceMode,
    tableNumber,
    status: "Received",
    createdAt: new Date().toISOString(),
    completedAt: "",
    mine: true,
    payment: defaultPayment(details.method),
    whatsapp: phone,
    consent: details.consent,
    receipt: { status: details.consent ? "DemoNotSent" : "NoConsent", attempts: 0 },
  };
  return { ...state, orders: [order, ...state.orders], nextToken: state.nextToken + 1 };
}
/**
 * Staff-only verification of payment (counter cash, or UPI checked against an authorised
 * statement). A student scanning the QR never changes this.
 */
export function settleUpi(state: DemoState, token: number, success: boolean, reference = ""): DemoState {
  return {
    ...state,
    orders: state.orders.map((o) => {
      if (o.token !== token || o.payment.status === "Successful") return o;
      const payment: Payment = success
        ? { method: o.payment.method, status: "Successful", reference: reference || `STAFF-VERIFIED-${token}` }
        : { method: o.payment.method, status: o.payment.method === "UPI" ? "Failed" : "PayAtCounter", reference: "" };
      return { ...o, payment };
    }),
  };
}
/** Records a WhatsApp delivery attempt. No provider is configured, so it stays "not sent". */
export function retryReceipt(state: DemoState, token: number): DemoState {
  return {
    ...state,
    orders: state.orders.map((o) =>
      o.token === token && o.receipt.status === "DemoNotSent"
        ? { ...o, receipt: { ...o.receipt, attempts: o.receipt.attempts + 1 } }
        : o,
    ),
  };
}
export const paymentLabel = (p: Payment) =>
  p.status === "PayAtCounter"
    ? "Pending — Pay at Counter"
    : p.status === "Successful"
      ? "Paid · verified"
      : p.status === "Failed"
        ? "Failed"
        : "Pending — UPI not verified";
export const statusLabel = (
  status: Status,
  fulfilment: Fulfilment,
  serviceMode: Order["serviceMode"] = "Counter",
) =>
  status === "Ready"
    ? fulfilment === "Delivery"
      ? "Ready for Delivery"
      : serviceMode === "Table"
        ? "Ready for Table Delivery"
        : "Ready to Collect"
    : status;

export const stepsFor = (
  f: Fulfilment,
  serviceMode: Order["serviceMode"] = "Counter",
): Status[] =>
  f === "Delivery" || serviceMode === "Table"
    ? ["Received", "Preparing", "Ready", "Delivered"]
    : ["Received", "Preparing", "Ready", "Collected"];

export function nextStatus(
  order: Pick<Order, "status" | "fulfilment" | "serviceMode">,
): Status | null {
  const steps = stepsFor(order.fulfilment, order.serviceMode);
  return steps[steps.indexOf(order.status) + 1] ?? null;
}
export const isFinished = (s: Status) => s === "Collected" || s === "Delivered";
/** Plain-text receipt. Unpaid orders are titled as confirmations, never payment receipts. */
export function buildReceipt(order: Order): string {
  const paid = order.payment.status === "Successful";
  const lines = order.items.map((l) => {
    const item = menu.find((i) => i.id === l.id);
    const unit = l.price ?? priceOf(l.id);
    return `${`${item?.name ?? l.id} × ${l.quantity} @ ₹${unit}`.padEnd(28)}₹${unit * l.quantity}`;
  });
  const when = new Date(order.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return [
    "CAMPUSCRAVINGS",
    paid ? "YOUR PAYMENT RECEIPT" : "YOUR ORDER CONFIRMATION",
    "",
    `Token: #${order.token}`,
    `Date: ${when}`,
    `Name: ${order.student}`,
    "",
    ...lines,
    "",
    `Subtotal: ₹${order.subtotal}`,
    ...(order.deliveryFee ? [`Room Delivery: ₹${order.deliveryFee}`] : []),
    `TOTAL: ₹${order.total}`,
    "",
    `Payment: ${order.payment.method === "UPI" ? "UPI" : "Pay at Counter"}`,
    `Payment Status: ${paid ? "Successful" : paymentLabel(order.payment)}`,
    ...(order.payment.reference ? [`Reference: ${order.payment.reference}`] : []),
    ...(order.payment.status === "PayAtCounter" ? ["Payment Pending — Please pay at the counter."] : []),
    ...(order.payment.method === "UPI" && !paid
      ? ["Payment Pending — Not yet verified by the canteen."]
      : []),
    `Fulfilment: ${order.fulfilment === "Delivery" ? "Room Delivery" : order.serviceMode === "Table" ? "Table Service" : "Counter Pickup"}`,
    ...(order.room ? [`Room Number: ${order.room}`] : []),
    ...(order.serviceMode === "Table" && order.tableNumber ? [`Table Number: ${order.tableNumber}`] : []),
    `Order Status: ${statusLabel(order.status, order.fulfilment, order.serviceMode)}`,
    "",
    order.fulfilment === "Delivery"
      ? "We'll bring your order to your room."
      : order.serviceMode === "Table"
        ? `We'll bring your order to table ${order.tableNumber}.`
        : "Pickup: Main Campus Canteen counter. Show your token.",
    "Thank you for ordering with CampusCravings!",
  ].join("\n");
}
/** Moves an order exactly one valid step. Any other target is rejected. */
export function advanceOrder(state: DemoState, token: number, target?: Status): DemoState {
  return {
    ...state,
    orders: state.orders.map((o) => {
      if (o.token !== token) return o;
      const next = nextStatus(o);
      if (!next || (target && target !== next)) {
        if (target) throw new Error(`Order #${token} can't move from ${o.status} to ${target}.`);
        return o;
      }
      return { ...o, status: next, completedAt: isFinished(next) ? new Date().toISOString() : o.completedAt };
    }),
  };
}
export function setAvailability(state: DemoState, id: string, available: boolean): DemoState {
  if (!state.inventory[id]) throw new Error("Unknown menu item");
  return { ...state, inventory: { ...state.inventory, [id]: { ...state.inventory[id], available } } };
}
export function setPrice(state: DemoState, id: string, price: number): DemoState {
  if (!state.inventory[id]) throw new Error("Unknown menu item");
  if (!Number.isInteger(price) || price < 1 || price > 2000)
    throw new Error("Price must be a whole number between ₹1 and ₹2000.");
  return { ...state, inventory: { ...state.inventory, [id]: { ...state.inventory[id], price } } };
}
const STATUSES: Status[] = ["Received", "Preparing", "Ready", "Collected", "Delivered"];
export function parseState(raw: string): DemoState {
  const value = JSON.parse(raw) as Record<string, unknown>;
  if (
    typeof value !== "object" ||
    value === null ||
    !Array.isArray(value["orders"]) ||
    !Number.isInteger(value["nextToken"])
  )
    throw new Error("Invalid saved demo");
  const inventory = defaultInventory();
  const rawInv = (value["inventory"] ?? {}) as Record<string, { available?: unknown; price?: unknown }>;
  for (const id of Object.keys(inventory)) {
    const e = rawInv[id];
    if (e && typeof e.available === "boolean" && Number.isInteger(e.price) && Number(e.price) > 0)
      inventory[id] = { available: e.available, price: Number(e.price) };
  }
  const orders: Order[] = (value["orders"] as unknown[]).map((entry) => {
    const o = entry as Record<string, unknown>;
    if (
      typeof o !== "object" ||
      o === null ||
      !Number.isInteger(o["token"]) ||
      typeof o["student"] !== "string" ||
      !Array.isArray(o["items"]) ||
      !STATUSES.includes(o["status"] as Status) ||
      typeof o["createdAt"] !== "string" ||
      typeof o["mine"] !== "boolean"
    )
      throw new Error("Invalid order");
    const items: LineItem[] = (o["items"] as Record<string, unknown>[]).map((l) => {
      if (
        typeof l?.["id"] !== "string" ||
        !menu.some((i) => i.id === l["id"]) ||
        !Number.isInteger(l["quantity"]) ||
        Number(l["quantity"]) < 1
      )
        throw new Error("Invalid item");
      return {
        id: l["id"],
        quantity: Number(l["quantity"]),
        price: Number.isInteger(l["price"]) ? Number(l["price"]) : priceOf(l["id"]),
      };
    });
    const fulfilment: Fulfilment = o["fulfilment"] === "Delivery" ? "Delivery" : "Pickup";
    const serviceMode: "Counter" | "Table" =
      fulfilment === "Pickup" && o["serviceMode"] === "Table" ? "Table" : "Counter";
    const tableNumber =
      serviceMode === "Table" && typeof o["tableNumber"] === "string" ? o["tableNumber"] : "";
    const status = o["status"] as Status;
    if (!stepsFor(fulfilment, serviceMode).includes(status)) throw new Error("Invalid status");
    const subtotal = totalFor(items);
    const fee = deliveryFeeFor(fulfilment);
    if (typeof o["total"] === "number" && o["total"] !== subtotal + fee) throw new Error("Invalid total");
    const rawPay = (o["payment"] ?? {}) as Record<string, unknown>;
    const method: PaymentMethod = rawPay["method"] === "UPI" ? "UPI" : "Counter";
    const payStatus = (["Pending", "Successful", "Failed", "PayAtCounter"] as const).includes(
      rawPay["status"] as PaymentStatus,
    )
      ? (rawPay["status"] as PaymentStatus)
      : defaultPayment(method).status;
    const consent = o["consent"] === true;
    const rawReceipt = (o["receipt"] ?? {}) as Record<string, unknown>;
    return {
      token: Number(o["token"]),
      student: o["student"],
      items,
      subtotal,
      deliveryFee: fee,
      total: subtotal + fee,
      fulfilment,
      room: fulfilment === "Delivery" && typeof o["room"] === "string" ? o["room"] : "",
      ...(Object.prototype.hasOwnProperty.call(o, "serviceMode") ? { serviceMode } : {}),
      ...(Object.prototype.hasOwnProperty.call(o, "tableNumber") ? { tableNumber } : {}),
      status,
      createdAt: o["createdAt"],
      completedAt: typeof o["completedAt"] === "string" ? o["completedAt"] : "",
      mine: o["mine"],
      payment: { method, status: payStatus, reference: typeof rawPay["reference"] === "string" ? rawPay["reference"] : "" },
      whatsapp: typeof o["whatsapp"] === "string" ? o["whatsapp"] : "",
      consent,
      receipt: {
        status: consent ? "DemoNotSent" : "NoConsent",
        attempts: typeof rawReceipt["attempts"] === "number" ? rawReceipt["attempts"] : 0,
      },
    };
  });
  const nextToken = Number(value["nextToken"]);
  if (nextToken <= Math.max(0, ...orders.map((o) => o.token))) throw new Error("Invalid token sequence");
  return { orders, nextToken, inventory };
}


/* ---------- Prototype role access (browser-only demo, not production security) ---------- */
export type Role = "student" | "staff";
export type Session = { email: string; name: string; role: Role };
// Roles come from this account list, never from what the visitor picks on the login form.
const demoAccounts: (Session & { password: string })[] = [
  { email: "student@campuscravings.demo", password: "student123", name: "Rounak", role: "student" },
  { email: "staff@campuscravings.demo", password: "staff123", name: "Canteen Staff", role: "staff" },
];
export const demoCredentials = demoAccounts.map(({ email, password, role }) => ({
  email,
  password,
  role,
}));
export function authenticate(email: string, password: string, portal: Role): Session | null {
  const account = demoAccounts.find(
    (a) => a.email === email.trim().toLowerCase() && a.password === password,
  );
  if (!account || account.role !== portal) return null;
  return { email: account.email, name: account.name, role: account.role };
}
const access: Record<Role, string[]> = {
  student: ["/", "/menu", "/orders", "/checkout", "/serving"],
  staff: ["/staff", "/serving"],
};
export const homeFor = (role: Role) => (role === "staff" ? "/staff" : "/");
export function canAccess(role: Role | null, path: string): boolean {
  if (path === "/login") return true;
  return role !== null && access[role].includes(path);
}
export function parseSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Session>;
    const account = demoAccounts.find((a) => a.email === v.email && a.role === v.role);
    return account ? { email: account.email, name: account.name, role: account.role } : null;
  } catch {
    return null;
  }
}
