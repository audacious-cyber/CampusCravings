import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Circle, Clock, ShoppingBag, ArrowRight, LoaderCircle, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCampus } from "./campus-provider";
import {
  buildReceipt,
  menu,
  paymentLabel,
  statusLabel,
  stepsFor,
  type Fulfilment,
  type Order,
  type Payment,
  type Status,
} from "@/lib/campus-model";
import { paymentConfig } from "@/lib/payment-config";
const logo = "/images/campuscravings-logo.png";
export function PaymentChip({ payment }: { payment: Payment }) {
  const tone = payment.status === "Successful" ? "paid" : payment.status === "Failed" ? "failed" : "";
  return <span className={`pay-chip ${tone}`}>{paymentLabel(payment)}</span>;
}
export function UpiPanel({ order }: { order: Order }) {
  return (
    <div className="pay-panel">
      <strong>{order.payment.status === "Failed" ? "UPI payment not received." : "Pay through UPI"}</strong>
      <p className="mt-1">
        Amount payable: <strong className="text-primary">₹{order.total}</strong> · Token{" "}
        <strong>#{order.token}</strong>
      </p>
      <div className="qr-box">
        <img src={paymentConfig.qrUrl} alt="Demonstration UPI QR code" />
        <span className="text-[11px] text-muted-foreground">{paymentConfig.payeeLabel}</span>
      </div>
      <p className="qr-warning" role="note">
        Demonstration only. This is a personal QR used for the hackathon demo — do not use it for
        real canteen payments.
      </p>
      <ol className="text-[11px] text-muted-foreground mt-2 list-decimal pl-4">
        <li>Open any UPI app and scan the QR.</li>
        <li>Enter ₹{order.total} and add token #{order.token} in the note.</li>
        <li>Your payment stays "Pending" until canteen staff verify it.</li>
      </ol>
    </div>
  );
}
function PaymentAndReceipt({ order }: { order: Order }) {
  const { retryWhatsApp } = useCampus();
  const p = order.payment;
  return (
    <>
      {p.method === "UPI" && p.status !== "Successful" && <UpiPanel order={order} />}
      {p.status === "PayAtCounter" && (
        <div className="pay-panel">
          <strong>Payment Pending — Pay at Counter.</strong> Pay ₹{order.total} at the Main Campus
          Canteen counter{order.fulfilment === "Delivery" ? " or to the delivery staff" : " when you collect"}.
          Quote token #{order.token}.
        </div>
      )}
      <details className="receipt">
        <summary>{p.status === "Successful" ? "View payment receipt" : "View order confirmation"}</summary>
        <div className="receipt-paper">
          <img src={logo} alt="CampusCravings logo" />
          <pre>{buildReceipt(order)}</pre>
        </div>
        <p className="text-[10px] text-muted-foreground mt-3">
          {order.receipt.status === "NoConsent"
            ? "WhatsApp: no consent given, nothing will be sent."
            : `WhatsApp: demo mode — not sent (WhatsApp Business isn't connected yet). Saved here instead${order.receipt.attempts ? ` · ${order.receipt.attempts} retry attempt(s)` : ""}.`}
        </p>
        {order.receipt.status === "DemoNotSent" && (
          <Button size="sm" variant="outline" className="mt-2" onClick={() => retryWhatsApp(order.token)}>
            Retry WhatsApp delivery
          </Button>
        )}
      </details>
    </>
  );
}
export function StatusBadge({
  status,
  fulfilment,
  serviceMode,
}: {
  status: Status;
  fulfilment: Fulfilment;
  serviceMode?: "Counter" | "Table";
}) {
  const cls =
    status === "Ready" && (fulfilment === "Delivery" || serviceMode === "Table")
      ? "ready-delivery"
      : status.toLowerCase();
  return (
    <span className={`status-badge status-${cls}`}>
      {statusLabel(status, fulfilment, serviceMode)}
    </span>
  );
}
export function OrderCard({ order }: { order: Order }) {
  const steps = stepsFor(order.fulfilment, order.serviceMode);
  const index = steps.indexOf(order.status);
  const last = steps.length - 1;
  return (
    <article className="order-card">
      <div className="order-card-head">
        <div>
          <div className="eyebrow">YOUR ORDER ID</div>

<div className="token">{order.orderId}</div>

<div className="text-muted-foreground text-xs mt-1">
  Canteen Token: #{order.token}
</div>
        </div>
        <StatusBadge status={order.status} fulfilment={order.fulfilment} serviceMode={order.serviceMode} />
      </div>
      {order.status === "Ready" && (
        <p className="pay-panel" role="status">
          <Bell size={13} className="inline mr-1" />
          {order.fulfilment === "Delivery"
            ? `Your order is ready and on its way to room ${order.room}.`
            : order.serviceMode === "Table"
              ? `Your order is ready and on its way to table ${order.tableNumber}.`
              : "Your order is Ready to Collect. Show token at the counter."}
        </p>
      )}
      <div className="timeline">
        {steps.map((status, i) => (
          <div className={`timeline-step ${i <= index ? "done" : ""}`} key={status}>
            {i < index || index === last ? <CheckCircle2 /> : i === index ? <LoaderCircle /> : <Circle />}
            <span>{status === "Received" ? "Order received" : statusLabel(status, order.fulfilment, order.serviceMode)}</span>
          </div>
        ))}
      </div>
      <div className="order-item-list">
        {order.items.map((line) => (
          <div key={line.id}>
            {line.quantity} × {menu.find((i) => i.id === line.id)?.name}
          </div>
        ))}
        {order.deliveryFee > 0 && <div>Room delivery · ₹{order.deliveryFee}</div>}
      </div>
      <div className="order-total">
        <span>
          {order.payment.method === "UPI" ? "UPI" : "Pay at counter"} · <PaymentChip payment={order.payment} />
        </span>
        <strong>₹{order.total}</strong>
      </div>
      <PaymentAndReceipt order={order} />
      {order.status === "Collected" ? (
  <p className="estimate mt-4">
    <Clock size={13} />
    Collected{" "}
    {new Date(order.completedAt).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })}. Enjoy!
  </p>
) : order.status === "Delivered" ? (
  <p className="estimate mt-4">
    <Clock size={13} />
    Delivered{" "}
    {new Date(order.completedAt).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })}. Enjoy!
  </p>
) : order.status === "Ready" ? (
  <div className="wait-time-box is-ready" role="status">
    <div className="wait-time-heading">
      <Clock size={18} />
      Order ready!
    </div>
    <strong>
      {order.fulfilment === "Delivery" ? "On its way" : order.serviceMode === "Table" ? "On its way to your table" : "Ready to collect"}
    </strong>
    <small>
      {order.fulfilment === "Delivery"
        ? `Your order is on its way to room ${order.room}.`
        : order.serviceMode === "Table"
          ? `Your order is being delivered to table ${order.tableNumber}.`
          : "Show your canteen token at the counter."}
    </small>
  </div>
) : (
  <div className="wait-time-box" role="status">
    <div className="wait-time-heading">
      <Clock size={18} />
      Estimated waiting time
    </div>

    <strong>
      {typeof order.estimatedWaitMinutes === "number"
        ? `~${order.estimatedWaitMinutes} minutes`
        : "Calculating..."}
    </strong>

    <small>
      Automatically updates as the kitchen queue changes.
    </small>
  </div>
)}
      <p className="text-muted-foreground text-[10px] mt-3">
        {order.fulfilment === "Delivery" ? (
          <>
            Room delivery ? <span className="room-chip">Room {order.room}</span>
          </>
        ) : order.serviceMode === "Table" ? (
          <span className="room-chip">Table {order.tableNumber}</span>
        ) : (
          "Main Campus Canteen ? Pickup counter"
        )}
      </p>
    </article>
  );
}

export function OrdersPage() {
  const { state, loaded } = useCampus();
  const orders = state.orders.filter((order) => order.mine);

  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState<"All" | "Active" | "Completed">("All");

  const isCompleted = (status: Status) =>
    status === "Collected" || status === "Delivered";

  const activeCount = orders.filter((order) => !isCompleted(order.status)).length;
  const completedCount = orders.length - activeCount;

  const query = searchQuery.trim().toLowerCase();

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      !query ||
      (order.orderId ?? "").toLowerCase().includes(query) ||
      String(order.token).includes(query);

    const matchesFilter =
      filter === "All" ||
      (filter === "Active" && !isCompleted(order.status)) ||
      (filter === "Completed" && isCompleted(order.status));

    return matchesSearch && matchesFilter;
  });

  return (
    <main className="page-width content-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow mb-2">LESS WAITING, MORE LIVING</div>
          <h1>
            My <span className="text-primary">orders.</span>
          </h1>
          <p>Your complete CampusCravings order history.</p>
        </div>

        <Button variant="outline" asChild>
          <Link to="/menu">
            Order again <ArrowRight />
          </Link>
        </Button>
      </div>

      {!loaded ? (
        <p className="text-muted-foreground">Loading your orders...</p>
      ) : (
        <>
          <section className="orders-overview">
            <div className="orders-overview-card">
              <span className="orders-overview-label">Total Orders</span>
              <strong className="orders-overview-value">{orders.length}</strong>
            </div>

            <div className="orders-overview-card">
              <span className="orders-overview-label">Active Orders</span>
              <strong className="orders-overview-value">{activeCount}</strong>
            </div>

            <div className="orders-overview-card">
              <span className="orders-overview-label">Completed</span>
              <strong className="orders-overview-value">{completedCount}</strong>
            </div>
          </section>

          <section className="orders-toolbar">
            <div className="orders-search-wrap">
              <label className="sr-only" htmlFor="order-search">
                Search orders by Order ID or token
              </label>
              <input
                id="order-search"
                type="search"
                className="orders-search"
                placeholder="Search by Order ID or token..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </div>

            <div className="orders-filter-group" aria-label="Filter orders">
              {(["All", "Active", "Completed"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={`orders-filter-button ${filter === option ? "is-active" : ""}`}
                  aria-pressed={filter === option}
                  onClick={() => setFilter(option)}
                >
                  {option === "All"
                    ? "All Orders"
                    : option === "Active"
                      ? "Active"
                      : "Completed"}
                </button>
              ))}
            </div>
          </section>

          {filteredOrders.length > 0 ? (
            <div className="order-list">
              {filteredOrders.map((order) => (
                <div className="order-history-entry" key={order.token}>
                  <div className="order-history-date">
                    {new Date(order.createdAt).toLocaleString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                  <OrderCard order={order} />
                </div>
              ))}
            </div>
          ) : (
            <div className="orders-filter-empty">
              <ShoppingBag />
              <h2>
                {orders.length === 0
                  ? "Your next break starts here."
                  : "No matching orders found."}
              </h2>
              <p>
                {orders.length === 0
                  ? "You haven't placed any orders yet."
                  : "Try another Order ID or change your filters."}
              </p>

              {orders.length === 0 ? (
                <Button asChild>
                  <Link to="/menu">
                    Explore menu <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearchQuery("");
                    setFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}

