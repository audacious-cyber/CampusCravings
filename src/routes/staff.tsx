import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  ClipboardList,
  Clock,
  Flame,
  CheckCircle2,
  IndianRupee,
  ArrowRight,
  RotateCcw,
  Bike,
  PackageCheck,
  Wallet,
  Boxes,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PaymentChip, StatusBadge } from "@/components/campus-orders";
import { useCampus } from "@/components/campus-provider";
import { menu, nextStatus, statusLabel, type Order } from "@/lib/campus-model";
export const Route = createFileRoute("/staff")({
  head: () => ({
    meta: [
      { title: "Canteen Operations — CampusCravings" },
      {
        name: "description",
        content:
          "Manage campus orders, room deliveries, payments and menu stock in the CampusCravings staff dashboard.",
      },
      { property: "og:title", content: "Canteen Operations — CampusCravings" },
      { property: "og:description", content: "The campus kitchen, in control." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Staff,
});
const actionLabel = (o: Order) => {
  const n = nextStatus(o);
  if (n === "Preparing") return "Start preparing";
  if (n === "Ready") return o.fulfilment === "Delivery" ? "Mark Ready for Delivery" : o.serviceMode === "Table" ? "Mark Ready for Table Delivery" : "Mark Ready to Collect";
  if (n === "Collected") return "Mark as Collected";
  if (n === "Delivered") return "Mark as Delivered";
  return "";
};
function Staff() {
  const { state, advance, reset, loaded, payUpi } = useCampus();
  const [tab, setTab] = useState<"orders" | "inventory">("orders");
  const [type, setType] = useState("All");
  const [status, setStatus] = useState("All");
  const [pay, setPay] = useState("All");
  const orders = state.orders;
  const today = orders.filter((o) => new Date(o.createdAt).toDateString() === new Date().toDateString());
  const summaries = [
    { label: "Today's Orders", value: today.length, icon: ClipboardList },
    { label: "Pending", value: today.filter((o) => o.status === "Received").length, icon: Clock },
    { label: "Preparing", value: today.filter((o) => o.status === "Preparing").length, icon: Flame },
    { label: "Ready for Collection", value: today.filter((o) => o.status === "Ready" && o.fulfilment === "Pickup").length, icon: CheckCircle2 },
    { label: "Delivery Orders", value: today.filter((o) => o.fulfilment === "Delivery").length, icon: Bike },
    { label: "Collected", value: today.filter((o) => o.status === "Collected").length, icon: PackageCheck },
    { label: "Delivered", value: today.filter((o) => o.status === "Delivered").length, icon: PackageCheck },
    { label: "Payment Pending", value: today.filter((o) => o.payment.status !== "Successful").length, icon: Wallet },
    {
      label: "Confirmed Revenue",
      value: `₹${today.filter((o) => o.payment.status === "Successful").reduce((s, o) => s + o.total, 0)}`,
      icon: IndianRupee,
    },
  ];
  const filtered = orders.filter(
    (o) =>
      (type === "All" || o.fulfilment === type) &&
      (status === "All" || o.status === status) &&
      (pay === "All" || (pay === "Paid" ? o.payment.status === "Successful" : o.payment.status !== "Successful")),
  );
  return (
    <main className="page-width content-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow mb-2">THE KITCHEN, IN CONTROL</div>
          <h1>
            Canteen <span className="text-primary">operations.</span>
          </h1>
          <p>
            Main Campus Canteen <span className="text-success">· Open for orders</span>
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (window.confirm("Reset all demo orders, stock and prices?")) reset();
          }}
        >
          <RotateCcw />
          Reset demo data
        </Button>
      </div>
      <div className="category-tabs mb-6">
        <Button variant={tab === "orders" ? "default" : "outline"} aria-pressed={tab === "orders"} onClick={() => setTab("orders")}>
          <ClipboardList /> Orders
        </Button>
        <Button variant={tab === "inventory" ? "default" : "outline"} aria-pressed={tab === "inventory"} onClick={() => setTab("inventory")}>
          <Boxes /> Menu & Inventory
        </Button>
      </div>
      {tab === "inventory" ? (
        <Inventory />
      ) : (
        <>
          <div className="summary-grid">
            {summaries.map((s) => (
              <div className="summary-card" key={s.label}>
                <div className="summary-label">
                  {s.label}
                  <s.icon />
                </div>
                <div className="summary-value">{loaded ? s.value : "—"}</div>
              </div>
            ))}
          </div>
          <h2 className="section-title text-3xl mb-4">Order queue</h2>
          <div className="filter-row">
            <select aria-label="Order type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="All">All types</option>
              <option value="Pickup">Counter pickup</option>
              <option value="Delivery">Room delivery</option>
            </select>
            <select aria-label="Order status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="All">All statuses</option>
              <option value="Received">Received</option>
              <option value="Preparing">Preparing</option>
              <option value="Ready">Ready</option>
              <option value="Collected">Collected</option>
              <option value="Delivered">Delivered</option>
            </select>
            <select aria-label="Payment status" value={pay} onChange={(e) => setPay(e.target.value)}>
              <option value="All">All payments</option>
              <option value="Pending">Payment pending</option>
              <option value="Paid">Paid · verified</option>
            </select>
          </div>
          {!loaded ? (
            <p className="text-muted-foreground">Loading the order queue…</p>
          ) : (
            <div className="staff-table-wrap">
              <table className="staff-table">
                <thead>
                  <tr>
                    <th>ORDER ID / TOKEN</th>
                    <th>STUDENT</th>
                    <th>TYPE</th>
                    <th>ITEMS</th>
                    <th>TOTAL & PAYMENT</th>
                    <th>TIME</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((order) => {
                    const label = actionLabel(order);
                    const final = label.startsWith("Mark as");
                    return (
                      <tr key={order.token}>
                        <td className="table-token">
  <div className="font-semibold">{order.orderId}</div>
  <div className="text-xs text-muted-foreground">
    Token #{order.token}
  </div>
</td>
                        <td>{order.student}</td>
                        <td>
                          {order.fulfilment === "Delivery" ? (
                            <>
                              <div className="flex items-center gap-1 text-primary"><Bike size={13} /> Delivery</div>
                              <span className="room-chip mt-1">Room {order.room}</span>
                            </>
                          ) : order.serviceMode === "Table" ? (
                            <>
                              <div className="flex items-center gap-1 text-primary">Table delivery</div>
                              <span className="room-chip mt-1">Table {order.tableNumber}</span>
                            </>
                          ) : (
                            "Counter pickup"
                          )}
                        </td>
                        <td className="table-items">
                          {order.items.map((line) => (
                            <div key={line.id}>
                              {line.quantity} × {menu.find((i) => i.id === line.id)?.name}
                            </div>
                          ))}
                        </td>
                        <td>
                          ₹{order.total}
                          <div className="mt-1">
                            <PaymentChip payment={order.payment} />
                          </div>
                          {order.payment.status !== "Successful" && (
                            <Button
                              variant="link"
                              size="sm"
                              className="px-0 h-auto mt-1 text-[11px]"
                              onClick={() => {
                                if (window.confirm(`Confirm ₹${order.total} was received for #${order.token}?`))
                                  payUpi(order.token, true);
                              }}
                            >
                              Confirm payment received
                            </Button>
                          )}
                        </td>
                        <td className="text-muted-foreground">
                          {new Date(order.createdAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </td>
                        <td>
                          <StatusBadge status={order.status} fulfilment={order.fulfilment} serviceMode={order.serviceMode} />
                        </td>
                        <td>
                          {label ? (
                            <Button
                              variant={final || order.status === "Preparing" ? "default" : "outline"}
                              size={final ? "default" : "sm"}
                              aria-label={`${label} token ${order.token}`}
                              onClick={() => advance(order.token, nextStatus(order) ?? undefined)}
                            >
                              {label}
                              {final ? <PackageCheck /> : <ArrowRight />}
                            </Button>
                          ) : (
                            <span className="text-success flex items-center gap-2">
                              <CheckCircle2 size={14} />
                              {statusLabel(order.status, order.fulfilment, order.serviceMode)}{" "}
                              {order.completedAt &&
                                new Date(order.completedAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!filtered.length && (
                    <tr>
                      <td colSpan={8}>
                        <div className="empty-state">
                          <ClipboardList />
                          <h2>All clear here.</h2>
                          <p>No orders match these filters.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      <p className="text-muted-foreground text-[10px] mt-5">
        Demo operations · Orders, stock and prices are saved in this browser, not synced across devices.
        Revenue counts only staff-verified payments.
      </p>
    </main>
  );
}
function Inventory() {
  const { state, setStock, updatePrice } = useCampus();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  return (
    <div className="staff-table-wrap">
      <table className="staff-table">
        <thead>
          <tr>
            <th>ITEM</th>
            <th>CATEGORY</th>
            <th>PRICE</th>
            <th>AVAILABILITY</th>
            <th>ACTION</th>
          </tr>
        </thead>
        <tbody>
          {menu.map((item) => {
            const inv = state.inventory[item.id] ?? { available: true, price: item.price };
            const draft = drafts[item.id] ?? String(inv.price);
            return (
              <tr key={item.id}>
                <td>{item.name}</td>
                <td className="text-muted-foreground">{item.category}</td>
                <td>
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      updatePrice(item.id, Number(draft));
                      setDrafts(({ [item.id]: _, ...rest }) => rest);
                    }}
                  >
                    ₹
                    <input
                      className="inv-price"
                      aria-label={`Price of ${item.name}`}
                      type="number"
                      min={1}
                      max={2000}
                      value={draft}
                      onChange={(e) => setDrafts((d) => ({ ...d, [item.id]: e.target.value }))}
                    />
                    {draft !== String(inv.price) && (
                      <Button size="sm" type="submit">
                        Save
                      </Button>
                    )}
                  </form>
                </td>
                <td>
                  {inv.available ? (
                    <span className="text-success">● Available</span>
                  ) : (
                    <span className="stock-badge" style={{ position: "static" }}>Out of Stock</span>
                  )}
                </td>
                <td>
                  <Button
                    size="sm"
                    variant={inv.available ? "outline" : "default"}
                    aria-label={`${inv.available ? "Mark out of stock" : "Mark available"}: ${item.name}`}
                    onClick={() => setStock(item.id, !inv.available)}
                  >
                    {inv.available ? "Mark Out of Stock" : "Mark Available"}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
