"use client";

import { useFormState, useFormStatus } from "react-dom";
import type { Product } from "@/types";
import type { FormState } from "@/app/admin/actions";

const inputClass =
  "bg-card-bg border border-white/10 rounded px-3 py-2 text-gold-lt placeholder:text-muted focus:outline-none focus:border-gold font-sans text-sm w-full";

const labelClass = "block text-muted text-xs font-sans mb-1 uppercase tracking-wider";

const errClass = "text-red-400 text-xs mt-1 font-sans";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="bg-gold text-dark font-sans font-medium py-3 rounded hover:opacity-90 transition-opacity disabled:opacity-50"
    >
      {pending ? "Guardando…" : "Guardar"}
    </button>
  );
}

interface ProductFieldsProps {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  product?: Partial<Product>;
}

export function ProductFields({ action, product }: ProductFieldsProps) {
  const [state, formAction] = useFormState(action, {});
  const errors = state.errors ?? {};
  const disableId = !!product?.id;
  const Err = ({ k }: { k: keyof typeof errors }) =>
    errors[k] ? <p className={errClass}>{errors[k]}</p> : null;
  return (
    <form action={formAction} className="flex flex-col gap-5">
      {errors.form && <p className="text-red-400 text-sm font-sans">{errors.form}</p>}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="id" className={labelClass}>ID (slug)</label>
          <input
            id="id"
            name="id"
            type="text"
            defaultValue={product?.id ?? ""}
            required
            readOnly={disableId}
            placeholder="dior-sauvage"
            className={inputClass + (disableId ? " opacity-50 cursor-not-allowed" : "")}
          />
          <Err k="id" />
        </div>
        <div>
          <label htmlFor="brand" className={labelClass}>Marca</label>
          <input
            id="brand"
            name="brand"
            type="text"
            defaultValue={product?.brand ?? ""}
            required
            placeholder="Dior"
            className={inputClass}
          />
          <Err k="brand" />
        </div>
      </div>

      <div>
        <label htmlFor="name" className={labelClass}>Nombre</label>
        <input
          id="name"
          name="name"
          type="text"
          defaultValue={product?.name ?? ""}
          required
          placeholder="Sauvage"
          className={inputClass}
        />
          <Err k="name" />
      </div>

      <div>
        <label htmlFor="description" className={labelClass}>Descripción</label>
        <textarea
          id="description"
          name="description"
          defaultValue={product?.description ?? ""}
          required
          rows={3}
          className={inputClass}
        />
          <Err k="description" />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label htmlFor="price" className={labelClass}>Precio</label>
          <input
            id="price"
            name="price"
            type="number"
            min="0"
            step="1"
            defaultValue={product?.price ?? ""}
            required
            placeholder="15000"
            className={inputClass}
          />
          <Err k="price" />
        </div>
        <div>
          <label htmlFor="volume" className={labelClass}>Volumen (ml)</label>
          <input
            id="volume"
            name="volume"
            type="number"
            min="1"
            step="1"
            defaultValue={product?.volume ?? ""}
            required
            placeholder="25"
            className={inputClass}
          />
          <Err k="volume" />
        </div>
        <div>
          <label htmlFor="concentration" className={labelClass}>Concentración</label>
          <select
            id="concentration"
            name="concentration"
            defaultValue={product?.concentration ?? "EDP"}
            className={inputClass}
          >
            <option value="EDP">EDP</option>
            <option value="EDT">EDT</option>
          </select>
          <Err k="concentration" />
        </div>
      </div>

      <div>
        <label htmlFor="image" className={labelClass}>Imagen</label>
        {product?.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image} alt="" className="h-24 w-24 object-cover rounded mb-2" />
        )}
        <input
          id="image"
          name="image"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className={inputClass}
        />
        <Err k="image" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="stock_count" className={labelClass}>Cantidad en stock</label>
          <input
            id="stock_count"
            name="stock_count"
            type="number"
            min="0"
            defaultValue={product?.stockCount ?? 0}
            required
            className={inputClass}
          />
          <Err k="stock_count" />
        </div>
        <label className="flex items-center gap-1.5 font-sans text-sm text-muted cursor-pointer self-end pb-2">
          <input type="checkbox" name="is_new" defaultChecked={product?.isNew} className="accent-gold" />
          Nuevo
        </label>
      </div>

      <div>
        <div>
          <fieldset>
            <legend className={labelClass}>Categorías</legend>
            <div className="flex gap-4 mt-2">
              {(["hombre", "mujer", "unisex"] as const).map((cat) => (
                <label key={cat} className="flex items-center gap-1.5 font-sans text-sm text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    name="categories"
                    value={cat}
                    defaultChecked={product?.categories?.includes(cat)}
                    className="accent-gold"
                  />
                  {cat}
                </label>
              ))}
            </div>
          </fieldset>
          <Err k="categories" />
        </div>
      </div>

      <Submit />
    </form>
  );
}
