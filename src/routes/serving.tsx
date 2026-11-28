import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { UtensilsCrossed, Maximize, Minimize, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCampus } from "@/components/campus-provider";
export const Route = createFileRoute("/serving")({
  head: () => ({
    meta: [
      { title: "Now Serving — CampusCravings" },
      {
        name: "description",
        content:
          "See ready-to-collect CampusCravings pickup tokens on the canteen serving display.",
      },
      { property: "og:title", content: "Now Serving — CampusCravings" },
      { property: "og:description", content: "Your order is ready. Please collect it." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Serving,
});
function Serving() {
  const { servingOrders, loaded } = useCampus();
  const [full, setFull] = useState(false);
  const [error, setError] = useState("");
  const ready = servingOrders.filter((o) => o.status === "Ready" && o.fulfilment === "Pickup").sort((a, b) => b.token - a.token);
  const current = ready[0];
  return (
    <main className="serving-page" onDoubleClick={() => {}}>
      <div className="serving-top">
        <UtensilsCrossed size={18} />
        MAIN CAMPUS CANTEEN <span className="status-dot" />
      </div>
      <h1>NOW SERVING</h1>
      {!loaded ? (
        <div className="serving-token">···</div>
      ) : current ? (
        <>
          <div className="serving-token">#{current.token}</div>
          <p className="serving-message">Your order is ready. Please collect it.</p>
          <p className="ready-label">READY TO COLLECT</p>
          <div className="ready-tokens">
            {ready.map((o) => (
              <div className="ready-token" key={o.token}>
                #{o.token}
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="serving-token">
            <Clock className="mx-auto my-16 size-24" />
          </div>
          <p className="serving-message">Good food is on its way.</p>
          <p className="text-muted-foreground mt-4">Your token will appear here when it's ready.</p>
        </>
      )}
      <div className="serving-bottom">
        <span>Keep your token handy. Enjoy your break.</span>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            try {
              if (document.fullscreenElement) {
                await document.exitFullscreen();
                setFull(false);
              } else {
                const el = document.querySelector(".serving-page");
                if (el instanceof HTMLElement) {
                  await el.requestFullscreen();
                  setFull(true);
                }
              }
            } catch {
              setError("Full-screen mode is not available in this preview.");
            }
          }}
        >
          {full ? <Minimize /> : <Maximize />}
          {full ? "Exit full screen" : "Full screen"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-muted-foreground text-xs mt-4">
          {error}
        </p>
      )}
      <p className="text-muted-foreground text-[9px] mt-8">
        Demo display · Same-browser updates only
      </p>
    </main>
  );
}
