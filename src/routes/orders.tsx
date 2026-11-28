import { createFileRoute } from "@tanstack/react-router";
import { OrdersPage } from "@/components/campus-orders";
export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "My Orders — CampusCravings" },
      {
        name: "description",
        content:
          "Track your CampusCravings order and see when your digital token is ready for pickup.",
      },
      { property: "og:title", content: "My Orders — CampusCravings" },
      { property: "og:description", content: "Your pickup tokens and live demo order status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrdersPage,
});
