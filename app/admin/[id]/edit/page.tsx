import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { mapProduct } from "@/lib/catalog";
import { updateProduct } from "@/app/admin/actions";
import { ProductFields } from "@/app/admin/_components/ProductFields";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: { id: string };
}) {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", params.id)
    .single();

  if (error || !data) notFound();

  const product = mapProduct(data);

  return (
    <main className="min-h-screen bg-dark text-gold-lt p-6">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Link href="/admin" className="text-muted text-sm hover:text-gold-lt font-sans">
            ← Volver
          </Link>
          <h1 className="font-serif text-gold text-2xl tracking-wide">
            Editar: {product.name}
          </h1>
        </div>

        <ProductFields action={updateProduct.bind(null, product.id)} product={product} />
      </div>
    </main>
  );
}
