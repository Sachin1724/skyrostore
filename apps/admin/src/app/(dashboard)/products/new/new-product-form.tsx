"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { COMPONENT_SPEC_TEMPLATES } from "@/lib/technical-specs";
import { UploadButton, LibraryButton } from "../image-uploader";
import { FormSection } from "@/components/ui/form-section";
import { Field, inputClass } from "@/components/ui/field";
import { StickyActionBar } from "@/components/ui/sticky-action-bar";

type Category = { id: string; name: string };

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const GST_RATES = [0, 5, 12, 18, 28] as const;
const UNITS = ["PCS", "NOS", "SET", "PAIR", "KG", "MTR"] as const;

export function NewProductForm({ categories, brands }: { categories: Category[]; brands: Category[] }) {
  const router = useRouter();
  const [brandId, setBrandId] = useState("");

  const [title, setTitle] = useState("");
  const [handle, setHandle] = useState("");
  const [handleEdited, setHandleEdited] = useState(false);
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [componentType, setComponentType] = useState("");
  const [sku, setSku] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [price, setPrice] = useState("");
  const [gstRate, setGstRate] = useState("18");
  const [hsn, setHsn] = useState("");
  const [unit, setUnit] = useState("PCS");
  const [status, setStatus] = useState<"draft" | "published">("draft");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const effectiveHandle = handleEdited ? handle : slugify(title);
  const hsnTrimmed = hsn.trim();
  const hsnInvalid = hsnTrimmed.length > 0 && !/^\d{4,8}$/.test(hsnTrimmed);

  const missingTitle = title.trim().length === 0;
  const missingPrice = price.trim().length === 0;
  const canSubmit = !missingTitle && !missingPrice && !hsnInvalid && !saving;

  let barMessage = "";
  if (missingTitle && missingPrice) {
    barMessage = "Add a title and a price to create the product.";
  } else if (missingTitle) {
    barMessage = "Add a title to create the product.";
  } else if (missingPrice) {
    barMessage = "Add a price to create the product.";
  }

  const isDirty = Boolean(
    title ||
      handleEdited ||
      description ||
      categoryId ||
      brandId ||
      componentType ||
      sku ||
      thumbnail ||
      price ||
      hsn ||
      gstRate !== "18" ||
      unit !== "PCS" ||
      status !== "draft"
  );

  useEffect(() => {
    if (!isDirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError("");

    const selectedBrand = brands.find((b) => b.id === brandId);

    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          handle: effectiveHandle,
          description,
          category_id: categoryId || undefined,
          collection_id: brandId || undefined,
          brand: selectedBrand?.name || undefined,
          component_type: componentType || undefined,
          sku: sku || undefined,
          thumbnail: thumbnail || undefined,
          price: Number(price),
          gst_rate: Number(gstRate),
          hsn: hsnTrimmed || undefined,
          unit,
          status,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create the product.");
        return;
      }
      router.push(`/products/${data.product.id}`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-error">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <FormSection title="Basics">
            <Field label="Title" required htmlFor="product-title">
              <input
                id="product-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                placeholder="T-Motor U5 KV400"
                className={inputClass}
              />
            </Field>

            <Field label="Handle" htmlFor="product-handle" hint="Used in the product web address">
              <input
                id="product-handle"
                value={effectiveHandle}
                onChange={(e) => {
                  setHandleEdited(true);
                  setHandle(e.target.value);
                }}
                placeholder="t-motor-u5-kv400"
                className={`${inputClass} font-mono`}
              />
            </Field>

            <Field label="Description" htmlFor="product-description">
              <textarea
                id="product-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400"
              />
            </Field>
          </FormSection>

          <FormSection title="Media">
            <Field label="Main image" hint="More images can be added after saving.">
              <div className="flex flex-wrap items-center gap-4">
                {thumbnail ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumbnail}
                    alt="Product thumbnail preview"
                    className="h-24 w-24 rounded-md border border-gray-200 object-contain"
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-md border border-dashed border-gray-300 bg-gray-50 text-xs text-gray-500">
                    No image
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <UploadButton multiple={false} label={thumbnail ? "Replace image" : "Upload image"} onUploaded={(urls) => setThumbnail(urls[0] || "")} />
                  <LibraryButton onPicked={(urls) => setThumbnail(urls[0] || "")} />
                </div>
              </div>
            </Field>
          </FormSection>

          <FormSection title="Pricing and tax">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Price" required htmlFor="product-price">
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-gray-500"
                  >
                    ₹
                  </span>
                  <input
                    id="product-price"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    inputMode="decimal"
                    required
                    placeholder="0.00"
                    className={`${inputClass} pl-7 tabular-nums`}
                  />
                </div>
              </Field>

              <Field label="GST rate" htmlFor="product-gst">
                <select
                  id="product-gst"
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value)}
                  className={inputClass}
                >
                  {GST_RATES.map((rate) => (
                    <option key={rate} value={String(rate)}>
                      {rate}%
                    </option>
                  ))}
                </select>
              </Field>

              <Field
                label="HSN code"
                htmlFor="product-hsn"
                hint="Printed on the GST invoice"
                error={hsnInvalid ? "HSN code must be 4 to 8 digits" : undefined}
              >
                <input
                  id="product-hsn"
                  value={hsn}
                  onChange={(e) => setHsn(e.target.value)}
                  inputMode="numeric"
                  placeholder="85013119"
                  className={`${inputClass} font-mono`}
                />
              </Field>

              <Field label="Unit" htmlFor="product-unit">
                <select id="product-unit" value={unit} onChange={(e) => setUnit(e.target.value)} className={inputClass}>
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="SKU" htmlFor="product-sku" hint="Left blank, it is made from the handle">
              <input
                id="product-sku"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="TMOTOR-U5-KV400"
                className={`${inputClass} font-mono`}
              />
            </Field>
          </FormSection>
        </div>

        <div className="space-y-6">
          <section className="rounded-lg border border-gray-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-gray-900">Status</h2>
            <div className="mt-3 space-y-2">
              <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-gray-200 p-3 hover:bg-gray-50">
                <input
                  type="radio"
                  name="status"
                  value="draft"
                  checked={status === "draft"}
                  onChange={() => setStatus("draft")}
                  className="mt-0.5"
                />
                <span className="text-sm text-gray-900">Draft, hidden from the storefront</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-gray-200 p-3 hover:bg-gray-50">
                <input
                  type="radio"
                  name="status"
                  value="published"
                  checked={status === "published"}
                  onChange={() => setStatus("published")}
                  className="mt-0.5"
                />
                <span className="text-sm text-gray-900">Published, visible to customers</span>
              </label>
            </div>
          </section>

          <section className="rounded-lg border border-gray-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-gray-900">Organisation</h2>
            <div className="mt-3 space-y-4">
              <Field label="Category" htmlFor="product-category">
                <select
                  id="product-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Brand" htmlFor="product-brand">
                <select
                  id="product-brand"
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">None</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Component type" htmlFor="product-component-type">
                <select
                  id="product-component-type"
                  value={componentType}
                  onChange={(e) => setComponentType(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Not a UAV component</option>
                  {Object.entries(COMPONENT_SPEC_TEMPLATES).map(([key, tmpl]) => (
                    <option key={key} value={key}>
                      {tmpl.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>
        </div>
      </div>

      <StickyActionBar dirty={isDirty && !barMessage} message={barMessage}>
        <Link
          href="/products"
          className="inline-flex h-9 items-center justify-center rounded-md border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-100"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex h-9 items-center justify-center rounded-md bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Creating…" : "Create product"}
        </button>
      </StickyActionBar>
    </form>
  );
}
