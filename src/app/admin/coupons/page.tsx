"use client";

import { useState, useEffect, useMemo } from "react";
import { Plus, Trash2, Copy, ToggleLeft, ToggleRight, Tag, Percent, X, Pencil } from "lucide-react";
import toast from "react-hot-toast";
import { useConfirmDialog } from "@/components/admin/ConfirmDialog";
import { couponLabel, isDeal } from "@/lib/orders/pricing";

type Coupon = {
  id: string;
  code: string;
  type: "percent" | "fixed" | "bogo" | "bundle";
  value: number;
  buy_qty: number;
  get_qty: number;
  product_ids: string[] | null;
  min_order: number;
  max_uses: number | null;
  uses: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
};

type FormState = { code: string; type: string; value: string; buy_qty: string; get_qty: string; product_ids: string[]; min_order: string; max_uses: string; expires_at: string };
const EMPTY_FORM: FormState = { code: "", type: "percent", value: "", buy_qty: "1", get_qty: "1", product_ids: [], min_order: "", max_uses: "", expires_at: "" };

const TYPE_OPTIONS = [
  { value: "percent", label: "Percent" },
  { value: "fixed", label: "Fixed" },
  { value: "bogo", label: "Buy X Take Y" },
  { value: "bundle", label: "Bundle price" },
];
const typeName = (t: string) => TYPE_OPTIONS.find(o => o.value === t)?.label ?? t;

function couponToForm(c: Coupon): FormState {
  return {
    code: c.code,
    type: c.type,
    value: String(c.value),
    buy_qty: String(c.buy_qty ?? 1),
    get_qty: String(c.get_qty ?? 1),
    product_ids: c.product_ids ?? [],
    min_order: String(c.min_order || ""),
    max_uses: c.max_uses != null ? String(c.max_uses) : "",
    expires_at: c.expires_at ? c.expires_at.split("T")[0] : "",
  };
}

function couponStatus(c: Coupon): { label: string; cls: string } {
  if (!c.is_active) return { label: "Disabled", cls: "text-ink-3 bg-paper-2" };
  if (c.expires_at && new Date(c.expires_at) < new Date()) return { label: "Expired", cls: "text-state-error bg-state-error/10" };
  return { label: "Active", cls: "text-state-onhand bg-state-onhand/10" };
}

type DiscountProduct = {
  id: string;
  name: string;
  brand: string;
  full_payment_price: number;
  sale_price: number | null;
  sale_start: string | null;
  sale_end: string | null;
  is_published?: boolean;
  sizes?: { stock: number }[];
};

const isAvailable = (p: DiscountProduct) => !!p.is_published && (p.sizes ?? []).some(s => s.stock > 0);
const onSale = (p: DiscountProduct, now: number) =>
  p.sale_price != null &&
  (!p.sale_start || new Date(p.sale_start).getTime() <= now) &&
  (!p.sale_end || new Date(p.sale_end).getTime() >= now);

type DiscountEdit = { salePrice: string; saleStart: string; saleEnd: string };

function toDatetimeLocal(val: string | null): string {
  if (!val) return "";
  return String(val).slice(0, 16);
}

const inputCls = "w-full px-3.5 py-2.5 text-admin bg-paper border border-line rounded-md text-ink placeholder:text-ink-3 focus:outline-none focus:border-line-strong transition-colors duration-admin-fast";
const labelCls = "block text-admin-eyebrow text-ink-3 mb-1.5";

const TABS = [
  { id: "coupons" as const, label: "Coupons", icon: Tag },
  { id: "discounts" as const, label: "Scheduled Discounts", icon: Percent },
];

export default function AdminMarketingPage() {
  const [activeTab, setActiveTab] = useState<"coupons" | "discounts">("coupons");

  // Coupons state
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  // Discounts state
  const [products, setProducts] = useState<DiscountProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [editingDiscountProduct, setEditingDiscountProduct] = useState<DiscountProduct | null>(null);
  const [discountEdit, setDiscountEdit] = useState<DiscountEdit>({ salePrice: "", saleStart: "", saleEnd: "" });
  const [discountError, setDiscountError] = useState("");
  const [savingDiscount, setSavingDiscount] = useState(false);
  const [dealSearch, setDealSearch] = useState("");
  const dealForm = isDeal(form);

  const [openedAt] = useState(() => Date.now()); // fixed "now" for sale windows while the page is open
  // A product can be in one promotion at a time: not in another live deal, not on a sale price, and in stock.
  const eligibleIds = useMemo(() => {
    const now = openedAt;
    const taken = new Set(coupons
      .filter(c => c.id !== editingId && isDeal(c) && couponStatus(c).label === "Active")
      .flatMap(c => c.product_ids ?? []));
    return new Set(products.filter(p => isAvailable(p) && !onSale(p, now) && !taken.has(p.id)).map(p => p.id));
  }, [coupons, products, editingId, openedAt]);
  // Picked products that sold out or joined another promotion are dropped on save.
  const pickedIds = products.length ? form.product_ids.filter(id => eligibleIds.has(id)) : form.product_ids;

  const { confirm: confirmCouponDelete, dialog: couponDeleteDialog } = useConfirmDialog();
  const { confirm: confirmClearDiscount, dialog: clearDiscountDialog } = useConfirmDialog();

  useEffect(() => {
    fetch("/api/admin/coupons").then(r => r.json()).then(setCoupons).finally(() => setLoadingCoupons(false));
  }, []);

  useEffect(() => {
    // Products feed the Scheduled Discounts tab and the deal product picker.
    if ((activeTab !== "discounts" && !dealForm) || products.length > 0 || loadingProducts) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingProducts(true);
    fetch("/api/admin/products?limit=200")
      .then(r => r.json())
      .then(d => setProducts((d.products ?? d) as DiscountProduct[]))
      .finally(() => setLoadingProducts(false));
  }, [activeTab, dealForm, products.length, loadingProducts]);

  // --- Coupon handlers ---
  function openCreate() {
    setEditingId(null); setForm(EMPTY_FORM); setError(""); setFormOpen(true);
  }
  function openEdit(c: Coupon) {
    setEditingId(c.id); setForm(couponToForm(c)); setError(""); setFormOpen(true);
  }
  function closeForm() { setEditingId(null); setForm(EMPTY_FORM); setError(""); setFormOpen(false); }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.code || (form.type !== "bogo" && !form.value)) {
      setError(form.type === "bundle" ? "Code and bundle price are required" : "Code and value are required");
      return;
    }
    // An empty list means "all products", so never let pruning silently widen a deal.
    if (dealForm && form.product_ids.length && !pickedIds.length) {
      setError("None of the picked products are still eligible. Pick at least one.");
      return;
    }
    const payload = dealForm ? { ...form, product_ids: pickedIds } : form;
    setSaving(true);
    setError("");
    try {
      if (editingId) {
        const res = await fetch(`/api/admin/coupons/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Failed to save");
          toast.error("Couldn't update coupon. Try again.");
          return;
        }
        setCoupons(prev => prev.map(c => c.id === editingId ? { ...c, ...data } : c));
        toast.success(`Coupon "${form.code}" updated`);
      } else {
        const res = await fetch("/api/admin/coupons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Failed to save");
          toast.error("Couldn't create coupon. Try again.");
          return;
        }
        setCoupons(prev => [data, ...prev]);
        toast.success(`Coupon "${form.code}" created`);
      }
      closeForm();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(c: Coupon) {
    const nextIsActive = !c.is_active;
    setCoupons(prev => prev.map(x => x.id === c.id ? { ...x, is_active: nextIsActive } : x));
    const res = await fetch(`/api/admin/coupons/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: nextIsActive }),
    });
    if (!res.ok) {
      setCoupons(prev => prev.map(x => x.id === c.id ? { ...x, is_active: c.is_active } : x));
      toast.error("Couldn't update coupon. Try again.");
      return;
    }
    toast.success(`Coupon "${c.code}" ${nextIsActive ? "activated" : "deactivated"}`);
  }

  async function handleDelete(id: string) {
    const target = coupons.find(c => c.id === id);
    const ok = await confirmCouponDelete({
      title: "Delete this coupon?",
      description: "Existing uses will not be affected. New redemptions will be blocked.",
      confirmLabel: "Delete coupon",
      variant: "destructive",
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/coupons/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Couldn't delete coupon. Try again.");
      return;
    }
    setCoupons(prev => prev.filter(c => c.id !== id));
    if (editingId === id) closeForm();
    toast.success(`Coupon "${target?.code}" deleted`);
  }

  async function handleDuplicate(c: Coupon) {
    const copyForm: FormState = { ...couponToForm(c), code: `${c.code}-COPY` };
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(copyForm),
    });
    if (!res.ok) {
      toast.error("Couldn't duplicate coupon. Try again.");
      return;
    }
    const data = await res.json();
    setCoupons(prev => [data, ...prev]);
    toast.success(`Coupon "${data.code}" created from "${c.code}"`);
  }

  // --- Discount handlers ---
  function openDiscountEdit(p: DiscountProduct) {
    setEditingDiscountProduct(p);
    setDiscountEdit({
      salePrice: p.sale_price != null ? String(p.sale_price) : "",
      saleStart: toDatetimeLocal(p.sale_start),
      saleEnd: toDatetimeLocal(p.sale_end),
    });
    setDiscountError("");
  }

  function closeDiscountEdit() {
    setEditingDiscountProduct(null);
    setDiscountEdit({ salePrice: "", saleStart: "", saleEnd: "" });
    setDiscountError("");
  }

  async function saveDiscount(p: DiscountProduct) {
    const salePriceNum = discountEdit.salePrice ? Number(discountEdit.salePrice) : 0;
    if (salePriceNum > 0 && discountEdit.saleStart) {
      const startMs = new Date(discountEdit.saleStart).getTime();
      const nowMs = Date.now();
      if (startMs < nowMs - 3600000) {
        setDiscountError("Sale start must not be more than 1 hour in the past.");
        return;
      }
    }
    setSavingDiscount(true);
    setDiscountError("");

    const fd = new FormData();
    fd.append("product", JSON.stringify({
      name: p.name,
      sale_price: salePriceNum > 0 ? salePriceNum : null,
      sale_start: salePriceNum > 0 && discountEdit.saleStart ? discountEdit.saleStart : null,
      sale_end: salePriceNum > 0 && discountEdit.saleEnd ? discountEdit.saleEnd : null,
    }));

    try {
      const res = await fetch(`/api/admin/products/${p.id}`, { method: "PATCH", body: fd });
      if (res.ok) {
        setProducts(prev => prev.map(x => x.id === p.id ? {
          ...x,
          sale_price: salePriceNum > 0 ? salePriceNum : null,
          sale_start: salePriceNum > 0 && discountEdit.saleStart ? discountEdit.saleStart : null,
          sale_end: salePriceNum > 0 && discountEdit.saleEnd ? discountEdit.saleEnd : null,
        } : x));
        closeDiscountEdit();
        toast.success("Scheduled discount saved");
      } else {
        const err = await res.json().catch(() => ({}));
        setDiscountError(err.error || "Failed to save discount");
        toast.error("Couldn't save scheduled discount. Try again.");
      }
    } finally {
      setSavingDiscount(false);
    }
  }

  async function clearDiscount(p: DiscountProduct) {
    const ok = await confirmClearDiscount({
      title: "Delete this scheduled discount?",
      description: "The scheduled promotion will be removed and won't run.",
      confirmLabel: "Delete discount",
      variant: "destructive",
    });
    if (!ok) return;

    const fd = new FormData();
    fd.append("product", JSON.stringify({ name: p.name, sale_price: null, sale_start: null, sale_end: null }));

    const res = await fetch(`/api/admin/products/${p.id}`, { method: "PATCH", body: fd });
    if (res.ok) {
      setProducts(prev => prev.map(x => x.id === p.id ? { ...x, sale_price: null, sale_start: null, sale_end: null } : x));
      toast.success("Discount cleared");
    } else {
      toast.error("Couldn't clear discount. Try again.");
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <p className="text-admin-eyebrow text-ink-3 mb-1">Marketing</p>
          <h1 className="text-admin-hero text-ink font-display font-medium tracking-[-0.02em]">Coupons &amp; Discounts</h1>
        </div>
        {activeTab === "coupons" && (
          <button onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2.5 text-admin-sm font-medium rounded-md bg-ink text-paper hover:bg-ink-2 transition-colors duration-admin-fast">
            <Plus className="w-4 h-4" /> New voucher
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="inline-flex bg-paper-2 rounded-md p-1 mb-6">
        {TABS.map(t => {
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 px-3.5 py-1.5 text-admin-sm rounded transition-colors duration-admin-fast ${
                activeTab === t.id ? "bg-paper text-ink font-medium" : "text-ink-3 hover:text-ink"
              }`}>
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Coupons tab: split view */}
      {activeTab === "coupons" && (
        <div>
          {/* List */}
          <div className="bg-paper border border-line rounded-md overflow-hidden">
            {loadingCoupons ? (
              <div className="py-12 text-center text-admin text-ink-3">Loading…</div>
            ) : coupons.length === 0 ? (
              <div className="py-16 text-center">
                <Tag className="w-9 h-9 mx-auto mb-3 text-ink-3" />
                <p className="text-admin-title text-ink">No coupons yet</p>
                <p className="text-admin-sm text-ink-3 mt-1 mb-4">Create your first coupon to offer discounts.</p>
                <button onClick={openCreate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-admin-sm font-medium rounded-md bg-ink text-paper hover:bg-ink-2 transition-colors duration-admin-fast">
                  <Plus className="w-4 h-4" /> Create your first coupon
                </button>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-paper-2 border-b border-line-strong">
                        {["Code", "Type", "Value", "Uses", "Expiry", "Status", ""].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-admin-eyebrow text-ink-3">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {coupons.map(c => {
                        const status = couponStatus(c);
                        return (
                          <tr key={c.id}
                            onClick={() => window.open(`/admin/orders?coupon=${encodeURIComponent(c.code)}`, "_blank", "noopener,noreferrer")}
                            className={`cursor-pointer transition-colors duration-admin-fast ${
                              editingId === c.id ? "bg-admin-row-hover" : "even:bg-paper-2 hover:bg-admin-row-hover"
                            }`}>
                            <td className="px-4 py-3.5 text-admin-sm font-semibold text-ink">{c.code}</td>
                            <td className="px-4 py-3.5 text-admin-sm text-ink-3">{typeName(c.type)}</td>
                            <td className="px-4 py-3.5 text-admin-sm text-ink">
                              {couponLabel(c)}{c.product_ids?.length ? ` · ${c.product_ids.length} products` : ""}
                            </td>
                            <td className="px-4 py-3.5 text-admin-sm text-ink-3">
                              {c.uses}{c.max_uses ? ` / ${c.max_uses}` : ""}
                            </td>
                            <td className="px-4 py-3.5 text-admin-sm text-ink-3">
                              {c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "Never"}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`text-admin-micro font-medium px-2 py-0.5 rounded-full ${status.cls}`}>{status.label}</span>
                            </td>
                            <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
                              <div className="flex items-center justify-end gap-1">
                                <button onClick={() => toggleActive(c)} title={c.is_active ? "Disable" : "Enable"}
                                  className="p-1.5 rounded hover:bg-paper-3 transition-colors duration-admin-fast">
                                  {c.is_active
                                    ? <ToggleRight className="w-4 h-4 text-ink" />
                                    : <ToggleLeft className="w-4 h-4 text-ink-3" />}
                                </button>
                                <button onClick={() => handleDuplicate(c)} title="Duplicate"
                                  className="p-1.5 rounded hover:bg-paper-3 transition-colors duration-admin-fast">
                                  <Copy className="w-3.5 h-3.5 text-ink-3" />
                                </button>
                                <button onClick={() => handleDelete(c.id)} title="Delete"
                                  className="p-1.5 rounded hover:bg-paper-3 transition-colors duration-admin-fast">
                                  <Trash2 className="w-3.5 h-3.5 text-state-error" />
                                </button>
                                <button onClick={e => { e.stopPropagation(); openEdit(c); }} title="Edit voucher"
                                  className="p-1.5 rounded hover:bg-paper-3 transition-colors duration-admin-fast">
                                  <Pencil className="w-4 h-4 text-ink-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="md:hidden divide-y divide-line">
                  {coupons.map(c => {
                    const status = couponStatus(c);
                    return (
                      <div key={c.id}
                        onClick={() => window.open(`/admin/orders?coupon=${encodeURIComponent(c.code)}`, "_blank", "noopener,noreferrer")}
                        className={`cursor-pointer px-4 py-3.5 ${editingId === c.id ? "bg-admin-row-hover" : ""}`}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-admin-sm font-semibold text-ink">{c.code}</p>
                          <span className={`text-admin-micro font-medium px-2 py-0.5 rounded-full ${status.cls}`}>{status.label}</span>
                        </div>
                        <p className="text-admin-micro text-ink-3 mt-1">
                          {couponLabel(c)} ·{" "}
                          {c.uses}{c.max_uses ? `/${c.max_uses}` : ""} uses · {c.expires_at ? new Date(c.expires_at).toLocaleDateString("en-PH", { month: "short", day: "numeric" }) : "Never expires"}
                        </p>
                        <div className="flex items-center gap-3 mt-2" onClick={e => e.stopPropagation()}>
                          <button onClick={() => toggleActive(c)} className="text-admin-micro font-medium text-ink-2">
                            {c.is_active ? "Disable" : "Enable"}
                          </button>
                          <button onClick={() => handleDuplicate(c)} className="text-admin-micro font-medium text-ink-2">Duplicate</button>
                          <button onClick={() => handleDelete(c.id)} className="text-admin-micro font-medium text-state-error">Delete</button>
                          <button onClick={() => openEdit(c)} className="text-admin-micro font-medium text-ink-2">Edit</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* Edit / create voucher modal */}
          {formOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60"
            onClick={e => { if (e.target === e.currentTarget) closeForm(); }}>
          <div role="dialog" aria-modal="true" aria-label={editingId ? "Edit voucher" : "New voucher"}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-paper border border-line rounded-md p-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-admin-title text-ink">{editingId ? "Edit voucher" : "New voucher"}</p>
              <button type="button" onClick={closeForm} aria-label="Close" className="p-1 text-ink-3 hover:text-ink transition-colors duration-admin-fast">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className={labelCls}>Code *</label>
                <input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
                  placeholder="SUMMER20" className={inputCls} />
              </div>

              <div>
                <label className={labelCls}>Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {TYPE_OPTIONS.map(opt => (
                    <button key={opt.value} type="button" onClick={() => setForm(f => ({ ...f, type: opt.value }))}
                      className={`py-2.5 text-admin-sm font-medium rounded-md border transition-colors duration-admin-fast ${
                        form.type === opt.value ? "border-ink bg-admin-row-hover text-ink" : "border-line text-ink-3 hover:border-line-strong"
                      }`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {dealForm && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Buy</label>
                    <input value={form.buy_qty} onChange={e => setForm(f => ({ ...f, buy_qty: e.target.value }))}
                      type="number" min="1" max="10" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Take</label>
                    <input value={form.get_qty} onChange={e => setForm(f => ({ ...f, get_qty: e.target.value }))}
                      type="number" min="1" max="10" className={inputCls} />
                  </div>
                </div>
              )}

              {form.type !== "bogo" && (
                <div>
                  <label className={labelCls}>
                    {form.type === "bundle"
                      ? `Bundle price * (₱ for any ${(Number(form.buy_qty) || 1) + (Number(form.get_qty) || 1)})`
                      : `Value * ${form.type === "percent" ? "(%)" : "(₱)"}`}
                  </label>
                  <input value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))}
                    type="number" min="0" placeholder={form.type === "percent" ? "20" : form.type === "bundle" ? "5000" : "200"}
                    required className={inputCls} />
                </div>
              )}

              {dealForm && (
                <p className="text-admin-micro text-ink-3">
                  {form.type === "bogo"
                    ? `Customer pays the highest-priced ${Number(form.buy_qty) || 1}; the cheapest ${Number(form.get_qty) || 1} in each group are free.`
                    : `Any ${(Number(form.buy_qty) || 1) + (Number(form.get_qty) || 1)} eligible items, mix and match, for one price.`}
                  {" "}Pre-order items don&apos;t count.
                </p>
              )}

              {dealForm && (
                <div>
                  <label className={labelCls}>
                    Eligible products {pickedIds.length ? `(${pickedIds.length} selected)` : "(all products)"}
                  </label>
                  <input value={dealSearch} onChange={e => setDealSearch(e.target.value)}
                    placeholder="Search products" className={inputCls} />
                  <div className="mt-2 max-h-56 overflow-y-auto border border-line rounded-md divide-y divide-line">
                    {loadingProducts || loadingCoupons ? (
                      <p className="px-3 py-2 text-admin-sm text-ink-3">Loading…</p>
                    ) : products
                      // Only in-stock products that are not in another deal or on a sale price.
                      .filter(p => eligibleIds.has(p.id))
                      .filter(p => `${p.brand} ${p.name}`.toLowerCase().includes(dealSearch.toLowerCase()))
                      .map(p => {
                        const checked = form.product_ids.includes(p.id);
                        return (
                          <label key={p.id} className="flex items-center gap-2 px-3 py-2 text-admin-sm text-ink cursor-pointer hover:bg-admin-row-hover">
                            <input type="checkbox" checked={checked}
                              onChange={() => setForm(f => ({
                                ...f,
                                product_ids: checked ? f.product_ids.filter(id => id !== p.id) : [...f.product_ids, p.id],
                              }))} />
                            <span className="truncate">{p.brand} {p.name}</span>
                          </label>
                        );
                      })}
                  </div>
                  {pickedIds.length > 0 && (
                    <button type="button" onClick={() => setForm(f => ({ ...f, product_ids: [] }))}
                      className="mt-1.5 text-admin-micro underline text-ink-3 hover:text-ink">
                      Clear (use all products)
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className={labelCls}>Min. purchase (₱)</label>
                <input value={form.min_order} onChange={e => setForm(f => ({ ...f, min_order: e.target.value }))}
                  type="number" min="0" placeholder="0" className={inputCls} />
              </div>

              <div>
                <label className={labelCls}>Max uses</label>
                <input value={form.max_uses} onChange={e => setForm(f => ({ ...f, max_uses: e.target.value }))}
                  type="number" min="0" placeholder="Unlimited" className={inputCls} />
              </div>

              <div>
                <label className={labelCls}>Expiry date</label>
                <input value={form.expires_at} onChange={e => setForm(f => ({ ...f, expires_at: e.target.value }))}
                  type="date" className={inputCls} />
              </div>

              {error && <p className="text-admin-sm text-state-error">{error}</p>}

              <div className="flex gap-2.5 pt-1">
                <button type="submit" disabled={saving}
                  className="flex-1 py-2.5 text-admin-sm font-medium rounded-md bg-ink text-paper hover:bg-ink-2 disabled:opacity-50 transition-colors duration-admin-fast">
                  {saving ? "Saving…" : "Save"}
                </button>
                <button type="button" onClick={closeForm}
                  className="px-5 py-2.5 text-admin-sm font-medium rounded-md border border-line text-ink-2 hover:border-line-strong transition-colors duration-admin-fast">
                  Cancel
                </button>
              </div>
            </form>
          </div>
          </div>
          )}
        </div>
      )}

      {/* Discount edit modal */}
      {editingDiscountProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60"
          onClick={e => { if (e.target === e.currentTarget) closeDiscountEdit(); }}>
          <div className="w-full max-w-md rounded-md overflow-hidden bg-paper border border-line">
            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
              <div>
                <p className="text-admin-title text-ink">Scheduled discount</p>
                <p className="text-admin-micro text-ink-3 mt-0.5 truncate max-w-[260px]">{editingDiscountProduct.name}</p>
              </div>
              <button type="button" onClick={closeDiscountEdit} className="p-1 text-ink-3 hover:text-ink transition-colors duration-admin-fast">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex justify-between text-admin-sm">
                <span className="text-ink-3">Full price</span>
                <span className="font-semibold text-ink">₱{Number(editingDiscountProduct.full_payment_price).toLocaleString()}</span>
              </div>
              <div>
                <label className={labelCls}>Sale price (₱ — leave blank to clear sale)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-admin-sm font-medium text-ink-3">₱</span>
                  <input type="number" min="0" value={discountEdit.salePrice}
                    onChange={e => setDiscountEdit(d => ({ ...d, salePrice: e.target.value }))}
                    placeholder="0" className={`${inputCls} pl-7`} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Sale start</label>
                <input type="datetime-local" value={discountEdit.saleStart}
                  onChange={e => setDiscountEdit(d => ({ ...d, saleStart: e.target.value }))} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Sale end</label>
                <input type="datetime-local" value={discountEdit.saleEnd}
                  onChange={e => setDiscountEdit(d => ({ ...d, saleEnd: e.target.value }))} className={inputCls} />
              </div>
              {discountError && <p className="text-admin-sm text-state-error">{discountError}</p>}
            </div>
            <div className="flex gap-2.5 px-6 pb-6">
              <button onClick={() => saveDiscount(editingDiscountProduct)} disabled={savingDiscount}
                className="flex-1 py-2.5 text-admin-sm font-medium rounded-md bg-ink text-paper hover:bg-ink-2 disabled:opacity-50 transition-colors duration-admin-fast">
                {savingDiscount ? "Saving…" : "Save discount"}
              </button>
              <button onClick={closeDiscountEdit}
                className="px-5 py-2.5 text-admin-sm font-medium rounded-md border border-line text-ink-2 hover:border-line-strong transition-colors duration-admin-fast">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scheduled discounts tab */}
      {activeTab === "discounts" && (
        <div className="bg-paper border border-line rounded-md overflow-hidden">
          {loadingProducts ? (
            <div className="py-12 text-center text-admin text-ink-3">Loading products…</div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center">
              <Percent className="w-9 h-9 mx-auto mb-3 text-ink-3" />
              <p className="text-admin-title text-ink">No products yet</p>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-paper-2 border-b border-line-strong">
                      {["Product", "Full price", "Sale price", "Start", "End", ""].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-admin-eyebrow text-ink-3">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {products.map(p => (
                      <tr key={p.id} onClick={() => openDiscountEdit(p)}
                        className="cursor-pointer even:bg-paper-2 hover:bg-admin-row-hover transition-colors duration-admin-fast">
                        <td className="px-4 py-3">
                          <p className="text-admin-sm font-semibold text-ink">{p.name}</p>
                          <p className="text-admin-micro text-ink-3">{p.brand}</p>
                        </td>
                        <td className="px-4 py-3 text-admin-sm font-semibold text-ink">
                          ₱{Number(p.full_payment_price).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          {p.sale_price ? (
                            <span className="text-admin-sm font-semibold text-state-error">₱{Number(p.sale_price).toLocaleString()}</span>
                          ) : (
                            <span className="text-admin-sm text-ink-3">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-admin-sm text-ink-3">
                          {p.sale_start ? new Date(p.sale_start).toLocaleString("en-PH", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}
                        </td>
                        <td className="px-4 py-3 text-admin-sm text-ink-3">
                          {p.sale_end ? new Date(p.sale_end).toLocaleString("en-PH", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}
                        </td>
                        <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center gap-2">
                            <button onClick={() => openDiscountEdit(p)}
                              className="text-admin-micro font-medium px-3 py-1.5 rounded-md border border-line text-ink-2 hover:border-line-strong transition-colors duration-admin-fast">
                              Edit
                            </button>
                            {p.sale_price && (
                              <button onClick={() => clearDiscount(p)} title="Delete scheduled discount"
                                className="p-1.5 rounded-md border border-line text-state-error hover:bg-state-error/5 transition-colors duration-admin-fast">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="md:hidden divide-y divide-line">
                {products.map(p => (
                  <div key={p.id} onClick={() => openDiscountEdit(p)} className="px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-admin-sm font-semibold text-ink">{p.name}</p>
                        <p className="text-admin-micro text-ink-3">{p.brand}</p>
                      </div>
                      {p.sale_price && (
                        <button onClick={e => { e.stopPropagation(); clearDiscount(p); }} title="Delete scheduled discount"
                          className="shrink-0 p-1.5 rounded-md border border-line text-state-error hover:bg-state-error/5 transition-colors duration-admin-fast">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-admin-sm font-semibold text-ink">₱{Number(p.full_payment_price).toLocaleString()}</span>
                      {p.sale_price && (
                        <span className="text-admin-sm font-semibold text-state-error">→ ₱{Number(p.sale_price).toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
      {couponDeleteDialog}
      {clearDiscountDialog}
    </div>
  );
}
