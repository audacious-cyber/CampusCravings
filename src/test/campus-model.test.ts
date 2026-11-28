import { describe, it, expect } from "vitest";
import {
  menu,
  totalFor,
  seedState,
  placeOrder,
  advanceOrder,
  parseState,
} from "@/lib/campus-model";
describe("CampusCravings demo rules", () => {
  const prices = [
    ["Veg Burger", 70],
    ["Paneer Sandwich", 60],
    ["Masala Dosa", 80],
    ["Veg Biryani", 100],
    ["French Fries", 60],
    ["Cold Coffee", 50],
    ["Chai", 15],
    ["Fresh Lime Soda", 35],
  ] as const;
  for (const [name, price] of prices)
    it(`${name} costs ₹${price}`, () =>
      expect(menu.find((i) => i.name === name)?.price).toBe(price));
  it("totals quantities without adding fees", () =>
    expect(
      totalFor([
        { id: "burger", quantity: 2 },
        { id: "chai", quantity: 1 },
      ]),
    ).toBe(155));
  it("creates unique sequential tokens", () => {
    const first = placeOrder(seedState(), [{ id: "burger", quantity: 1 }], "Rounak");
    const second = placeOrder(first, [{ id: "chai", quantity: 1 }], "Rounak");
    expect(first.orders[0]?.token).toBe(128);
    expect(second.orders[0]?.token).toBe(129);
    expect(second.nextToken).toBe(130);
  });
  it("starts a new order as Received", () =>
    expect(
      placeOrder(seedState(), [{ id: "coffee", quantity: 1 }], "Rounak").orders[0]?.status,
    ).toBe("Received"));
  it("staff advances Received to Preparing", () => {
    const state = placeOrder(seedState(), [{ id: "burger", quantity: 1 }], "Rounak");
    expect(advanceOrder(state, 128).orders[0]?.status).toBe("Preparing");
  });
  it("staff advances Preparing to Ready and exposes the pickup action", () => {
    let state = placeOrder(seedState(), [{ id: "burger", quantity: 1 }], "Rounak");
    state = advanceOrder(advanceOrder(state, 128), 128);
    expect(state.orders[0]?.status).toBe("Ready");
    expect(nextStatus(state.orders[0]!)).toBe("Collected");
  });
  it("rejects empty checkout", () => expect(() => placeOrder(seedState(), [], "Rounak")).toThrow());
  it("restores persisted orders and token sequence", () => {
    const state = placeOrder(seedState(), [{ id: "burger", quantity: 2 }], "Rounak");
    expect(parseState(JSON.stringify(state))).toEqual(state);
  });
  it("rejects corrupted saved token sequences", () =>
    expect(() => parseState(JSON.stringify({ ...seedState(), nextToken: 125 }))).toThrow());
});
import {
  authenticate,
  canAccess,
  normalizeIndianPhone,
  settleUpi,
  buildReceipt,
} from "@/lib/campus-model";
describe("Upgrade rules", () => {
  it("student cannot open staff dashboard", () => expect(canAccess("student", "/staff")).toBe(false));
  it("staff cannot open checkout", () => expect(canAccess("staff", "/checkout")).toBe(false));
  it("staff cannot open menu", () => expect(canAccess("staff", "/menu")).toBe(false));
  it("both roles see Now Serving", () =>
    expect(canAccess("student", "/serving") && canAccess("staff", "/serving")).toBe(true));
  it("role comes from the account, not the chosen portal", () =>
    expect(authenticate("student@campuscravings.demo", "student123", "staff")).toBeNull());
  it("accepts +91 mobile numbers", () =>
    expect(normalizeIndianPhone("+91 98765 43210")).toBe("+919876543210"));
  it("rejects numbers not starting 6-9", () => expect(normalizeIndianPhone("5876543210")).toBeNull());
  it("counter orders are pending, not paid", () => {
    const s = placeOrder(seedState(), [{ id: "burger", quantity: 2 }], "R", {
      method: "Counter",
      whatsapp: "9876543210",
      consent: true,
    });
    expect(s.orders[0]?.payment.status).toBe("PayAtCounter");
    expect(buildReceipt(s.orders[0]!)).toContain("Payment Pending — Please pay at the counter.");
  });
  it("UPI is only paid after confirmation", () => {
    const s = placeOrder(seedState(), [{ id: "burger", quantity: 2 }, { id: "coffee", quantity: 1 }], "R", {
      method: "UPI",
      whatsapp: "9876543210",
      consent: true,
    });
    expect(s.orders[0]?.payment.status).toBe("Pending");
    const paid = settleUpi(s, 128, true);
    const r = buildReceipt(paid.orders[0]!);
    expect(r).toContain("Payment Status: Successful");
    expect(r).toContain("TOTAL: ₹190");
  });
});
import { setAvailability, nextStatus } from "@/lib/campus-model";
const det = { method: "Counter" as const, whatsapp: "9876543210", consent: true };
describe("Delivery, collection and stock rules", () => {
  it("room delivery adds exactly ₹20", () => {
    const s = placeOrder(seedState(), [{ id: "burger", quantity: 2 }, { id: "coffee", quantity: 1 }], "R", {
      ...det,
      fulfilment: "Delivery",
      room: "B-214",
    });
    expect(s.orders[0]?.subtotal).toBe(190);
    expect(s.orders[0]?.total).toBe(210);
  });
  it("counter pickup adds ₹0", () =>
    expect(placeOrder(seedState(), [{ id: "burger", quantity: 2 }], "R", det).orders[0]?.total).toBe(140));
  it("table service keeps its table number and ends at Delivered", () => {
    let s = placeOrder(seedState(), [{ id: "burger", quantity: 1 }], "R", {
      ...det,
      serviceMode: "Table",
      tableNumber: "T-05",
    });
    expect(s.orders[0]?.serviceMode).toBe("Table");
    expect(s.orders[0]?.tableNumber).toBe("T-05");
    s = advanceOrder(advanceOrder(s, 128), 128);
    expect(nextStatus(s.orders[0]!)).toBe("Delivered");
    s = advanceOrder(s, 128);
    expect(s.orders[0]?.status).toBe("Delivered");
  });
  it("room number is mandatory for delivery", () =>
    expect(() =>
      placeOrder(seedState(), [{ id: "burger", quantity: 1 }], "R", { ...det, fulfilment: "Delivery", room: " " }),
    ).toThrow());
  it("pickup goes Ready → Collected and records the time", () => {
    let s = placeOrder(seedState(), [{ id: "burger", quantity: 1 }], "R", det);
    s = advanceOrder(advanceOrder(advanceOrder(s, 128), 128), 128);
    expect(s.orders[0]?.status).toBe("Collected");
    expect(s.orders[0]?.completedAt).not.toBe("");
  });
  it("delivery ends at Delivered, never Collected", () => {
    let s = placeOrder(seedState(), [{ id: "burger", quantity: 1 }], "R", { ...det, fulfilment: "Delivery", room: "A1" });
    s = advanceOrder(advanceOrder(s, 128), 128);
    expect(nextStatus(s.orders[0]!)).toBe("Delivered");
    expect(() => advanceOrder(s, 128, "Collected")).toThrow();
  });
  it("skipping a step is rejected", () =>
    expect(() => advanceOrder(placeOrder(seedState(), [{ id: "chai", quantity: 1 }], "R", det), 128, "Collected")).toThrow());
  it("out-of-stock items cannot be ordered", () =>
    expect(() => placeOrder(setAvailability(seedState(), "burger", false), [{ id: "burger", quantity: 1 }], "R", det)).toThrow());
  it("restored items can be ordered again", () => {
    const s = setAvailability(setAvailability(seedState(), "burger", false), "burger", true);
    expect(placeOrder(s, [{ id: "burger", quantity: 1 }], "R", det).orders[0]?.token).toBe(128);
  });
  it("UPI stays pending until staff verify", () =>
    expect(placeOrder(seedState(), [{ id: "chai", quantity: 1 }], "R", { ...det, method: "UPI" }).orders[0]?.payment.status).toBe("Pending"));
});
