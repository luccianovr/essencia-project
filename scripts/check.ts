import assert from "node:assert/strict";
import { parseProduct } from "../lib/product-form";
import { createSessionToken, verifySessionToken, passwordMatches, SESSION_TTL_MS } from "../lib/auth";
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

function fd(o: Record<string, string | string[] | File | null> = {}) {
  const base: Record<string, string | string[] | File | null> = { id: "dior-sauvage", brand: "Dior", name: "Sauvage",
    description: "Fresco", price: "15000", volume: "25", concentration: "EDP", categories: ["hombre"],
    stock_count: "5", is_new: null, image: null };
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...base, ...o })) {
    if (v === null) continue;
    for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  }
  return parseProduct(f);
}
const ok = fd();
assert.deepEqual(ok.errors, {});
assert.equal(ok.row.price, 15000);
assert.equal(ok.row.is_new, false);
assert.equal(ok.image, null);
assert.equal(fd({ is_new: "on" }).row.is_new, true);
for (const price of ["15.000", "15.5", "-1", ""]) assert.ok(fd({ price }).errors.price, price);
assert.ok(fd({ id: "Dior Sauvage" }).errors.id);
assert.ok(fd({ categories: [] }).errors.categories);
assert.ok(fd({ categories: ["x"] }).errors.categories);
assert.ok(fd({ volume: "0" }).errors.volume);
assert.ok(fd({ concentration: "EDC" }).errors.concentration);
assert.ok(fd({ brand: "  " }).errors.brand);
assert.ok(fd({ image: new File([new Uint8Array(5 * 1024 * 1024)], "a.png", { type: "image/png" }) }).errors.image);
assert.ok(fd({ image: new File(["x"], "a.gif", { type: "image/gif" }) }).errors.image);
const w = fd({ image: new File(["x"], "a.webp", { type: "image/webp" }) });
assert.equal(w.errors.image, undefined);
assert.ok(w.image);
assert.equal(fd({ image: new File([], "") }).image, null);
(async () => {
  const s = "secret", now = 1_700_000_000_000;
  const t = await createSessionToken(s, now);
  assert.equal(await verifySessionToken(t, s, now), true);
  const [exp, sig] = t.split(".");
  const flip = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
  assert.equal(await verifySessionToken(`${exp}.${flip}`, s, now), false);
  assert.equal(await verifySessionToken(`${Number(exp) + 1}.${sig}`, s, now), false);
  assert.equal(await verifySessionToken(t, s, now + SESSION_TTL_MS + 1), false);
  assert.equal(await verifySessionToken(t, "otro", now), false);
  for (const bad of [undefined, "", "authenticated", "x.y", `${exp}.`, `abc.${sig}`]) {
    assert.equal(await verifySessionToken(bad, s, now), false);
  }
  assert.equal(await passwordMatches("abc", "abc", s), true);
  assert.equal(await passwordMatches("abd", "abc", s), false);
  assert.equal(await passwordMatches("", "abc", s), false);
  // (las tareas siguientes agregan sus asserts arriba de esta línea)
  console.log("OK");
})();
