import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, MapPin, Wallet, ShoppingBag, Smartphone, MessageCircle, DoorOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCampus } from "@/components/campus-provider";
import { CartLines } from "@/components/campus-shell";
import {
  DELIVERY_FEE,
  deliveryFeeFor,
  isAvailable,
  normalizeIndianPhone,
  priceOf,
  totalFor,
  type Fulfilment,
  type PaymentMethod,
} from "@/lib/campus-model";
export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — CampusCravings" },
      {
        name: "description",
        content: "Review your campus food order, choose counter pickup or room delivery, and pay by UPI or at the counter.",
      },
      { property: "og:title", content: "Checkout — CampusCravings" },
      { property: "og:description", content: "Your next campus break is one order away." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Checkout,
});
function Checkout() {
  const { cart, name, setName, submit, loaded, state } = useCampus();
  const navigate = useNavigate();
  const publicDemo = import.meta.env.VITE_PUBLIC_DEMO_MODE === "true";
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("Counter");
  const [whatsapp, setWhatsapp] = useState("");
  const [consent, setConsent] = useState(false);
  const [fulfilment, setFulfilment] = useState<Fulfilment>("Pickup");
  const [room, setRoom] = useState("");
  const [serviceMode, setServiceMode] = useState<"Counter" | "Table">("Counter");
const [tableNumber, setTableNumber] = useState("");
  const subtotal = totalFor(cart, state.inventory);
  const originalSubtotal = cart.reduce(
  (sum, line) =>
    sum +
    (line.originalPrice ??
      line.price ??
      priceOf(line.id, state.inventory)) *
      line.quantity,
  0,
);

const smartSwapSavings = originalSubtotal - subtotal;
  const fee = deliveryFeeFor(fulfilment);
  const outOfStock = cart.some((l) => !isAvailable(l.id, state.inventory));
  return (
    <main className="page-width content-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow mb-2">ALMOST BREAK TIME</div>
          <h1>
            Your order. <span className="text-primary">Sorted.</span>
          </h1>
          <p>Counter pickup or room delivery. Pay by UPI or at the counter.</p>
        </div>
      </div>
      {!cart.length ? (
        <div className="empty-state">
          <ShoppingBag />
          <h2>Your bag is empty.</h2>
          <p>Find something delicious first.</p>
          <Button asChild>
            <Link to="/menu">
              Explore menu <ArrowRight />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="checkout-layout">
          <section>
            <h2 className="text-lg mb-5">Order summary</h2>
            <div className="checkout-lines">
              <CartLines />
            </div>
            <Button variant="link" asChild className="px-0 mt-3">
              <Link to="/menu">+ Add more cravings</Link>
            </Button>
          </section>
          <form
            className="checkout-info"
            onSubmit={async (e) => {
              e.preventDefault();
              if (placing) return;
              if (outOfStock) {
                setError("An item in your bag is out of stock. Remove it to continue.");
                return;
              }
              if (fulfilment === "Delivery" && !room.trim()) {
                setError("Room Number is required for room delivery.");
                return;
              }
              if (fulfilment === "Pickup" && serviceMode === "Table" && !tableNumber.trim()) {
                setError("Enter your canteen table number.");
                return;
              }
              if (!publicDemo) {
                if (!normalizeIndianPhone(whatsapp)) {
                  setError("Enter a valid Indian WhatsApp number, e.g. +91 98765 43210.");
                  return;
                }
                if (!consent) {
                  setError("Please agree to receive your order confirmation on WhatsApp.");
                  return;
                }
              }
              setError("");
              setPlacing(true);
              try {
                await submit({
                  method: publicDemo ? "Counter" : method,
                  whatsapp: publicDemo ? "" : whatsapp,
                  consent: publicDemo ? false : consent,
                  fulfilment,
                  room,
                  serviceMode: fulfilment === "Pickup" ? serviceMode : "Counter",
                  tableNumber: fulfilment === "Pickup" && serviceMode === "Table"
                    ? tableNumber.trim()
                    : "",
                });
                await navigate({ to: "/orders" });
              } catch (err) {
                setError(
                  err instanceof Error
                    ? err.message
                    : "Could not place the order. Please try again.",
                );
                setPlacing(false);
              }
            }}
          >
            <h2>Pickup details</h2>
            <label htmlFor="student-name">Your name</label>
            <input
              id="student-name"
              required
              maxLength={60}
              value={publicDemo ? "Demo Student" : name}
              disabled={publicDemo}
              onChange={(e) => setName(e.target.value)}
            />
            <fieldset className="pay-methods">
              <legend>Fulfilment</legend>
              <label className={`pay-option ${fulfilment === "Pickup" ? "selected" : ""}`}>
                <input type="radio" name="fulfilment" checked={fulfilment === "Pickup"} onChange={() => setFulfilment("Pickup")} />
                <MapPin size={19} />
                <div>
                  Counter pickup · ₹0
                  <p>Main Campus Canteen · Collect with your token</p>
                </div>
              </label>
              <label className={`pay-option ${fulfilment === "Delivery" ? "selected" : ""}`}>
                <input type="radio" name="fulfilment" checked={fulfilment === "Delivery"} onChange={() => setFulfilment("Delivery")} />
                <DoorOpen size={19} />
                <div>
                  Room delivery · ₹{DELIVERY_FEE}
                  <p>Flat ₹{DELIVERY_FEE} per order · Brought to your room</p>
                </div>
              </label>
            </fieldset>

            {fulfilment === "Pickup" && (
              <fieldset className="pay-methods">
                <legend>Pickup preference</legend>

                <label className={`pay-option ${serviceMode === "Counter" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="serviceMode"
                    checked={serviceMode === "Counter"}
                    onChange={() => setServiceMode("Counter")}
                  />
                  <ShoppingBag size={19} />
                  <div>
                    Collect at counter
                    <p>Pick up your order using your token</p>
                  </div>
                </label>

                <label className={`pay-option ${serviceMode === "Table" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="serviceMode"
                    checked={serviceMode === "Table"}
                    onChange={() => setServiceMode("Table")}
                  />
                  <MapPin size={19} />
                  <div>
                    Serve at my table
                    <p>We'll bring your order to your canteen table</p>
                  </div>
                </label>
              </fieldset>
            )}

            {fulfilment === "Pickup" && serviceMode === "Table" && (
              <>
                <label htmlFor="table-number">Table Number</label>
                <input
                  id="table-number"
                  required
                  maxLength={12}
                  placeholder="e.g. T-05"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                />
              </>
            )}

            {fulfilment === "Delivery" && (
              <>
                <label htmlFor="room">Room Number</label>
                <input id="room" required maxLength={30} placeholder="e.g. B-214" value={room} onChange={(e) => setRoom(e.target.value)} />
              </>
            )}
            <p className="text-[11px] text-muted-foreground mb-3">Estimated wait: 10–15 minutes · Demo estimate</p>
            {!publicDemo && (
              <>
                <label htmlFor="whatsapp">WhatsApp Number</label>
                <input
                  id="whatsapp"
                  type="tel"
                  required
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+91 XXXXX XXXXX"
                  maxLength={16}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                />
                <label className="consent-check">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                  />
                  <span>I agree to receive my order confirmation and e-receipt on WhatsApp.</span>
                </label>
              </>
            )}
            <fieldset className="pay-methods">
              <legend>Payment method</legend>
              {!publicDemo && (
              <label className={`pay-option ${method === "UPI" ? "selected" : ""}`}>
                <input
                  type="radio"
                  name="payment"
                  checked={method === "UPI"}
                  onChange={() => setMethod("UPI")}
                />
                <Smartphone size={19} />
                <div>
                  Pay through UPI
                  <p>Scan the QR after placing · Stays pending until staff verify</p>
                </div>
              </label>
              )}
              <label className={`pay-option ${method === "Counter" ? "selected" : ""}`}>
                <input
                  type="radio"
                  name="payment"
                  checked={method === "Counter"}
                  onChange={() => setMethod("Counter")}
                />
                <Wallet size={19} />
                <div>
                  Pay at counter
                  <p>No online payment · Pay at the counter</p>
                </div>
              </label>
            </fieldset>
            <p className="demo-note">
              <MessageCircle size={13} /> Public demo: fictional orders only. WhatsApp and online payments are disabled. Do not enter personal information.
            </p>
            <div className="totals">
              <div className="totals">
  <div>
    <span>Original subtotal</span>
    <span>₹{originalSubtotal}</span>
  </div>

  {smartSwapSavings > 0 && (
    <div className="text-success">
      <span>Smart Swap discount (20%)</span>
      <span>-₹{smartSwapSavings}</span>
    </div>
  )}

  <div>
    <span>Subtotal after discount</span>
    <span>₹{subtotal}</span>
  </div>

  <div>
    <span>{fulfilment === "Delivery" ? "Room Delivery" : "Counter pickup"}</span>
    {fee ? <span>₹{fee}</span> : <span className="text-success">Free</span>}
  </div>

  <div className="grand-total">
    <strong>Total amount</strong>
    <strong className="text-primary">₹{subtotal + fee}</strong>
  </div>
</div>
            </div>
            {error && (
              <p role="alert" className="text-destructive mb-3">
                {error}
              </p>
            )}
            <Button className="w-full h-12" type="submit" disabled={!loaded || placing || outOfStock}>
              {placing ? "Placing order…" : "Place Order"}
              <ArrowRight />
            </Button>
            <p className="checkout-note">A unique pickup token will be generated for your order.</p>
          </form>
        </div>
      )}
    </main>
  );
}
