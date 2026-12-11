"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { SESSION_COOKIE, createSessionToken, passwordMatches } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { requireAdmin } from "@/lib/require-admin";
import { parseProduct, type FormErrors } from "@/lib/product-form";
import { uploadProductImage, deleteProductImage } from "@/lib/storage";

export async function login(formData: FormData) {
  const password = formData.get("password") as string;
  const secret = process.env.ADMIN_SESSION_SECRET;
  const expected = process.env.ADMIN_PASSWORD;

  if (!password || !secret || !expected || !(await passwordMatches(password, expected, secret))) {
    redirect("/admin/login?error=1");
  }

  cookies().set(SESSION_COOKIE, await createSessionToken(secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 24,
    path: "/",
  });

  redirect("/admin");
}

export async function logout() {
  cookies().delete(SESSION_COOKIE);
  redirect("/admin/login");
}

export type FormState = { errors?: FormErrors };

const GENERIC: FormState = { errors: { form: "No se pudo guardar. Intentá de nuevo." } };

function done(): never {
  revalidatePath("/");
  revalidatePath("/admin");
  redirect("/admin");
}

export async function createProduct(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const { row, image, errors } = parseProduct(fd);
  if (Object.keys(errors).length) return { errors };

  let url: string | null = null;
  let failure: FormState | null = null;
  try {
    if (image) url = await uploadProductImage(row.id, image);
    const { error } = await supabaseAdmin.from("products").insert({ ...row, ...(url && { image: url }) });
    if (error) {
      if (url) await deleteProductImage(url);
      if (error.code === "23505") failure = { errors: { id: "Ya existe un producto con ese ID" } };
      else { console.error("createProduct failed", error); failure = GENERIC; }
    }
  } catch (e) {
    console.error("createProduct failed", e);
    failure = GENERIC;
  }
  if (failure) return failure;
  done();
}

export async function updateProduct(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const { row, image, errors } = parseProduct(fd);
  if (Object.keys(errors).length) return { errors };

  let failure: FormState | null = null;
  try {
    const { data: cur } = await supabaseAdmin.from("products").select("image").eq("id", id).single();
    const url = image ? await uploadProductImage(id, image) : null;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _ignored, ...rest } = row;
    const { data: upd, error } = await supabaseAdmin.from("products").update({ ...rest, ...(url && { image: url }) }).eq("id", id).select("id");
    if (error) {
      if (url) await deleteProductImage(url);
      console.error("updateProduct failed", error);
      failure = GENERIC;
    } else if (!upd?.length) {
      if (url) await deleteProductImage(url);
      failure = { errors: { form: "El producto ya no existe." } };
    } else if (url) await deleteProductImage(cur?.image);
  } catch (e) {
    console.error("updateProduct failed", e);
    failure = GENERIC;
  }
  if (failure) return failure;
  done();
}

export async function deleteProduct(id: string): Promise<void> {
  await requireAdmin();
  const { data: cur } = await supabaseAdmin.from("products").select("image").eq("id", id).single();
  const { error } = await supabaseAdmin.from("products").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await deleteProductImage(cur?.image);
  revalidatePath("/");
  revalidatePath("/admin");
}
