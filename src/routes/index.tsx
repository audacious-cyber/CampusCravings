import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Clock, Ticket, Utensils, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampusMenu } from "@/components/campus-menu";
const hero = "/images/campus-hero.webp";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CampusCravings — Skip the Queue. Own Your Break." },
      {
        name: "description",
        content:
          "Fresh campus favourites, ordered ahead. Explore the CampusCravings menu and collect your food with a digital pickup token.",
      },
      { property: "og:title", content: "CampusCravings — Your cravings. Your schedule." },
      {
        property: "og:description",
        content: "Order ahead, skip the queue and own your campus break.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});
function Home() {
  return (
    <main>
      <section className="hero">
        <img
          className="hero-photo"
          src={hero}
          alt="Fresh vegetarian burger, golden fries and iced coffee on a charcoal table"
        />
        <div className="page-width hero-content">
          <div className="eyebrow">YOUR BREAK. UPGRADED.</div>
          <h1>
            Your cravings.
            <br />
            Your schedule.
            <br />
            <em>Your call.</em>
          </h1>
          <p className="hero-copy">
            Order ahead, skip the queue and enjoy
            <br className="hidden sm:block" /> your campus break.
          </p>
          <div className="hero-actions">
            <Button asChild>
              <Link to="/menu">
                ORDER NOW <ArrowUpRight />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/menu">EXPLORE MENU</Link>
            </Button>
          </div>
          <div className="hero-footnote">
            <Leaf size={13} />
            Freshly made. Campus priced. Zero queue.
          </div>
        </div>
        <div className="hero-sticker">
          LESS QUEUE.
          <strong>
            MORE
            <br />
            YOU.
          </strong>
          EST. 2026
        </div>
      </section>
      <section className="benefits">
        <div className="page-width benefits-inner">
          <div className="benefit">
            <Clock />
            <div>
              <strong>Your time is yours.</strong>
              <p>Order ahead. Skip the wait.</p>
            </div>
          </div>
          <div className="benefit">
            <Ticket />
            <div>
              <strong>One order. One token.</strong>
              <p>No crowds. Just your pickup number.</p>
            </div>
          </div>
          <div className="benefit">
            <Utensils />
            <div>
              <strong>Good food. Great breaks.</strong>
              <p>Fresh favourites at campus prices.</p>
            </div>
          </div>
        </div>
      </section>
      <CampusMenu />
    </main>
  );
}
