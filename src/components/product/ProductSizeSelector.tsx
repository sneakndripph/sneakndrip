"use client";

import { useState, useEffect, type Dispatch, type SetStateAction } from "react";
import { Bell, BellRing, ChevronDown } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Product } from "@/lib/types";
import { isOneSize } from "@/lib/utils";
import { sizeLabel } from "@/lib/sizes";

export default function ProductSizeSelector({
  product,
  selectedSize,
  setSelectedSize,
  setQuantity,
  onOpenSizeGuide,
}: {
  product: Product;
  selectedSize: string | null;
  setSelectedSize: Dispatch<SetStateAction<string | null>>;
  setQuantity: Dispatch<SetStateAction<number>>;
  onOpenSizeGuide: () => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [notifySize, setNotifySize] = useState<string | null>(null);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifiedSizes, setNotifiedSizes] = useState<Set<string>>(new Set());

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => {
      if (data.user?.email) setNotifyEmail(data.user.email);
    });
  }, []);

  async function handleNotify(e: React.FormEvent) {
    e.preventDefault();
    if (!notifyEmail.trim() || !notifySize) return;
    await fetch("/api/restock-notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: product.id, size: notifySize, email: notifyEmail }),
    });
    setNotifiedSizes(prev => new Set(prev).add(notifySize!));
    setNotifySize(null);
  }

  function renderSizeButton(s: Product["sizes"][number]) {
    const outOfStock = s.stock === 0;
    const isSelected = selectedSize === s.size;
    const isNotify = notifySize === s.size;
    const isNotified = notifiedSizes.has(s.size);
    return (
      <button
        key={s.size}
        onClick={() => {
          if (outOfStock && !isNotified) { setNotifySize(isNotify ? null : s.size); }
          else if (!outOfStock) { setSelectedSize(s.size); setQuantity(1); setNotifySize(null); }
        }}
        aria-label={outOfStock ? `${s.size}, sold out` : s.size}
        className={`relative px-3 py-2.5 border rounded-full text-body-sm whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${
          isSelected ? "border-ink bg-ink text-paper"
          : isNotify || isNotified ? "border-ink text-ink"
          : "border-line text-ink hover:border-ink"
        } ${outOfStock && !isNotified ? "text-ink-3 border-line/60 line-through decoration-ink-3" : ""}`}
      >
        <span>{sizeLabel(s.size, product.brand, product.gender)}</span>
        {outOfStock && (
          isNotified
            ? <BellRing className="w-3 h-3 shrink-0" />
            : <Bell className="w-3 h-3 shrink-0" />
        )}
      </button>
    );
  }

  // Sizes stay in order; sold-out ones sit in place, struck through (tap for a restock alert).
  function renderGrid() {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {product.sizes.map(renderSizeButton)}
      </div>
    );
  }

  function renderNotifyForm() {
    return (
      <>
        {notifySize && product.sizes.find(s => s.size === notifySize)?.stock === 0 && (
          <div className="mt-3 p-4 bg-paper-2 border border-line rounded-md">
            <p className="text-body-sm font-medium mb-2 flex items-center gap-1.5 text-ink">
              <Bell className="w-3.5 h-3.5" />
              Notify me when {notifySize} is back in stock
            </p>
            <form onSubmit={handleNotify} className="flex gap-2">
              <input
                type="email"
                value={notifyEmail}
                onChange={e => setNotifyEmail(e.target.value)}
                placeholder="your@email.com"
                required
                className="flex-1 px-3 py-2 text-body-sm rounded-md bg-paper border border-line text-ink focus:outline-2 focus:outline-ink focus:outline-offset-1"
              />
              <button type="submit" className="px-4 py-2 text-micro font-medium rounded-md whitespace-nowrap bg-ink text-paper hover:bg-ink-2 transition-colors">
                Notify me
              </button>
            </form>
          </div>
        )}
        {notifiedSizes.size > 0 && (
          <p className="mt-2 text-micro flex items-center gap-1.5 text-ink-3">
            <BellRing className="w-3 h-3" />
            Watching: {Array.from(notifiedSizes).join(", ")} — we&apos;ll email you when they&apos;re back.
          </p>
        )}
        {product.sizes.find(sz => sz.size === selectedSize)?.stock === 1 && (
          <p className="mt-3 text-micro text-state-error">Max 1 per order</p>
        )}
      </>
    );
  }

  // One Size items (bags, most accessories): no picker or size guide, just the single
  // pre-selected chip, which still offers "notify me" when it's out of stock.
  if (isOneSize(product)) {
    return <div className="mb-6">{renderGrid()}{renderNotifyForm()}</div>;
  }

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <p className="text-eyebrow text-ink-3">Select size</p>
        <button type="button" onClick={onOpenSizeGuide} className="text-micro text-ink-3 underline hover:text-ink transition-colors">
          Size guide
        </button>
      </div>

      {/* Mobile trigger */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="lg:hidden w-full flex items-center justify-between border border-line rounded-md px-4 py-3 text-body-sm text-ink hover:border-ink transition-colors"
      >
        {selectedSize ? `Size ${selectedSize}` : "Select size"}
        <ChevronDown className="w-4 h-4 text-ink-3" />
      </button>

      {/* Desktop inline */}
      <div className="hidden lg:block">
        {renderGrid()}
        {renderNotifyForm()}
      </div>

      {/* Mobile bottom sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/50" onClick={() => setSheetOpen(false)} />
          <div className="fixed inset-x-0 bottom-0 bg-paper rounded-t-xl p-6 pb-8 shadow-xl max-h-[80vh] overflow-y-auto">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />
            <p className="text-body font-display font-medium text-ink mb-4">Select size</p>
            {renderGrid()}
            {renderNotifyForm()}
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="mt-6 w-full bg-ink text-paper py-3 rounded-md text-body-sm font-medium hover:bg-ink-2 transition-colors"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
