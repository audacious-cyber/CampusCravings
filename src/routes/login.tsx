import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, ChefHat, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCampus } from "@/components/campus-provider";
import { demoCredentials, homeFor, type Role } from "@/lib/campus-model";
const logo = "/images/campuscravings-logo.png";
export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — CampusCravings" },
      {
        name: "description",
        content: "Sign in to CampusCravings as a student to order, or as canteen staff to serve.",
      },
      { property: "og:title", content: "Sign in — CampusCravings" },
      { property: "og:description", content: "Student and canteen staff sign-in." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Login,
});
function Login() {
  const { signIn } = useCampus();
  const navigate = useNavigate();
  const [portal, setPortal] = useState<Role>("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const demo = demoCredentials.find((c) => c.role === portal);
  return (
    <main className="login-page">
      <div className="login-card">
        <img src={logo} alt="CampusCravings" className="brand-logo-full" />
        <div className="login-tabs" role="tablist">
          {(["student", "staff"] as const).map((r) => (
            <button
              key={r}
              type="button"
              role="tab"
              aria-selected={portal === r}
              className={portal === r ? "active" : ""}
              onClick={() => {
                setPortal(r);
                setError("");
              }}
            >
              {r === "student" ? (
                <GraduationCap size={14} className="inline mr-1" />
              ) : (
                <ChefHat size={14} className="inline mr-1" />
              )}
              {r === "student" ? "Student" : "Canteen Staff"}
            </button>
          ))}
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const session = await signIn(email, password, portal);
              if (!session) {
                setError(`That email and password don't match a ${portal === "staff" ? "staff" : "student"} account.`);
                return;
              }
              await navigate({ to: homeFor(session.role), replace: true });
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not sign in. Check that the local backend is running.");
            }
          }}
        >
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && (
            <p role="alert" className="text-destructive text-xs mt-3">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full h-11 mt-5">
            Sign in as {portal === "staff" ? "staff" : "student"} <ArrowRight />
          </Button>
        </form>
        {demo && (
          <div className="pay-panel">
            <strong>Demo account</strong>
            <p className="text-[11px] text-muted-foreground mt-1">
              {demo.email} · {demo.password}
            </p>
            <Button
              size="sm"
              variant="outline"
              className="mt-2"
              onClick={() => {
                setEmail(demo.email);
                setPassword(demo.password);
              }}
            >
              Fill demo login
            </Button>
          </div>
        )}
        {import.meta.env.VITE_PUBLIC_DEMO_MODE === "true" && (
          <div className="pay-panel">
            <strong>Public demo ? fictional data only</strong>
            <p className="text-[11px] text-muted-foreground mt-1">
              All visitors share these demo accounts and orders. Orders and staff changes are visible to other visitors and may be reset. Use fictional room and table labels. Do not enter personal information.
            </p>
          </div>
        )}
        <p className="checkout-note">
          Demo credentials are checked by the local backend. This project is for a supervised local demonstration.
        </p>
      </div>
    </main>
  );
}
