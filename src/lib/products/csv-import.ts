import { BRANDS, CATEGORIES } from "@/lib/constants";

/**
 * Inventory CSV import (/admin/products/import). One row per size, grouped into products
 * by SKU; Stock = pairs on hand in that size. Every column is required except Description.
 * Name, Gender, SKU, Size and Stock go on every row; the product columns (Category, Brand,
 * Colorway, Availability, SRP, Full Price, Cost Price) only need to appear once per SKU.
 * Gross/Net columns from older sheets are accepted but ignored.
 */

export type ImportField =
  | "name" | "sku" | "size" | "gender" | "cost" | "gross" | "net" | "brand" | "price"
  | "srp" | "stock" | "category" | "colorway" | "description" | "availability";
export type Gender = "Unisex" | "Men" | "Women" | "Kids";
export type Category = "sneakers" | "apparel" | "bags" | "accessories";
export type Availability = "on-hand" | "pre-order";

export const TEMPLATE_HEADERS = [
  "Category", "Name", "Brand", "Gender", "Colorway", "SKU", "Description", "Availability",
  "SRP", "Full Price", "Cost Price", "Size", "Stock",
];
/** Every template column is required except Description. */
export const REQUIRED_FIELDS: ImportField[] = [
  "category", "name", "brand", "gender", "colorway", "sku", "availability", "srp", "price", "cost", "size", "stock",
];
const FIELD_LABEL: Partial<Record<ImportField, string>> = {
  category: "Category", name: "Name", brand: "Brand", gender: "Gender", colorway: "Colorway", sku: "SKU",
  availability: "Availability", srp: "SRP", price: "Full Price", cost: "Cost Price", size: "Size", stock: "Stock",
};
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
/** Products per request to POST /api/admin/products/import. */
export const IMPORT_CHUNK_SIZE = 200;

const HEADER_ALIASES: Record<string, ImportField> = {
  "name": "name", "product": "name", "product name": "name", "item": "name",
  "sku": "sku", "style code": "sku", "style": "sku",
  "size": "size",
  "gender": "gender",
  "cost": "cost", "cost price": "cost",
  "gross": "gross", "sold price": "gross", "sold for": "gross",
  "net": "net", "profit": "net",
  "brand": "brand",
  "price": "price", "selling price": "price", "full price": "price", "full payment price": "price", "full payment": "price",
  "srp": "srp", "retail price": "srp",
  "stock": "stock", "qty": "stock", "quantity": "stock", "pairs": "stock",
  "category": "category",
  "colorway": "colorway", "colourway": "colorway", "color": "colorway", "colour": "colorway",
  "description": "description", "details": "description",
  "availability": "availability", "status": "availability",
};

const CATEGORY_ALIASES: Record<string, Category> = {
  "": "sneakers", "sneaker": "sneakers", "shoes": "sneakers", "shoe": "sneakers",
  "apparel": "apparel", "clothing": "apparel", "clothes": "apparel", "shirt": "apparel", "shirts": "apparel",
  "bag": "bags", "accessory": "accessories",
  ...Object.fromEntries(CATEGORIES.map(c => [c.value, c.value as Category])),
};

const AVAILABILITY_ALIASES: Record<string, Availability> = {
  "": "on-hand", "on hand": "on-hand", "onhand": "on-hand", "in stock": "on-hand", "available": "on-hand",
  "pre order": "pre-order", "preorder": "pre-order",
};

export function normalizeCategory(raw: string | undefined): Category | null {
  return CATEGORY_ALIASES[(raw ?? "").trim().toLowerCase()] ?? null;
}

export function normalizeAvailability(raw: string | undefined): Availability | null {
  return AVAILABILITY_ALIASES[(raw ?? "").trim().toLowerCase().replace(/[-_]/g, " ")] ?? null;
}

// Longest/most specific first: "Nike Air Jordan 1" is a Jordan, "Yeezy" is an Adidas.
const BRAND_ALIASES: [string, string][] = [
  ["nike air jordan", "Jordan"], ["air jordan", "Jordan"], ["jordan", "Jordan"],
  ["yeezy", "Adidas"], ["adidas", "Adidas"],
  ["new balance", "New Balance"], ["nb", "New Balance"],
  ["on running", "On Running"], ["on cloud", "On Running"],
  ["hoka one one", "Hoka"],
  ...BRANDS.map(b => [b.toLowerCase(), b] as [string, string]),
];

const GENDER_ALIASES: Record<string, Gender> = {
  "MEN": "Men", "MENS": "Men", "MAN": "Men", "M": "Men", "MALE": "Men",
  "WOMEN": "Women", "WOMENS": "Women", "WMNS": "Women", "W": "Women", "WOMAN": "Women", "FEMALE": "Women", "F": "Women",
  "KIDS": "Kids", "KID": "Kids", "K": "Kids", "GS": "Kids", "PS": "Kids", "TD": "Kids", "YOUTH": "Kids",
  "UNISEX": "Unisex", "U": "Unisex", "": "Unisex",
};

export function normalizeHeader(h: string): ImportField | null {
  const key = h.replace(/^﻿/, "").trim().toLowerCase().replace(/\s+/g, " ");
  return HEADER_ALIASES[key] ?? null;
}

/** "₱1,200.00" / "PHP 1200" / "1200" → 1200; blank → null; garbage → NaN. */
export function parseMoney(raw: string | undefined): number | null {
  const s = (raw ?? "").replace(/₱|php/gi, "").replace(/[,\s]/g, "");
  if (!s || s === "-") return null;
  return Number(s);
}

/** Bare numbers become "US 9.5" to match the store's size labels; anything else is kept. */
export function normalizeSize(raw: string): string {
  const s = raw.trim().replace(/\s+/g, " ");
  const m = s.match(/^(?:us\s*)?(\d+(?:\.\d+)?)$/i);
  return m ? `US ${Number(m[1])}` : s;
}

export function normalizeGender(raw: string | undefined): Gender | null {
  const key = (raw ?? "").trim().toUpperCase().replace(/['’.]/g, "");
  return GENDER_ALIASES[key] ?? null;
}

/** Canonical brand for a Brand cell (unknown brands are kept as typed). */
export function canonicalBrand(raw: string): string {
  const s = raw.trim();
  const hit = BRAND_ALIASES.find(([alias]) => alias === s.toLowerCase());
  return hit ? hit[1] : s;
}

/** Brand from the start of a product name, e.g. "Nike Dunk Low" → "Nike". */
export function detectBrand(name: string): string | null {
  const n = name.trim().toLowerCase();
  const hit = BRAND_ALIASES.find(([alias]) => n === alias || n.startsWith(alias + " "));
  return hit ? hit[1] : null;
}

export function toSlug(name: string, salt: string | number) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return `${base}-${Date.now().toString(36)}${String(salt)}`;
}

export type RowError = { row: number; message: string };

export type ImportGroup = {
  key: string;
  name: string;
  sku: string | null;
  gender: Gender;
  brand: string | null;
  brandSource: "column" | "detected" | null;
  price: number | null;
  priceSource: "column" | "sold" | null;
  /** SRP column; null = same as the price. */
  srp: number | null;
  category: Category;
  status: Availability;
  colorway: string | null;
  description: string | null;
  cost: number | null;
  costsVary: boolean;
  /** Every size seen, including fully sold ones (stock 0). */
  sizes: { size: string; stock: number }[];
  stock: number;
  soldRows: number;
  rows: number[];
  /** Blocking problems from the file itself (not fixable in the preview). */
  errors: string[];
};

export type ParseResult = {
  groups: ImportGroup[];
  rowErrors: RowError[];
  missingColumns: string[];
  unknownColumns: string[];
  totalRows: number;
  soldRows: number;
};

type RowAcc = {
  name: string; sku: string | null; gender: Gender; names: Set<string>; genders: Set<Gender>;
  brandCol: string | null; priceCol: number | null; lastSoldGross: number | null;
  srp: number | null; category: Category | null; status: Availability | null;
  colorway: string | null; description: string | null;
  unsoldCosts: number[]; allCosts: number[];
  sizes: Map<string, number>; soldRows: number; rows: number[];
};

/** Turns Papa Parse rows (header: true) into product groups + per-row errors. */
export function buildImport(headers: string[], records: Record<string, string>[]): ParseResult {
  const fieldFor = new Map<string, ImportField>();
  const unknownColumns: string[] = [];
  for (const h of headers) {
    const f = normalizeHeader(h);
    if (f) fieldFor.set(h, f); else if (h.trim()) unknownColumns.push(h);
  }
  const present = new Set(fieldFor.values());
  const missingColumns = REQUIRED_FIELDS.filter(f => !present.has(f)).map(f => FIELD_LABEL[f] ?? f);
  if (missingColumns.length) {
    return { groups: [], rowErrors: [], missingColumns, unknownColumns, totalRows: records.length, soldRows: 0 };
  }

  const rowErrors: RowError[] = [];
  const acc = new Map<string, RowAcc>();


  records.forEach((rec, i) => {
    const row = i + 2; // 1-based, after the header row
    const v: Partial<Record<ImportField, string>> = {};
    for (const [h, f] of fieldFor) v[f] = (rec[h] ?? "").trim();
    if (Object.values(v).every(x => !x)) return; // blank line

    const name = (v.name ?? "").replace(/\s+/g, " ");
    if (!name) { rowErrors.push({ row, message: "Missing Name" }); return; }
    // These decide which product and size a row belongs to, so every row needs them.
    for (const f of ["size", "sku", "gender", "stock"] as const) {
      if (!v[f]) { rowErrors.push({ row, message: `Missing ${FIELD_LABEL[f]} for "${name}"` }); return; }
    }
    const gender = normalizeGender(v.gender);
    if (!gender) { rowErrors.push({ row, message: `Unknown Gender "${v.gender}"` }); return; }
    const cost = parseMoney(v.cost), price = parseMoney(v.price), srp = parseMoney(v.srp);
    for (const [label, field, n] of [["Cost Price", "cost", cost], ["Full Price", "price", price], ["SRP", "srp", srp]] as const) {
      if (n !== null && (!Number.isFinite(n) || n < 0)) {
        rowErrors.push({ row, message: `Invalid ${label} "${v[field]}"` });
        return;
      }
    }
    const category = v.category ? normalizeCategory(v.category) : null;
    if (v.category && !category) { rowErrors.push({ row, message: `Unknown Category "${v.category}" (use Sneakers, Apparel, Bags or Accessories)` }); return; }
    const status = v.availability ? normalizeAvailability(v.availability) : null;
    if (v.availability && !status) { rowErrors.push({ row, message: `Unknown Availability "${v.availability}" (use On hand or Pre-order)` }); return; }
    const stockQty = Number((v.stock ?? "").replace(/[,\s]/g, ""));
    if (!Number.isInteger(stockQty) || stockQty < 0) { rowErrors.push({ row, message: `Invalid Stock "${v.stock}" for "${name}" size ${v.size}` }); return; }

    const sku = v.sku ? v.sku.toUpperCase() : null;
    const key = sku ? `sku:${sku}` : `name:${name.toLowerCase()}|${gender}`;
    let g = acc.get(key);
    if (!g) {
      g = {
        name, sku, gender, names: new Set(), genders: new Set(), brandCol: null, priceCol: null,
        lastSoldGross: null, unsoldCosts: [], allCosts: [], sizes: new Map(), soldRows: 0, rows: [],
        srp: null, category: null, status: null, colorway: null, description: null,
      };
      acc.set(key, g);
    }
    g.names.add(name.toLowerCase());
    g.genders.add(gender);
    g.rows.push(row);
    if (v.brand) g.brandCol = canonicalBrand(v.brand);
    if (price !== null) g.priceCol = price;
    if (srp !== null) g.srp = srp;
    if (category) g.category = category;
    if (status) g.status = status;
    if (v.colorway) g.colorway = v.colorway;
    if (v.description) g.description = v.description;
    if (cost !== null) g.allCosts.push(cost);

    // Stock is the pair count for this size (0 keeps the size, listed as sold out).
    const size = normalizeSize(v.size!); // checked non-empty above
    if (cost !== null) g.unsoldCosts.push(cost);
    g.sizes.set(size, (g.sizes.get(size) ?? 0) + stockQty);
  });

  const groups: ImportGroup[] = [...acc.entries()].map(([key, g]) => {
    const errors: string[] = [];
    if (g.names.size > 1) errors.push(`SKU ${g.sku} is used with ${g.names.size} different names`);
    if (g.genders.size > 1) errors.push(`SKU ${g.sku} is used with more than one gender`);
    // Product details are required once per SKU (any of its rows).
    const missing = ([
      ["Category", g.category], ["Brand", g.brandCol], ["Colorway", g.colorway], ["Availability", g.status],
      ["SRP", g.srp], ["Full Price", g.priceCol], ["Cost Price", g.allCosts.length ? 1 : null],
    ] as const).filter(([, val]) => val === null).map(([label]) => label);
    if (missing.length) errors.push(`Missing ${missing.join(", ")}`);

    const costs = g.unsoldCosts.length ? g.unsoldCosts : g.allCosts;
    const cost = costs.length ? Math.round(costs.reduce((a, b) => a + b, 0) / costs.length) : null;
    const costsVary = new Set(costs).size > 1;

    const detected = g.brandCol ? null : detectBrand(g.name);
    const brand = g.brandCol ?? detected;
    // Older sheets sometimes only have SRP: use it as the selling price.
    const price = g.priceCol ?? g.lastSoldGross ?? g.srp;

    const sizes = [...g.sizes.entries()]
      .map(([size, stock]) => ({ size, stock }))
      .sort((a, b) => sizeOrder(a.size) - sizeOrder(b.size) || a.size.localeCompare(b.size));

    return {
      key, name: g.name, sku: g.sku, gender: g.gender,
      brand, brandSource: g.brandCol ? "column" : detected ? "detected" : null,
      price, priceSource: g.priceCol !== null || g.srp !== null ? "column" : g.lastSoldGross !== null ? "sold" : null,
      srp: g.srp, category: g.category ?? "sneakers", status: g.status ?? "on-hand",
      colorway: g.colorway, description: g.description,
      cost, costsVary, sizes, stock: sizes.reduce((s, x) => s + x.stock, 0),
      soldRows: g.soldRows, rows: g.rows, errors,
    };
  });

  return { groups, rowErrors, missingColumns: [], unknownColumns, totalRows: records.length, soldRows: 0 };
}

function sizeOrder(size: string) {
  const m = size.match(/^US (\d+(?:\.\d+)?)$/);
  return m ? Number(m[1]) : 1000;
}

export function templateCSV() {
  const rows = [
    TEMPLATE_HEADERS,
    // One row per size. Product details only need to be on the first row of each SKU.
    ["Sneakers", "Nike Dunk Low Retro \"Panda\"", "Nike", "Men", "White/Black", "DD1391-100", "Brand new in box. 100% authentic.", "On hand", "6895", "5500", "4500", "9.5", "2"],
    ["", "Nike Dunk Low Retro \"Panda\"", "", "Men", "", "DD1391-100", "", "", "", "", "", "10", "1"],
    ["", "Nike Dunk Low Retro \"Panda\"", "", "Men", "", "DD1391-100", "", "", "", "", "", "10.5", "0"],
    ["Sneakers", "Adidas Samba OG \"Cloud White\"", "Adidas", "Women", "Cloud White/Core Black/Gum", "B75806", "Brand new in box.", "Pre-order", "6500", "5900", "3800", "7", "1"],
  ];
  return rows.map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
}
