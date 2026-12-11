# Refactor del panel de catálogo — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Objetivo:** CRUD seguro del catálogo en `/admin` con cookie firmada, precio numérico, stock/badge derivados y subida de imágenes a Supabase Storage.

**Arquitectura:** Next.js 14 App Router con Server Actions (sin API aparte). La lógica pura (derivación, formato, validación, firma de sesión) vive en módulos sin dependencias de Supabase para poder testearla con `npx tsx`. Supabase guarda filas e imágenes; el esquema se cambia con SQL que el usuario ejecuta a mano en el SQL editor.

**Tech stack:** Next.js 14.2, React 18 (`useFormState`/`useFormStatus` de `react-dom`), `@supabase/supabase-js` 2, Tailwind, Web Crypto (`crypto.subtle`).

**Spec:** `docs/superpowers/specs/2026-12-10-catalog-admin-refactor-design.md`

## Restricciones globales

- **Git lo ejecuta el usuario.** Los pasos "Commit" muestran los comandos; el implementador NO los corre: los presenta y espera.
- **SQL y scripts contra Supabase los ejecuta el usuario** (SQL editor / `npx tsx` con su `.env.local`). El implementador escribe los archivos y explica qué correr.
- Sin dependencias nuevas.
- `middleware.ts` corre en Edge: nada de `node:crypto` en `lib/auth.ts`; sólo `crypto.subtle` / `TextEncoder`.
- Imágenes: `image/png`, `image/jpeg`, `image/webp`, ≤ 4 MB (`4 * 1024 * 1024`). Bucket `product-images`, ruta `products/<id>-<Date.now()>.<ext>`.
- `LOW_STOCK_THRESHOLD = 3`. `0` → `out-of-stock`; `1..3` → `low-stock`; `>3` → `in-stock`. Badge: out → `"out"`, si no low → `"low"`, si no `is_new` → `"new"`.
- Precio mostrado: `Intl.NumberFormat("es-AR")` con prefijo `$` → `"$15.000"`.
- Sesión: 24 h, cookie `admin_session`, `httpOnly`, `secure` en prod, `sameSite: "strict"`, `path: "/"`.
- Textos de UI en español, mismo estilo Tailwind que el admin actual.
- Tests: un único `scripts/check.ts` con `node:assert/strict`, corrido con `npm run check` (`tsx scripts/check.ts`). Debe imprimir `OK` y salir con código 0.

**Desvíos del spec decididos en el plan** (el implementador no los reabre):
- La lógica pura va en `lib/catalog.ts` (no en `lib/supabase.ts`) porque importar `lib/supabase.ts` crea un cliente y falla sin env vars en los tests. `mapProduct` se mueve ahí.
- Migración en tres hitos en vez de cinco (Tarea 7): el SQL destructivo convierte tipos **in place** (`alter column ... type integer using ...`) y se corre justo antes del deploy del código nuevo. El código viejo contra el esquema nuevo no crashea (sólo muestra precio sin formato y stock sin color unos minutos), así que no hace falta la fase intermedia `price_int`.

## Foco de revisión

1. **Precio escrito con puntos o decimales** (`"15.000"`, `"15.5"`, `"-1"`, `""`): debe dar error de campo claro, nunca guardar `NaN` ni un precio negativo. → test en Tarea 2.
2. **Editar sin elegir imagen nueva** debe conservar la imagen actual, no borrarla. → test en Tarea 2 (`image` es `null` → la acción no toca la columna) y verificación manual en Tarea 5.
3. **`id` duplicado al crear** (error Postgres `23505`) → mensaje en el campo `id`, no página rota. → Tarea 5.
4. **Llamar una Server Action sin cookie o con cookie alterada/expirada** → no escribe nada. → tests de token en Tarea 3 + `requireAdmin()` al inicio de cada acción (Tarea 5).
5. **Imagen de 6 MB o un `.gif`/`.pdf`** → error en el campo `image` y no se escribe ni la fila ni el archivo. → test en Tarea 2.

---

### Task 1: Tipos y lógica de catálogo

**Archivos:**
- Crear: `lib/catalog.ts`
- Crear: `scripts/check.ts`
- Modificar: `types/index.ts`, `package.json` (script `"check": "tsx scripts/check.ts"`)

**Interfaces:**
- Produce:
  - `types/index.ts`: `Product.price: number`, `Product.volume: number`, nuevo `Product.isNew: boolean`. `stockStatus` y `badge` se mantienen (derivados). `Concentration = "EDP" | "EDT"`.
  - `LOW_STOCK_THRESHOLD = 3`
  - `deriveStockStatus(count: number): StockStatus`
  - `deriveBadge(status: StockStatus, isNew: boolean): BadgeVariant | undefined`
  - `formatPrice(n: number): string`
  - `mapProduct(row: Record<string, unknown>): Product` — lee columnas finales `price`, `volume`, `is_new`, `stock_count`, etc. (sin `stock_status`/`badge`).

- [ ] **Paso 1: Escribir el test que falla** en `scripts/check.ts`

```ts
import assert from "node:assert/strict";
import { deriveStockStatus, deriveBadge, formatPrice, mapProduct } from "../lib/catalog";

assert.equal(deriveStockStatus(0), "out-of-stock");
assert.equal(deriveStockStatus(1), "low-stock");
assert.equal(deriveStockStatus(3), "low-stock");
assert.equal(deriveStockStatus(4), "in-stock");
assert.equal(deriveBadge("out-of-stock", true), "out");
assert.equal(deriveBadge("low-stock", true), "low");
assert.equal(deriveBadge("in-stock", true), "new");
assert.equal(deriveBadge("in-stock", false), undefined);
assert.equal(formatPrice(15000), "$15.000");
assert.equal(formatPrice(6000), "$6.000");
const p = mapProduct({ id: "x", brand: "B", name: "N", description: "D", price: 15000, volume: 25,
  concentration: "EDP", image: null, emoji: null, categories: ["hombre"], stock_count: 2, is_new: true });
assert.equal(p.stockStatus, "low-stock");
assert.equal(p.badge, "low");
assert.equal(p.image, undefined);
// (las tareas siguientes agregan sus asserts arriba de esta línea)
console.log("OK");
```

- [ ] **Paso 2:** `npm run check` → falla (`Cannot find module '../lib/catalog'`).
- [ ] **Paso 3:** Implementar `lib/catalog.ts` y actualizar `types/index.ts` con las interfaces de arriba. Usar `Intl.NumberFormat("es-AR").format(n)` con `$` delante.
- [ ] **Paso 4:** `npm run check` → `OK`.
- [ ] **Paso 5: Commit** (lo ejecuta el usuario)

```bash
git add lib/catalog.ts scripts/check.ts types/index.ts package.json
git commit -m "feat: derivación de stock/badge y formato de precio"
```

> `npx tsc --noEmit` va a fallar en los consumidores (`ProductCard`, admin) hasta la Tarea 6; es esperado.

---

### Task 2: Validación del formulario

**Archivos:**
- Crear: `lib/product-form.ts`
- Modificar: `scripts/check.ts`

**Interfaces:**
- Consume: `Category`, `Concentration` de `types/index.ts`.
- Produce:
  - `MAX_IMAGE_BYTES = 4 * 1024 * 1024`, `IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"]`
  - `type ProductRow = { id; brand; name; description; price: number; volume: number; concentration: Concentration; emoji: string | null; categories: Category[]; stock_count: number; is_new: boolean }`
  - `type FormErrors = Partial<Record<keyof ProductRow | "image" | "form", string>>`
  - `parseProduct(fd: FormData): { row: ProductRow; image: File | null; errors: FormErrors }` — `image` es `null` si el input vino vacío (`File` con `size === 0`) → la acción no toca la columna `image`.

Reglas: todos los textos `trim()` y requeridos salvo `emoji`; `id` cumple `^[a-z0-9-]+$`; `price` y `stock_count` enteros ≥ 0 (sólo dígitos, `/^\d+$/`); `volume` entero > 0; `concentration` ∈ `EDP|EDT`; ≥ 1 categoría, todas ∈ `hombre|mujer|unisex`; `is_new` = checkbox presente; imagen con tipo y tamaño válidos.

- [ ] **Paso 1: Agregar tests** a `scripts/check.ts` con un helper `fd(overrides)` que arma un `FormData` válido:
  - válido → `errors` vacío, `row.price === 15000`, `row.is_new === false`, `image === null` (sin archivo).
  - `price: "15.000"`, `"15.5"`, `"-1"`, `""` → `errors.price` definido.
  - `id: "Dior Sauvage"` → `errors.id`.
  - sin `categories` → `errors.categories`.
  - `image: new File([new Uint8Array(5 * 1024 * 1024)], "a.png", { type: "image/png" })` → `errors.image`.
  - `image: new File(["x"], "a.gif", { type: "image/gif" })` → `errors.image`.
  - `image: new File(["x"], "a.webp", { type: "image/webp" })` → sin error, `image` no null.
- [ ] **Paso 2:** `npm run check` → falla.
- [ ] **Paso 3:** Implementar `lib/product-form.ts`.
- [ ] **Paso 4:** `npm run check` → `OK`.
- [ ] **Paso 5: Commit** (usuario)

```bash
git add lib/product-form.ts scripts/check.ts
git commit -m "feat: validación server-side del formulario de producto"
```

---

### Task 3: Sesión firmada y login

**Archivos:**
- Crear: `lib/auth.ts`
- Modificar: `middleware.ts`, `app/admin/actions.ts` (sólo `login`/`logout`), `scripts/check.ts`

**Interfaces:**
- Produce:
  - `SESSION_COOKIE = "admin_session"`, `SESSION_TTL_MS = 24 * 60 * 60 * 1000`
  - `createSessionToken(secret: string, now?: number): Promise<string>` → `"<expiraMs>.<hmacBase64url>"`
  - `verifySessionToken(token: string | undefined, secret: string, now?: number): Promise<boolean>`
  - `passwordMatches(input: string, expected: string, secret: string): Promise<boolean>` — compara HMAC(input) con HMAC(expected) byte a byte en tiempo constante (XOR acumulado).
  - `requireAdmin(): Promise<void>` — **en otro archivo, `lib/require-admin.ts`**, porque usa `next/headers`/`next/navigation` y no debe importarse en `check.ts`: lee la cookie, verifica con `process.env.ADMIN_SESSION_SECRET!`, `redirect("/admin/login")` si falla.

- [ ] **Paso 1: Tests** en `scripts/check.ts` (todos `await`, envolver el archivo en un `async main()` si hace falta):
  - token recién creado → `true`.
  - token con un carácter de la firma cambiado → `false`.
  - token con `expiraMs` cambiado → `false`.
  - `verifySessionToken(t, s, ahora + SESSION_TTL_MS + 1)` → `false`.
  - otro secreto → `false`; `undefined` / `""` / `"authenticated"` → `false`.
  - `passwordMatches("abc","abc",s)` → `true`; `("abd","abc",s)` → `false`; `("","abc",s)` → `false`.
- [ ] **Paso 2:** `npm run check` → falla.
- [ ] **Paso 3:** Implementar `lib/auth.ts` (HMAC-SHA256 vía `crypto.subtle.importKey`/`sign`) y `lib/require-admin.ts`.
- [ ] **Paso 4:** `middleware.ts` usa `verifySessionToken(cookie, process.env.ADMIN_SESSION_SECRET!)`. `login` usa `passwordMatches` y setea la cookie con `createSessionToken`. Si falta `ADMIN_SESSION_SECRET` o `ADMIN_PASSWORD`, `login` redirige con error (nunca autentica).
- [ ] **Paso 5:** `npm run check` → `OK`.
- [ ] **Paso 6: Verificación manual** (`npm run dev`, con `ADMIN_SESSION_SECRET` en `.env.local`): en DevTools crear cookie `admin_session=authenticated` → `/admin` redirige a login; login real → entra.
- [ ] **Paso 7: Commit** (usuario)

```bash
git add lib/auth.ts lib/require-admin.ts middleware.ts app/admin/actions.ts scripts/check.ts
git commit -m "fix: sesión de admin firmada con HMAC"
```

---

### Task 4: SQL paso 1 + config de imágenes (primer deploy)

**Archivos:**
- Crear: `supabase/migrations/2026-12-10-1-additive.sql`
- Modificar: `next.config.mjs`

Contenido del SQL (idempotente, todo con `if not exists` / `on conflict do nothing`):
- `alter table products add column if not exists is_new boolean not null default false;` + `update products set is_new = (badge = 'new');`
- `alter table products enable row level security;` + policy `"public read products"` `for select to anon, authenticated using (true)` creada sólo si no existe (bloque `do $$ ... if not exists (select 1 from pg_policies where tablename='products' and policyname=...) ... $$`).
- `insert into storage.buckets (id, name, public) values ('product-images','product-images', true) on conflict (id) do nothing;` — sin policies de escritura (sólo service role).

`next.config.mjs`:
- `images.remotePatterns: [{ protocol: "https", hostname: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname, pathname: "/storage/v1/object/public/**" }]`
- `experimental.serverActions.bodySizeLimit: "5mb"`

- [ ] **Paso 1:** Escribir ambos archivos.
- [ ] **Paso 2 (usuario):** hacer primero el commit del Paso 5 en la rama; después llevar sólo `next.config.mjs` a `main` (`git checkout main && git checkout refactor/catalog-admin -- next.config.mjs`) y correr `npm run build` ahí → OK. (En la rama el build puede fallar hasta la Tarea 6; es esperado.)
- [ ] **Paso 3 (usuario):** correr el SQL en Supabase. Verificar: con la anon key, `curl -X POST "$URL/rest/v1/products" -H "apikey: $ANON" -H "Authorization: Bearer $ANON" -H "Content-Type: application/json" -d '{"id":"x"}'` → 401/403 (RLS). El sitio público sigue mostrando productos.
- [ ] **Paso 4 (usuario):** desplegar **sólo** `next.config.mjs` a producción (cherry-pick a `main` o PR aparte) y agregar `ADMIN_SESSION_SECRET` en Vercel (`openssl rand -base64 48`).
- [ ] **Paso 5: Commit** (usuario)

```bash
git add supabase/migrations/2026-12-10-1-additive.sql next.config.mjs
git commit -m "chore: RLS, bucket de imágenes y remotePatterns"
```

---

### Task 5: Server Actions y formularios del admin

**Archivos:**
- Crear: `lib/storage.ts`
- Modificar: `app/admin/actions.ts`, `app/admin/_components/ProductFields.tsx`, `app/admin/new/page.tsx`, `app/admin/[id]/edit/page.tsx`, `app/admin/_components/DeleteButton.tsx`, `app/admin/page.tsx`

**Interfaces:**
- Consume: `parseProduct`, `FormErrors` (Tarea 2); `requireAdmin` (Tarea 3); `mapProduct`, `formatPrice` (Tarea 1); `supabaseAdmin` (existente).
- Produce:
  - `lib/storage.ts`: `BUCKET = "product-images"`; `uploadProductImage(id: string, file: File): Promise<string>` (devuelve URL pública); `deleteProductImage(url: string | null | undefined): Promise<void>` — no-op si la URL no es del bucket; si falla, `console.error` y sigue.
  - `type FormState = { errors?: FormErrors }`
  - `createProduct(prev: FormState, fd: FormData): Promise<FormState>`
  - `updateProduct(id: string, prev: FormState, fd: FormData): Promise<FormState>` — el `id` del form se ignora; se usa el bindeado.
  - `deleteProduct(id: string): Promise<void>`

Comportamiento:
- Toda acción empieza con `await requireAdmin()`.
- Con `errors` no vacío → devolver `{ errors }` sin tocar DB ni Storage.
- Create: si hay imagen, subir primero; insertar; si el insert falla, borrar la imagen recién subida. `23505` → `{ errors: { id: "Ya existe un producto con ese ID" } }`. Otro error → `{ errors: { form: "No se pudo guardar. Intentá de nuevo." } }` + `console.error`.
- Update: leer `image` actual; si hay imagen nueva, subir, actualizar con la URL nueva, y **después** `deleteProductImage(vieja)`. Sin imagen nueva → no incluir `image` en el update.
- Delete: leer `image`, borrar fila, `deleteProductImage`.
- Éxito → `revalidatePath("/")`, `revalidatePath("/admin")`, `redirect("/admin")`.
- `ProductFields` → `"use client"`, recibe `action` y `product?`; usa `useFormState(action, {})`, envuelve su propio `<form encType="multipart/form-data">` y botón con `useFormStatus` (deshabilitado + "Guardando…"). Error bajo cada campo (`text-red-400 text-xs`) y `errors.form` arriba. Campos: se quitan `stock_status` y `badge`; se agrega checkbox `is_new` ("Nuevo"); `price`/`volume` `type="number" min step="1"`; `image` `type="file" accept="image/png,image/jpeg,image/webp"` con preview `<img>` de la actual al editar.
- `new/page.tsx` y `[id]/edit/page.tsx` sólo pasan `action` (`createProduct` / `updateProduct.bind(null, id)`) y `product`; usan `mapProduct` de `lib/catalog`.
- `/admin` tabla: columnas Marca, Nombre, Precio (`formatPrice`), Stock, Estado (derivado), Nuevo ("Sí"/"—").

- [ ] **Paso 1:** Implementar `lib/storage.ts` y las acciones.
- [ ] **Paso 2:** Implementar formulario y páginas.
- [ ] **Paso 3:** `npx tsc --noEmit` sin errores en `app/admin/**` y `lib/**`.
- [ ] **Paso 4: Verificación manual** — requiere el esquema final, así que se hace en la Tarea 7 entre el Paso 2 y el Paso 3 (o antes, contra un segundo proyecto Supabase de prueba si el usuario lo tiene). Lista:
  - crear con imagen → aparece en `/admin` y `/` con la foto;
  - crear con `id` existente → error en el campo, el resto del form no se pierde;
  - editar sin elegir imagen → la foto sigue;
  - editar con imagen nueva → foto nueva, archivo viejo desaparece del bucket;
  - borrar → fila y archivo desaparecen;
  - imagen de > 4 MB → error en el campo.
- [ ] **Paso 5: Commit** (usuario)

```bash
git add lib/storage.ts app/admin
git commit -m "feat: CRUD de catálogo con validación y subida de imágenes"
```

---

### Task 6: Sitio público

**Archivos:**
- Modificar: `app/page.tsx`, `components/shared/ProductCard.tsx`, `lib/supabase.ts` (quitar `mapProduct`, queda sólo el cliente)

**Interfaces:**
- Consume: `mapProduct`, `formatPrice` de `lib/catalog`.

- [ ] **Paso 1:** `app/page.tsx` importa `mapProduct` de `lib/catalog`. `ProductCard` muestra `formatPrice(product.price)`. Nada más cambia visualmente.
- [ ] **Paso 2:** `npx tsc --noEmit` y `npm run build` sin errores. `npm run check` → `OK`.
- [ ] **Paso 3:** `grep -rn "stock_status\|\.badge\b\|price_int" app components lib` → sólo usos del `badge` derivado en `ProductCard`.
- [ ] **Paso 4: Commit** (usuario)

```bash
git add app/page.tsx components/shared/ProductCard.tsx lib/supabase.ts
git commit -m "refactor: sitio público usa precio numérico y stock derivado"
```

---

### Task 7: Migración de datos e imágenes, corte y limpieza

**Archivos:**
- Crear: `supabase/migrations/2026-12-10-2-types.sql`, `scripts/migrate-images.ts`
- Borrar: `scripts/seed.ts`, `lib/constants.ts`, y en `public/images/` sólo los archivos migrados
- Modificar: `docs/superpowers/specs/2026-06-22-supabase-products-admin-design.md` (una línea arriba: "Reemplazado parcialmente por 2026-12-10-catalog-admin-refactor-design.md")

`scripts/migrate-images.ts` (carga `.env.local` con `dotenv`, usa service role; reutiliza `BUCKET` de `lib/storage.ts` — si importar `lib/storage.ts` arrastra `supabaseAdmin` sin env, copiar la constante):
- para cada fila con `image` que empieza con `/images/`: leer `public<image>`, subir a `products/<id>-<Date.now()>.<ext>` con su content-type, `update image = publicUrl`. Las que ya son URL se saltean (idempotente). Si el archivo local no existe → loguear y seguir.
- Al final imprime `migradas N, salteadas M, faltantes [ids]` y la lista de archivos locales que ya se pueden borrar.

`2026-12-10-2-types.sql`:
- `alter table products alter column price type integer using nullif(regexp_replace(price, '\D', '', 'g'), '')::integer;`
- `alter table products alter column volume type integer using nullif(regexp_replace(volume, '\D', '', 'g'), '')::integer;`
- `drop column if exists stock_status, drop column if exists badge;`
- checks: `price >= 0`, `volume > 0`, `stock_count >= 0`, `concentration in ('EDP','EDT')`, `cardinality(categories) > 0 and categories <@ array['hombre','mujer','unisex']::text[]`.
- Antes de los `alter`, un `select id, price, volume from products where price !~ '^\$?[\d.]+$' or volume !~ '^\d+$';` comentado como "debe devolver 0 filas".

Orden de ejecución (usuario), con la Tarea 4 ya desplegada:
- [ ] **Paso 1:** `npx tsx scripts/migrate-images.ts` → todas migradas; `/` en producción sigue mostrando fotos (ahora desde Supabase).
- [ ] **Paso 2:** correr el `select` de control → 0 filas. Correr `2026-12-10-2-types.sql`. Luego, con `npm run dev` en la rama, hacer la verificación manual de la Tarea 5 (Paso 4) y revisar `/`.
- [ ] **Paso 3:** desplegar la rama (merge a `main`). Entre el Paso 2 y este, el sitio viejo muestra precio sin formato: es esperado y dura lo que el deploy.
- [ ] **Paso 4:** smoke test en producción: `/` muestra precios `$15.000` y fotos; `/admin` CRUD completo (lista de la Tarea 5, Paso 4).
- [ ] **Paso 5:** borrar `scripts/seed.ts`, `lib/constants.ts` y los archivos de `public/images/` listados por el script. `npm run build` → OK.
- [ ] **Paso 6: Commit** (usuario)

```bash
git add -A supabase scripts lib public/images docs
git commit -m "chore: migrar imágenes a Supabase Storage y limpiar datos estáticos"
```
