"use client";

import type { RefObject, Dispatch, SetStateAction } from "react";
import type { Product, Review } from "@/lib/types";
import ProductReviews from "./ProductReviews";
import ProductCard from "./ProductCard";
import { getSizeGuideData } from "@/lib/sizes";

const TABS = ["description", "sizing", "reviews", "related"] as const;
type Tab = (typeof TABS)[number];

export default function ProductTabs({
  containerRef,
  activeTab,
  setActiveTab,
  product,
  reviews,
  relatedProducts,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
  activeTab: Tab;
  setActiveTab: Dispatch<SetStateAction<Tab>>;
  product: Product;
  reviews: Review[];
  relatedProducts: Product[];
}) {
  const description = product.description?.trim();
  const sizeGuide = getSizeGuideData(product.brand);

  return (
    <div ref={containerRef} className="mt-6 scroll-mt-24">
      <div className="flex gap-0 overflow-x-auto border-b border-line">
        {/* The shoe size chart only applies to sneakers. */}
        {TABS.filter(t => t !== "sizing" || (product.category ?? "sneakers") === "sneakers").map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-3 -mb-px text-body-sm font-medium whitespace-nowrap transition-colors border-b-2 ${
              activeTab === tab ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink"
            }`}
          >
            {tab === "reviews" ? `Reviews (${reviews.length})` : tab === "sizing" ? "Sizing" : tab === "related" ? "Related" : "Description"}
          </button>
        ))}
      </div>
      <div className="py-5 text-body-sm leading-relaxed text-ink-2">
        {activeTab === "description" && (
          <p className="whitespace-pre-line">{description || "No description available."}</p>
        )}
        {activeTab === "sizing" && (
          <div>
            <p className="text-micro mb-3 text-ink-3">{sizeGuide.label} · All sizes in US (men&apos;s)</p>
            {sizeGuide.note && <p className="text-micro mb-4 text-ink-3">{sizeGuide.note}</p>}
            <div className="overflow-x-auto rounded-md border border-line">
              <table className="w-full text-micro">
                <thead>
                  <tr className="bg-paper-2">
                    {["US", "EU", "UK", "CM"].map(h => (
                      <th key={h} className="px-3 py-2.5 text-left font-medium uppercase tracking-wider text-ink-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sizeGuide.rows.map((row, i) => (
                    <tr key={row[0]} className={`border-t border-line ${i % 2 === 0 ? "bg-paper" : "bg-paper-2"}`}>
                      {row.map((cell, j) => (
                        <td key={j} className={`px-3 py-2.5 ${j === 0 ? "text-ink font-medium" : "text-ink-2"}`}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {activeTab === "reviews" && <ProductReviews reviews={reviews} />}
        {activeTab === "related" && (
          relatedProducts.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {relatedProducts.map(p => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <p>No related products to show right now.</p>
          )
        )}
      </div>
    </div>
  );
}
