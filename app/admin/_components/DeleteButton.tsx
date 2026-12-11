"use client";

import { deleteProduct } from "@/app/admin/actions";

interface DeleteButtonProps {
  id: string;
  name: string;
}

export function DeleteButton({ id, name }: DeleteButtonProps) {
  async function handleClick() {
    if (!confirm(`¿Eliminar "${name}"? Esta acción no se puede deshacer.`)) {
      return;
    }
    try {
      await deleteProduct(id);
    } catch {
      alert("No se pudo eliminar. Intentá de nuevo.");
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="text-xs text-red-400 hover:underline font-sans"
    >
      Eliminar
    </button>
  );
}
