# WP1: shared UI pieces, Products list, New product page

Work in `apps/admin/src` only. Next.js 15 app router, React 19, Tailwind v4 (tokens in `app/globals.css`), `lucide-react` icons. **No new dependencies.** Do not run git. Do not touch any file not listed here.

## Look and rules (read first)
- Calm, professional internal tool. Use ONLY the existing token classes: surfaces `bg-white` (card) on `bg-offwhite` (page), text `text-gray-900` (ink), `text-gray-600/500` (secondary), borders `border-gray-200`, primary action `bg-brand text-white hover:bg-brand-hover`, soft highlight `bg-brand-soft text-brand`, danger `text-error`. These flip automatically in dark mode, so **never hardcode hex colours and never use `dark:` classes**.
- Radius `rounded-md` (6px) on controls, `rounded-lg` on cards. Text sizes `text-sm` body, `text-xs` (12px) is the minimum, `text-lg font-semibold` page titles. **No uppercase tracking-wide headings, no gradients, no shadows beyond `shadow-sm` on the sticky bar, no glow.**
- Every input has a visible `<label>`; required fields show a `*` and an inline error under the field (`text-xs text-error`, `role="alert"`). Buttons are `<button>`, links are `<Link>`. Keep the global focus ring (do not add `outline-none`). Hit targets at least 36px tall (`h-9`). Controls: `h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm`.
- Motion: none beyond existing hover colour transitions.
- Copy: plain, specific, no buzzwords, **no em dashes**.

## 1. New shared pieces in `components/ui/`
- `page-header.tsx`: `PageHeader({ title, description?, actions?, backHref?, backLabel? })`. Title `text-xl font-semibold`, optional description `text-sm text-gray-500`, actions right-aligned and wrap on small screens. Back link (if given) is a small `← label` link above the title. Do NOT also render a breadcrumb.
- `empty-state.tsx`: `EmptyState({ icon: LucideIcon, title, description?, action?: { label, href?, onClick? } })`. Centered inside a dashed `border-gray-300` rounded-lg box, `py-12`, the action is a primary button.
- `field.tsx`: exports `inputClass` and `Field({ label, required?, hint?, error?, htmlFor?, children })`. Hint is `text-xs text-gray-500` under the control.
- `form-section.tsx`: `FormSection({ title, description?, children })`. A white bordered `rounded-lg` card; on `lg` the title and description sit in a left column (`lg:grid-cols-[220px_1fr]`), fields in the right column; on small screens stacked.
- `sticky-action-bar.tsx`: `StickyActionBar({ dirty?, message?, children })`. `sticky bottom-0` bar, `border-t border-gray-200 bg-white/95`, `shadow-sm`, buttons right-aligned. Left side shows a small dot and "Unsaved changes" when `dirty`, or `message` text (wrapped in `aria-live="polite"`).
- `status-badge.tsx`: `StatusBadge({ tone: "live" | "draft" | "review" | "problem", children })`. Small `rounded px-2 py-0.5 text-xs font-medium`: live `bg-emerald-100 text-emerald-800`, draft `bg-gray-100 text-gray-700`, review `bg-amber-100 text-amber-800`, problem `bg-rose-100 text-rose-800`.

## 2. Products list: `app/(dashboard)/products/page.tsx`
Keep all data fetching, filters, pagination and the table exactly as they work now. Change only the presentation:
- Top: `PageHeader` title "Products", description `{total} products`, action "New product" (primary link to `/products/new`).
- Filters on one wrapping row: search input (`w-64`), category, brand, visibility selects and a "Low stock" toggle chip with a visible pressed state, then an "Apply" button (secondary). If filters are active show a "Clear filters" text link.
- Table: header row `bg-gray-100 text-gray-600 text-xs font-medium` (not uppercase), rows `hover:bg-gray-100`, status shown with `StatusBadge`, price right-aligned with `tabular-nums`.
- Empty state: when there are no products and no filter is active use `EmptyState` (title "No products yet", description "Add your first product to put it on the storefront.", action "Add a product" to `/products/new`). When a filter is active use `EmptyState` with "No products match", action "Clear filters".

## 3. New product page: `app/(dashboard)/products/new/page.tsx` and `new/new-product-form.tsx`
Single page, two columns on `lg` (`grid lg:grid-cols-[minmax(0,1fr)_320px] gap-6`), stacked below. Use `PageHeader` (title "New product", description "Creates a hidden draft with one Standard variant. Publish it when it is ready.", `backHref="/products"` `backLabel="Products"`).
Left column `FormSection`s, in this order:
1. **Basics**: Title* (placeholder "T-Motor U5 KV400"), Handle (auto from title, editable, mono, hint "Used in the product web address"), Description (textarea, 5 rows).
2. **Media**: main image with the existing `UploadButton` and `LibraryButton` from `../image-uploader`, preview thumbnail 96px, hint "More images can be added after saving."
3. **Pricing and tax**: Price* in rupees (`inputMode="decimal"`, prefix "₹"), GST rate select (0, 5, 12, 18, 28; default 18), HSN code (`inputMode="numeric"`, 4 to 8 digits, inline error "HSN code must be 4 to 8 digits" when filled and wrong, hint "Printed on the GST invoice"), Unit select (PCS, NOS, SET, PAIR, KG, MTR; default PCS), SKU (mono, hint "Left blank, it is made from the handle").
Right column cards (plain `FormSection`-style cards without the two-column split):
4. **Status**: two radio cards "Draft, hidden from the storefront" (default) and "Published, visible to customers". Native `<input type="radio">` with labels.
5. **Organisation**: Category select, Brand select, Component type select (same data as now, options "Not a UAV component", etc.).
Bottom: `StickyActionBar` with "Cancel" (secondary, back to `/products`) and "Create product" (primary). When title or price is missing the button is **disabled and the bar message says exactly what is missing** ("Add a title and a price to create the product."). While saving show "Creating…". API errors appear as a `role="alert"` banner above the form.
Behaviour to keep: POST `/api/products` with the same body as today **plus** `hsn`, `gst_rate`, `unit` and `brand` (the selected brand's name; `collection_id` stays the brand id). On success `router.push(`/products/${id}`)` and `router.refresh()`. Warn with `beforeunload` while the form has unsaved input.

## Acceptance
- `pnpm --filter admin typecheck` (or `npx tsc --noEmit` in `apps/admin`) passes with no errors.
- No file outside this list changed. No hardcoded hex colours, no `dark:` classes, no `uppercase tracking`, no text smaller than 12px.
- Works at 390px and 1536px wide.
