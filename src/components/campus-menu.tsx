import { useState } from "react";
import { Search, Plus, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories, isAvailable, menu, priceOf } from "@/lib/campus-model";
import { useCampus } from "./campus-provider";
import { Quantity } from "./campus-shell";
export function CampusMenu() {
  const [category, setCategory] = useState("All Items");
  const [search, setSearch] = useState("");
  const [swapFeedback, setSwapFeedback] = useState("");
  const { cart, changeQuantity, loaded, state, addSmartSwap } = useCampus();
  const filtered = menu.filter(
    (i) =>
      (category === "All Items" || i.category === category) &&
      (i.name + " " + i.description).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section className="menu-section page-width">
      <div className="section-top">
        <div>
          <div className="eyebrow mb-3">FRESH FROM THE CANTEEN</div>
          <h2 className="section-title">
            What's your <span>craving?</span>
          </h2>
          <p className="section-subtitle">Campus favourites. Made fresh. Ready when you are.</p>
        </div>
        <div className="open-note">
          <span className="status-dot" /> Canteen is open
        </div>
      </div>
      <div className="menu-controls">
        <div className="category-tabs" aria-label="Menu categories">
          {categories.map((c) => (
            <Button
              key={c}
              variant={category === c ? "default" : "outline"}
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
            >
              {c}
            </Button>
          ))}
        </div>
        <div className="search-wrap">
          <Search />
          <input
            aria-label="Search menu"
            placeholder="Find your favourite..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className="food-grid">
        {filtered.map((item) => {
          const quantity = cart.find((line) => line.id === item.id)?.quantity ?? 0;
          const inStock = isAvailable(item.id, state.inventory);
          const recommendations = !inStock
  ? menu
      .filter(
        (candidate) =>
          candidate.id !== item.id &&
          isAvailable(candidate.id, state.inventory) &&
          !cart.some((line) => line.id === candidate.id),
      )
      .sort((a, b) => {
        const categoryA = a.category === item.category ? 0 : 1;
        const categoryB = b.category === item.category ? 0 : 1;

        return (
          categoryA - categoryB ||
          Math.abs(priceOf(a.id, state.inventory) - priceOf(item.id, state.inventory)) -
            Math.abs(priceOf(b.id, state.inventory) - priceOf(item.id, state.inventory))
        );
      })
      .slice(0, 2)
  : [];
          return (
            <article className={`food-card ${inStock ? "" : "sold-out"}`} key={item.id}>
              <div className="food-image">
                <img src={item.image} alt={item.name} loading="lazy" />
                <span className="food-tag">{item.tag}</span>
                {!inStock && <span className="stock-badge">Out of Stock</span>}
              </div>
              <div className="food-details">
                <h3>{item.name}</h3>
                <p>{item.description}</p>
                <div className="food-bottom">
                  <span className="price">₹{priceOf(item.id, state.inventory)}</span>
                  {!inStock ? (
                    <Button variant="outline" className="add-button" disabled aria-label={`${item.name} is out of stock`}>
                      Out of stock
                    </Button>
                  ) : quantity ? (
                    <Quantity id={item.id} quantity={quantity} />
                  ) : (
                    <Button
                      variant="outline"
                      className="add-button"
                      disabled={!loaded}
                      aria-label={`Add ${item.name} to cart`}
                      onClick={() => changeQuantity(item.id, 1)}
                    >
                      <Plus /> Add to cart
                    </Button>
                  )}
                </div>
                <div className="available">
                  <Leaf size={10} className="text-success" />
                  Vegetarian <span>·</span>
                  {inStock ? (
                    <>
                      <span className="status-dot" /> Available
                    </>
                  ) : (
                    <span className="text-destructive">Unavailable right now</span>
                  )}
                </div>

                {!inStock && recommendations.length > 0 && (
                  <div className="smart-swap-panel">
                    <div className="smart-swap-heading">
                      <strong>✨ Smart Swap Deals</strong>
                      <span>20% OFF</span>
                    </div>

                    <p>
                      {item.name} is unavailable. Enjoy one of these alternatives at 20% less!
                    </p>

                    {recommendations.map((alternative) => {
                      const originalPrice = priceOf(alternative.id, state.inventory);
                      const discountedPrice = Math.round(originalPrice * 0.8);
                      const savings = originalPrice - discountedPrice;

                      return (
                        <div className="smart-swap-option" key={alternative.id}>
                          <div className="smart-swap-info">
                            <strong>{alternative.name}</strong>
                            <div className="smart-swap-prices">
                              <span className="smart-swap-original">
                                ₹{originalPrice}
                              </span>
                              <strong>₹{discountedPrice}</strong>
                            </div>
                            <small>You save ₹{savings}</small>
                          </div>

                          <Button
  type="button"
  size="sm"
  onClick={() => {
    setSwapFeedback("Button clicked! Checking Smart Swap offer...");

    try {
      const added = addSmartSwap(alternative.id, item.id);

      setSwapFeedback(
        added
          ? `${alternative.name} successfully added at 20% off!`
          : "Offer rejected. Check availability and login status.",
      );
    } catch (error) {
      setSwapFeedback(
        `Smart Swap error: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }}
>
  <Plus size={14} />
  Add deal
</Button>
                        </div>
                      );
                    })}
                    {swapFeedback && (
  <p role="status" className="text-success text-xs mt-2">
    {swapFeedback}
  </p>
)}
                  </div>
                )}

              </div>
            </article>
          );
        })}
        {!filtered.length && (
          <div className="empty-state">
            <Search />
            <h2>No cravings found</h2>
            <p>Try another search or category.</p>
            <Button
              variant="outline"
              onClick={() => {
                setSearch("");
                setCategory("All Items");
              }}
            >
              Clear filters
            </Button>
          </div>
        )}
      </div>
      <p className="text-muted-foreground text-[9px] mt-5">
        Demo menu · Prices shown are demonstration prices.
      </p>
    </section>
  );
}
