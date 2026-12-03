import { redirect } from "next/navigation";
import { getAuthToken } from "@/lib/auth";
import { getCatalogOptions } from "@/lib/data/admin";
import { PageHeader } from "@/components/ui/page-header";
import { NewProductForm } from "./new-product-form";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const token = await getAuthToken();
  if (!token) redirect("/login");

  const { categories, brands } = await getCatalogOptions(token);

  return (
    <div className="space-y-6">
      <PageHeader
        title="New product"
        description="Creates a hidden draft with one Standard variant. Publish it when it is ready."
        backHref="/products"
        backLabel="Products"
      />
      <NewProductForm categories={categories} brands={brands} />
    </div>
  );
}
