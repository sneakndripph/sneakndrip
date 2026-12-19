// Shoe size charts (US men's → EU / UK / CM), shared by the Size guide tab and the size picker.

export type SizeGuide = { label: string; note: string; rows: string[][]; womenOffset: number };

const NIKE_ROWS: string[][] = [
  ["US 4","36","3.5","22"],["US 4.5","36.5","4","22.5"],["US 5","37.5","4.5","23"],
  ["US 5.5","38","5","23.5"],["US 6","38.5","5.5","24"],["US 6.5","39","6","24.5"],
  ["US 7","40","6","25"],["US 7.5","40.5","6.5","25.5"],["US 8","41","7","26"],
  ["US 8.5","42","7.5","26.5"],["US 9","42.5","8","27"],["US 9.5","43","8.5","27.5"],
  ["US 10","44","9","28"],["US 10.5","44.5","9.5","28.5"],["US 11","45","10","29"],
  ["US 11.5","45.5","10.5","29.5"],["US 12","46","11","30"],["US 13","47.5","12","31"],
  ["US 14","48.5","13","32"],["US 15","49.5","14","33"],
];

const ADIDAS_ROWS: string[][] = [
  ["US 4","36","3.5","22.5"],["US 4.5","36.5","4","23"],["US 5","37","4.5","23.5"],
  ["US 5.5","38","5","23.5"],["US 6","38.5","5.5","24"],["US 6.5","39","6","24.5"],
  ["US 7","40","6.5","25"],["US 7.5","40.5","7","25.5"],["US 8","41","7.5","26"],
  ["US 8.5","42","8","26.5"],["US 9","42.5","8.5","27"],["US 9.5","43","9","27.5"],
  ["US 10","44","9.5","28"],["US 10.5","44.5","10","28.5"],["US 11","45","10.5","29"],
  ["US 11.5","45.5","11","29.5"],["US 12","46","11.5","30"],["US 13","47.5","12.5","31"],
  ["US 14","48","13.5","32"],
];

const VANS_ROWS: string[][] = [
  ["US 3.5","35","3","22"],["US 4","36","3.5","22.5"],["US 4.5","36.5","4","23"],
  ["US 5","37","4.5","23"],["US 5.5","38","5","23.5"],["US 6","38.5","5.5","24"],
  ["US 6.5","39","6","24.5"],["US 7","40","6.5","25"],["US 7.5","40.5","7","25.5"],
  ["US 8","41","7.5","26"],["US 8.5","42","8","26.5"],["US 9","42.5","8.5","27"],
  ["US 9.5","43","9","27.5"],["US 10","44","9.5","28"],["US 10.5","44.5","10","28.5"],
  ["US 11","45","10.5","29"],["US 12","46","11.5","30"],["US 13","47","12.5","31"],
];

export function getSizeGuideData(brand: string): SizeGuide {
  const b = brand.toLowerCase();
  if (b.includes("adidas") || b.includes("yeezy")) {
    return { label: "Adidas / Yeezy", note: "Adidas generally fits true to size. If between sizes, go half size up.", rows: ADIDAS_ROWS, womenOffset: 1 };
  }
  if (b.includes("vans")) {
    return { label: "Vans", note: "Vans fits true to size. Slip-ons run half a size large — consider sizing down.", rows: VANS_ROWS, womenOffset: 1.5 };
  }
  if (b.includes("converse")) {
    return { label: "Converse", note: "", rows: NIKE_ROWS, womenOffset: 2 };
  }
  if (b.includes("new balance")) {
    return { label: "New Balance", note: "New Balance fits true to size. Wide widths available — check product details.", rows: NIKE_ROWS, womenOffset: 1.5 };
  }
  return { label: `Nike / Jordan / ${brand}`, note: "Nike and Jordan sizes run true to size. If between sizes, go half size up.", rows: NIKE_ROWS, womenOffset: 1.5 };
}


/**
 * Size pill label from the stored US size:
 *   Men's   "US 9" → "9m / 42.5eu / 27cm"
 *   Women's "US 6" → "6w / 37.5eu / 23cm" (women's products are listed in women's US sizes)
 *   Unisex  "US 5" → "5m / 6.5w / 37.5eu"
 * Kids get y (big kids) or c (little kids) with EU and CM; non-US and unknown sizes stay plain.
 */
// Kids US size → [EU, CM]. "c" = little kids (10.5–13.5), "y" = big kids / grade school (1–7).
const KIDS_ROWS: Record<string, [string, string]> = {
  "10.5c": ["27.5", "16.5"], "11c": ["28", "17"], "11.5c": ["28.5", "17.5"], "12c": ["29.5", "18"],
  "12.5c": ["30", "18.5"], "13c": ["31", "19"], "13.5c": ["31.5", "19.5"],
  "1y": ["32", "20"], "1.5y": ["33", "20.5"], "2y": ["33.5", "21"], "2.5y": ["34", "21.5"], "3y": ["35", "22"],
  "3.5y": ["35.5", "22.5"], "4y": ["36", "23"], "4.5y": ["36.5", "23.5"], "5y": ["37.5", "23.5"],
  "5.5y": ["38", "24"], "6y": ["38.5", "24"], "6.5y": ["39", "24.5"], "7y": ["40", "25"],
};
const ADIDAS_KIDS_ROWS: Record<string, [string, string]> = {
  "10.5c": ["28", "17"], "11c": ["28.5", "17.5"], "11.5c": ["29", "18"], "12c": ["30", "18.5"],
  "12.5c": ["30.5", "19"], "13c": ["31", "19"], "13.5c": ["32", "19.5"],
  "1y": ["33", "20"], "1.5y": ["33.5", "20.5"], "2y": ["34", "21"], "2.5y": ["35", "21"], "3y": ["35.5", "21.5"],
  "3.5y": ["36", "22"], "4y": ["36.5", "22.5"], "4.5y": ["37", "23"], "5y": ["38", "23.5"],
  "5.5y": ["38.5", "24"], "6y": ["39", "24"], "6.5y": ["40", "24.5"], "7y": ["40.5", "25"],
};

/** Kids label like "5y / 37.5eu / 23.5cm" or "11.5c / 29eu / 17.9cm". */
function kidsLabel(us: number, brand: string): string {
  // shortcut: 8+ is read as little kids (c) and 7 and under as big kids (y); toddler sizes (2c–7c) would be mislabeled — store them as "2C" etc. if ever stocked.
  const key = `${us}${us >= 8 ? "c" : "y"}`;
  const b = brand.toLowerCase();
  const row = (b.includes("adidas") || b.includes("yeezy") ? ADIDAS_KIDS_ROWS : KIDS_ROWS)[key];
  return row ? `${key} / ${row[0]}eu / ${row[1]}cm` : key;
}

export function sizeLabel(size: string, brand: string, gender?: string | null): string {
  const m = /^US (\d+(?:\.5)?)$/.exec(size);
  const g = gender?.toLowerCase();
  if (!m) return size.replace("US ", "");
  if (g === "kids") return kidsLabel(Number(m[1]), brand);
  const { rows, womenOffset } = getSizeGuideData(brand);
  const us = Number(m[1]);
  const men = g === "women" ? us - womenOffset : us;
  const row = rows.find(r => r[0] === `US ${men}`);
  const eu = row && `${row[1]}eu`;
  const cm = row && `${row[3]}cm`;
  const parts =
    g === "women" ? [`${us}w`, eu, cm]
    : g === "men" ? [`${us}m`, eu, cm]
    : [`${us}m`, `${us + womenOffset}w`, eu];
  return parts.filter(Boolean).join(" / ");
}

const GENDER_LABEL: Record<string, string> = { men: "Men's", women: "Women's", unisex: "Unisex", kids: "Kids" };
export const genderLabel = (gender?: string | null) => GENDER_LABEL[gender?.toLowerCase() ?? ""] ?? null;
