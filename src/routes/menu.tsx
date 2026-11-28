import { createFileRoute } from "@tanstack/react-router";
import { CampusMenu } from "@/components/campus-menu";
export const Route = createFileRoute("/menu")({
  head: () => ({
    meta: [
      { title: "Menu — CampusCravings" },
      {
        name: "description",
        content:
          "Browse campus favourites, from burgers and dosa to chai. Add fresh food to your pickup order.",
      },
      { property: "og:title", content: "The CampusCravings Menu" },
      {
        property: "og:description",
        content: "Freshly made campus favourites, ready for your next break.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MenuPage,
});
function MenuPage() {
  return (
    <main className="max-sm:mt-[43px]">
      <CampusMenu />
    </main>
  );
}
