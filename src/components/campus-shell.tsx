import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
const logo = "/images/campuscravings-logo.png";
import {
  ArrowRight,
  ChefHat,
  GraduationCap,
  Monitor,
  ShoppingBag,
  LogOut,
  ShieldAlert,
  RotateCcw,
  ChevronDown,
  Trash2,
  Minus,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCampus } from "./campus-provider";
import { canAccess, homeFor, isAvailable, menu, priceOf, totalFor } from "@/lib/campus-model";
export function Quantity({ id, quantity }: { id: string; quantity: number }) {
  const { changeQuantity } = useCampus();
  return (
    <div className="quantity-control">
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Decrease ${menu.find((i) => i.id === id)?.name}`}
        onClick={() => changeQuantity(id, -1)}
      >
        <Minus />
      </Button>
      <span>{quantity}</span>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Increase ${menu.find((i) => i.id === id)?.name}`}
        onClick={() => changeQuantity(id, 1)}
      >
        <Plus />
      </Button>
    </div>
  );
}
export function CartLines() {
  const { cart, remove, state } = useCampus();
  return (
    <>
      {cart.map((line) => {
        const item = menu.find((i) => i.id === line.id);
        if (!item) return null;
        const originalUnitPrice =
  line.originalPrice ?? priceOf(item.id, state.inventory);

const currentUnitPrice =
  line.price ?? priceOf(item.id, state.inventory);

const savings =
  (originalUnitPrice - currentUnitPrice) * line.quantity;
        return (
          <div className="cart-line" key={line.id}>
            <img src={item.image} alt={item.name} />
            <div className="cart-line-info">
              <h3>{item.name}</h3>
              <p className="font-semibold">
  ₹{currentUnitPrice * line.quantity}

  {line.discountPercent === 20 && (
    <span className="ml-2 text-muted-foreground line-through text-xs">
      ₹{originalUnitPrice * line.quantity}
    </span>
  )}
</p>

{line.discountPercent === 20 && (
  <p className="text-success text-xs">
    Smart Swap: 20% OFF · You save ₹{savings}
  </p>
)}
              {!isAvailable(item.id, state.inventory) && (
                <p className="text-destructive text-[10px]">Out of stock — remove to continue</p>
              )}
            </div>
            <Quantity id={line.id} quantity={line.quantity} />
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Remove ${item.name}`}
              onClick={() => remove(line.id)}
            >
              <Trash2 className="text-muted-foreground" />
            </Button>
          </div>
        );
      })}
    </>
  );
}
export function CampusShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { cart, name, state, reset, error, session, loaded, signOut } = useCampus();
  const navigate = useNavigate();
  const [cartOpen, setCartOpen] = useState(false);
  const count = cart.length;
  const role = session?.role ?? null;
  const allowed = canAccess(role, path);
  // Frontend navigation guard; protected data and write operations are also checked by the local API.
  useEffect(() => {
    if (loaded && !session && !allowed) void navigate({ to: "/login", replace: true });
    if (loaded && session && path === "/login") void navigate({ to: homeFor(session.role), replace: true });
  }, [loaded, session, allowed, path, navigate]);
  const logout = async () => {
    signOut();
    await navigate({ to: "/login", replace: true });
  };
  return (
    <>
      <header className="site-header">
        <div className="page-width header-inner">
          <Link to={role === "staff" ? "/staff" : "/"} className="brand">
            <img src={logo} alt="CampusCravings" className="brand-logo" />
          </Link>
          <nav className="nav-links" aria-label="Main navigation">
            {role === "student" && (
              <>
                <Link to="/" className={path === "/" ? "active" : ""}>
                  Home
                </Link>
                <Link to="/menu" className={path === "/menu" ? "active" : ""}>
                  Menu
                </Link>
                <Link to="/orders" className={path === "/orders" ? "active" : ""}>
                  My Orders
                  {state.orders.some((o) => o.mine && o.status === "Ready" && o.fulfilment === "Pickup") ? " •" : ""}
                </Link>
              </>
            )}
            {role === "staff" && (
              <Link to="/staff" className={path === "/staff" ? "active" : ""}>
                <ChefHat size={14} className="inline mr-1" />
                Dashboard
              </Link>
            )}
            {role && (
              <Link to="/serving" className={path === "/serving" ? "active" : ""}>
                <Monitor size={14} className="inline mr-1" />
                Now Serving
              </Link>
            )}
          </nav>
          {session && (
            <div className="header-actions">
              {role === "student" && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Open cart, ${count} items`}
                    className="cart-button"
                    onClick={() => setCartOpen(true)}
                  >
                    <ShoppingBag size={19} />
                    {count > 0 && <span className="cart-count">{count}</span>}
                  </Button>
                  <div className="h-5 w-px bg-border" />
                </>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-2 px-1" aria-label="Account menu">
                    <span className="avatar">{name.slice(0, 2).toUpperCase()}</span>
                    <span className="profile-name text-xs">{name}</span>
                    <ChevronDown size={12} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem disabled>
                    {role === "staff" ? "Canteen staff" : "Student"} demo · {session.email}
                  </DropdownMenuItem>
                  {role === "student" && (
                    <DropdownMenuItem asChild>
                      <Link to="/orders">My orders</Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onSelect={() => {
                      if (window.confirm("Reset all demo orders and clear your cart?")) reset();
                    }}
                  >
                    <RotateCcw size={14} />
                    Reset demo data
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void logout()}>
                    <LogOut size={14} />
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>
      </header>
      <div className="role-bar">
        <div className="page-width role-inner">
          <span className="demo-label">
            <GraduationCap size={13} />
            LOCAL NETWORK · SQLITE BACKEND
          </span>
          <span className="text-[10px] text-muted-foreground">
            {session
              ? `Signed in as ${role === "staff" ? "Canteen Staff" : "Student"}`
              : "Sign in with a demo account"}
          </span>
        </div>
      </div>
      {error && (
        <div role="alert" className="storage-error">
          {error}
        </div>
      )}
      {!loaded ? (
        <main className="denied text-muted-foreground">Loading…</main>
      ) : allowed ? (
        children
      ) : session ? (
        <main className="denied">
          <ShieldAlert className="mx-auto mb-4 text-primary" size={36} />
          <h1 className="font-display text-4xl">Access denied</h1>
          <p className="text-muted-foreground mt-2">
            This page isn't available to {role === "staff" ? "canteen staff" : "students"}.
          </p>
          <Button asChild className="mt-6">
            <Link to={homeFor(session.role)}>Go to my dashboard</Link>
          </Button>
        </main>
      ) : (
        <main className="denied text-muted-foreground">Redirecting to sign in…</main>
      )}
      {path !== "/serving" && (
        <footer className="site-footer">
          <div className="page-width footer-inner">
            <div>
              <strong>Good food. Less waiting. More campus.</strong>
              <p className="mt-2">© 2026 CampusCravings</p>
            </div>
            <div className="footer-right">
              <span>Skip the Queue. Own Your Break.</span>
              <span className="text-xs text-accent">Made for campus life ↗</span>
            </div>
          </div>
        </footer>
      )}
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent className="cart-panel">
          <SheetTitle className="font-display text-3xl">
            Your cravings bag <span className="text-primary">({count})</span>
          </SheetTitle>
          <SheetDescription>Main Campus Canteen · Pickup or room delivery</SheetDescription>
          <div className="cart-panel-items">
            {count ? (
              <CartLines />
            ) : (
              <div className="empty-state">
                <ShoppingBag />
                <h2>A little hungry?</h2>
                <p>Your next favourite is on the menu.</p>
                <Button asChild onClick={() => setCartOpen(false)}>
                  <Link to="/menu">
                    Explore menu <ArrowRight />
                  </Link>
                </Button>
              </div>
            )}
          </div>
          {count > 0 && (
            <div className="cart-panel-footer">
              <div className="flex justify-between mb-5">
                <span>Total</span>
                <strong className="text-primary">₹{totalFor(cart, state.inventory)}</strong>
              </div>
              <Button asChild className="w-full h-11" onClick={() => setCartOpen(false)}>
                <Link to="/checkout">
                  Proceed to checkout <ArrowRight />
                </Link>
              </Button>
              <p className="checkout-note">Counter pickup free · Room delivery ₹20</p>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
