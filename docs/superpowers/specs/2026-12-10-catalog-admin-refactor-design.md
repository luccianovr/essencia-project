# Refactor del panel de catálogo — Diseño

**Fecha:** 2026-12-10
**Proyecto:** Essencia Perfumería
**Estado:** Aprobado
**Reemplaza parcialmente a:** `2026-06-22-supabase-products-admin-design.md`

---

## 1. Intención

Un único administrador necesita hacer el CRUD del catálogo de perfumes desde `/admin`, de forma segura y sin depender del repo: cargar un perfume nuevo (con su foto) no debe requerir tocar código ni redesplegar.

El panel actual existe pero tiene problemas:

1. **Auth rota.** `middleware.ts` sólo comprueba que *exista* la cookie `admin_session`; cualquiera puede crearla a mano. Las Server Actions (`app/admin/actions.ts`) no verifican auth: son invocables directamente.
2. **Datos que se contradicen.** `price` es texto (`"$15.000"`); `stock_status` y `badge` se eligen a mano, independientes de `stock_count`.
3. **Imágenes en el repo.** Se escribe una ruta a mano y el archivo tiene que estar en `/public/images` → redeploy.
4. **Sin validación.** Errores de Supabase hacen `throw` y rompen la página.

## 2. Objetivos / No objetivos / Anti-objetivos

**Objetivos**
- Auth que no se pueda falsificar, verificada en middleware **y** en cada Server Action.
- Precio numérico; estado de stock derivado de la cantidad.
- Subida de imagen desde el formulario a Supabase Storage.
- Validación server-side con errores mostrados en el formulario.
- Migrar las imágenes y datos existentes una sola vez.

**No objetivos**
- Multiusuario, roles, Supabase Auth.
- Backend/API separado.
- Carrito, pedidos, notificaciones.
- Rate limiting del login (ver §9).

**Anti-objetivos** (fallaría aunque "funcione")
- Cambiar el aspecto del sitio público. *Excepción aprobada por el usuario:* las etiquetas y el color del stock pasan a derivarse de la cantidad, así que algunas tarjetas cambian (p. ej. 212 Sexy pierde "Pocas unidades", Sauvage la gana; un producto nuevo con poco stock muestra "Pocas unidades" en vez de "Nuevo").
- Que el sitio público quede caído o sin fotos durante la migración.
- Exponer `SUPABASE_SERVICE_ROLE_KEY` o el secreto de sesión al navegador.

## 3. Restricciones

- Next.js 14.2 (App Router), Supabase free tier, deploy en Vercel.
- Vercel limita el body de una función a ~4.5 MB → imágenes ≤ 4 MB.
- `middleware.ts` corre en Edge runtime → la firma de la cookie debe usar Web Crypto (`crypto.subtle`), no `node:crypto`.
- No agregar dependencias nuevas.

## 4. Enfoques considerados

| Enfoque | Trade-off | Decisión |
|---|---|---|
| **A. Login propio con cookie firmada (HMAC)** | Sin dependencias; ~30 líneas de código de seguridad propio | **Elegido por el usuario** |
| B. Supabase Auth + RLS | Seguridad también en la DB; suma `@supabase/ssr` y config en Supabase | Descartado |
| C. Backend/API separado | Infraestructura extra sin beneficio para 1 usuario | Descartado |

## 5. Diseño

### 5.1 Auth (`lib/auth.ts`, nuevo)

- Nueva env var `ADMIN_SESSION_SECRET` (string aleatorio ≥ 32 chars).
- Token de sesión: `<expiraMs>.<hmacSha256Base64url(secret, expiraMs)>`; expira en 24 h.
- `createSessionToken()`, `verifySessionToken(token): Promise<boolean>` — ambas con `crypto.subtle` (sirven en Edge y Node).
- `requireAdmin()`: lee la cookie con `cookies()`, verifica, y si falla hace `redirect("/admin/login")`. **Se llama al inicio de cada Server Action de escritura.**
- `login`: compara la contraseña con `ADMIN_PASSWORD` en tiempo constante (comparar HMACs de ambos valores), setea la cookie (`httpOnly`, `secure` en prod, `sameSite: "strict"`, `maxAge` 24 h).
- `middleware.ts`: reemplaza el chequeo de existencia por `verifySessionToken`.

### 5.2 Esquema de la tabla `products`

Migración SQL en `supabase/migrations/2026-12-10-catalog-refactor.sql`, ejecutada a mano en el SQL editor de Supabase. Se aplica en dos pasos para no romper el sitio en producción (ver §6).

| Columna | Antes | Después |
|---|---|---|
| `price` | `text` `"$15.000"` | `integer` (pesos, `15000`), `check (price >= 0)` |
| `volume` | `text` | `integer`, `check (volume > 0)` |
| `concentration` | `text` | `text`, `check (concentration in ('EDP','EDT'))` |
| `stock_count` | `integer` | igual, `check (stock_count >= 0)` |
| `stock_status` | `text` manual | **eliminada** (se deriva) |
| `badge` | `text` (`new`/`low`/`out`) | **eliminada** |
| `is_new` | — | `boolean not null default false` (lo único manual del badge) |
| `image` | ruta `/images/x.png` | URL pública de Supabase Storage o `null` |
| `categories` | `text[]` | igual, `check (categories <@ array['hombre','mujer','unisex'] and cardinality(categories) > 0)` |
| `id`, `brand`, `name`, `description`, `emoji` | | sin cambios |

**Derivación (en `mapProduct`, un solo lugar):**
- `stockStatus`: `0` → `out-of-stock`; `1..3` → `low-stock`; `>3` → `in-stock`. *(Derivación automática aprobada por el usuario; umbral 3 propuesto por el diseñador y no objetado. Constante `LOW_STOCK_THRESHOLD` en `lib/supabase.ts`.)*
- `badge`: `out-of-stock` → `"out"`; si no, `low-stock` → `"low"`; si no, `is_new` → `"new"`; si no, ninguno.
- `price` para mostrar: `formatPrice(n)` con `Intl.NumberFormat("es-AR")` → `"$15.000"`.

`types/index.ts`: `Product.price` pasa a `number`; se agrega `isNew: boolean`. `stockStatus` y `badge` siguen en el tipo (derivados), así `ProductCard` sólo cambia en la línea del precio.

### 5.3 Imágenes (Supabase Storage)

- Bucket público `product-images` (creado en la migración SQL: `insert into storage.buckets`). Lectura pública; escritura sólo con service role.
- Formulario: `<input type="file" accept="image/png,image/jpeg,image/webp">`. Al editar se muestra la imagen actual; si no se elige archivo, se conserva.
- Server Action valida tipo y tamaño (≤ 4 MB), sube a `products/<id>-<timestamp>.<ext>` y guarda la URL pública.
- Al reemplazar una imagen o borrar el producto, se borra el archivo anterior del bucket (si falla el borrado del archivo, se loguea y no se bloquea la operación).
- `next.config.mjs`: `images.remotePatterns` para `<project>.supabase.co/storage/v1/object/public/**`; `experimental.serverActions.bodySizeLimit: "5mb"`.

### 5.4 Server Actions y formularios

- `createProduct` / `updateProduct` pasan a firma de `useFormState`: `(prevState, formData) => Promise<{ errors?: Record<string,string> }>`. Con éxito → `revalidatePath("/")`, `revalidatePath("/admin")`, `redirect("/admin")`.
- Validación manual (sin librería) en `parseProduct(formData)`: requeridos, enteros ≥ 0, `id` slug `^[a-z0-9-]+$`, al menos una categoría, imagen tipo/tamaño. Devuelve errores por campo.
- Errores de Supabase (p. ej. `id` duplicado → código `23505`) se traducen a un error de formulario, no a `throw`.
- `ProductFields` pasa a client component con `useFormState` + `useFormStatus` (botón deshabilitado mientras guarda) y muestra el error bajo cada campo.
- Campos del formulario: se quitan `stock_status` y `badge`; se agrega checkbox "Nuevo" (`is_new`); `price` y `volume` pasan a `type="number"`; `image` pasa a file input.
- `deleteProduct`: `requireAdmin()`, borra la fila y la imagen.
- Lecturas del admin (`/admin`, `/admin/[id]/edit`) usan el cliente anon como hoy (lectura es pública).

### 5.5 Tabla del admin (`/admin`)

Columnas: Marca, Nombre, Precio (formateado), Stock, Estado (derivado), Nuevo (sí/—). Sin cambios de layout.

## 6. Migración (orden para no romper producción)

1. **SQL paso 1 (aditivo):** crear bucket, agregar columnas nuevas `price_int`, `volume_int`, `is_new`; backfill (`price_int = regexp_replace(price,'\D','','g')::int`, `is_new = (badge = 'new')`).
   Además, idempotente: `alter table products enable row level security` + policy `select` para `anon` (se crea sólo si no existe) en el mismo script, para que nunca quede RLS activo sin lectura pública. El bucket sólo lleva policy de lectura pública; sin policies de escritura (sólo service role escribe). *(Decisión del diseñador: no sabemos si RLS ya está activo; así queda garantizado en cualquier caso. Sin esto, la anon key pública permitiría escribir saltándose el panel.)*
1b. **Deploy de `next.config.mjs`** con `images.remotePatterns` para Supabase, antes del paso 2, para que el sitio actual pueda mostrar las URLs nuevas en cuanto existan.
2. **Script `scripts/migrate-images.ts`** (reemplaza a `scripts/seed.ts`): por cada producto con `image` que empieza con `/images/`, sube `public/images/<archivo>` al bucket y actualiza `image` con la URL pública. Idempotente (saltea los que ya son URL).
3. **Deploy del código nuevo**, que lee las columnas nuevas.
4. **SQL paso 2 (destructivo):** drop `price`, `volume`, `stock_status`, `badge`; rename `price_int`→`price`, `volume_int`→`volume`; agregar los `check`. Coordinado con un deploy que ya use los nombres finales.
   *(Alternativa más simple aceptable: hacer 3+4 juntos en una ventana corta si el sitio puede estar caído un par de minutos — decisión del usuario al ejecutar.)*
5. Borrar de `public/images/` sólo las imágenes de productos ya migradas (no las del Hero u otras secciones), y borrar `lib/constants.ts` (`PRODUCTS`) y `scripts/seed.ts`.

## 7. Variables de entorno

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=      # server-only
ADMIN_PASSWORD=
ADMIN_SESSION_SECRET=           # nueva, ≥ 32 chars aleatorios
```

## 8. Verificación

- Un test con asserts (`scripts/check.ts`, `npx tsx`) para la lógica no trivial: firmar/verificar token (válido, alterado, expirado), derivación de `stockStatus`/`badge`, `formatPrice`, `parseProduct` (casos válidos e inválidos).
- Manual: `insert` con la anon key vía REST → rechazado; cookie inventada → redirige a login; crear/editar/borrar con imagen; el sitio público se ve igual.

## 9. Fuera de alcance / deuda conocida

- Rate limiting del login: sin él, la contraseña es atacable por fuerza bruta. Mitigación: contraseña larga. Agregar si el panel se expone más.
- Redimensionar/optimizar imágenes al subir (lo hace `next/image` al servir).
- Historial de cambios / papelera.
