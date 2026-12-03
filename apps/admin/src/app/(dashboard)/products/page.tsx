import Link from "next/link";
import { Package } from "lucide-react";
import { getAuthToken } from "@/lib/auth";
import { getProducts, getCatalogOptions } from "@/lib/data/admin";
import { redirect } from "next/navigation";
import { VisibilityToggle } from "./visibility-toggle";
import { Pagination, pageOf } from "@/components/ui/pagination";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";

const PRODUCT_PAGE_SIZE = 50;

export const metadata = { title: "Products" };

type Search = { category?: string; brand?: string; status?: string; q?: string; low_stock?: string; page?: string };

const LOW_STOCK_THRESHOLD = 5;

function totalStock(product: Record<string, unknown>): number {
  const variants = (product.variants as { inventory_quantity?: number }[]) || [];
  return variants.reduce((sum, v) => sum + (v.inventory_quantity ?? 0), 0);
}

const CONTROL_CLASS = "h-9 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const token = await getAuthToken();
  if (!token) redirect("/login");

  const filters = await searchParams;
  const page = pageOf(filters.page);
  const [{ products, count }, { categories, brands }] = await Promise.all([
    getProducts(token, {
      limit: PRODUCT_PAGE_SIZE,
      offset: (page - 1) * PRODUCT_PAGE_SIZE,
      category_id: filters.category,
      collection_id: filters.brand,
      status: filters.status,
      q: filters.q,
    }),
    getCatalogOptions(token),
  ]);
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const filtered = Boolean(filters.category || filters.brand || filters.status || filters.q || filters.low_stock);
  const visible = filters.low_stock ? products.filter((p: Record<string, unknown>) => totalStock(p) <= LOW_STOCK_THRESHOLD) : products;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description={`${count} products`}
        actions={
          <Link
            href="/products/new"
            className="inline-flex h-9 items-center justify-center rounded-md bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"
          >
            New product
          </Link>
        }
      />

      <form method="get" className="flex flex-wrap items-center gap-2">
        <input
          name="q"
          defaultValue={filters.q}
          placeholder="Search products"
          aria-label="Search products"
          className={`${CONTROL_CLASS} w-64`}
        />
        <select name="category" defaultValue={filters.category || ""} aria-label="Category" className={CONTROL_CLASS}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="brand" defaultValue={filters.brand || ""} aria-label="Brand" className={CONTROL_CLASS}>
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={filters.status || ""} aria-label="Visibility" className={CONTROL_CLASS}>
          <option value="">Any visibility</option>
          <option value="published">Visible</option>
          <option value="draft">Hidden</option>
        </select>
        <Link
          href={filters.low_stock ? "/products" : "/products?low_stock=1"}
          aria-pressed={Boolean(filters.low_stock)}
          className={`inline-flex h-9 items-center rounded-md border px-3 text-sm font-medium ${
            filters.low_stock
              ? "border-brand bg-brand-soft text-brand"
              : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
          }`}
        >
          Low stock
        </Link>
        <button
          type="submit"
          className="inline-flex h-9 items-center justify-center rounded-md border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-100"
        >
          Apply
        </button>
        {filtered ? (
          <Link href="/products" className="px-2 text-sm text-gray-600 hover:text-gray-900 hover:underline">
            Clear filters
          </Link>
        ) : null}
      </form>

      {visible.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={Package}
            title="No products match"
            description="Try adjusting your search or filter criteria."
            action={{ label: "Clear filters", href: "/products" }}
          />
        ) : (
          <EmptyState
            icon={Package}
            title="No products yet"
            description="Add your first product to put it on the storefront."
            action={{ label: "Add a product", href: "/products/new" }}
          />
        )
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-100 text-left text-xs font-medium text-gray-600">
                <th className="w-12 px-4 py-2.5"></th>
                <th className="px-4 py-2.5">Product</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Brand</th>
                <th className="px-4 py-2.5 text-right">Stock</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Customer visibility</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {visible.map((product: Record<string, unknown>) => {
                const cats = (product.categories as { id: string }[]) || [];
                const brand = (product.collection as { id: string; title: string } | null) || null;
                const stock = totalStock(product);
                const status = product.status as string;
                const isPublished = status === "published";
                return (
                  <tr key={product.id as string} className="hover:bg-gray-100">
                    <td className="px-4 py-2.5">
                      {product.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.thumbnail as string}
                          alt=""
                          className="h-9 w-9 rounded-md border border-gray-200 object-contain"
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-md border border-dashed border-gray-300" title="No image" />
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-medium">
                      <Link href={`/products/${product.id as string}`} className="text-gray-900 hover:underline">
                        {product.title as string}
                      </Link>
                      <div className="font-mono text-xs font-normal text-gray-500">{product.handle as string}</div>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-600">
                      {cats.length ? (
                        cats.map((c) => categoryName.get(c.id) || "-").join(", ")
                      ) : (
                        <span className="text-gray-500">None</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-600">
                      {brand ? brand.title : <span className="text-gray-500">None</span>}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-medium tabular-nums ${
                        stock <= LOW_STOCK_THRESHOLD ? "text-amber-800" : "text-gray-700"
                      }`}
                    >
                      {stock}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge tone={isPublished ? "live" : "draft"}>
                        {isPublished ? "Published" : "Draft"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-2.5">
                      <VisibilityToggle id={product.id as string} status={status} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        href={`/products/${product.id as string}`}
                        className="inline-flex h-9 items-center justify-center rounded-md border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-100"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        basePath="/products"
        query={{
          category: filters.category,
          brand: filters.brand,
          status: filters.status,
          q: filters.q,
          low_stock: filters.low_stock,
        }}
        page={page}
        pageSize={PRODUCT_PAGE_SIZE}
        total={count}
      />
    </div>
  );
}
