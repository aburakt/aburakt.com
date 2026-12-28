#!/usr/bin/env node
// pstack verify-kur: verify/checks.json'daki her satırı build çıktısında (ya da BASE_URL'de) ölçer.
//   node scripts/verify.mjs            build alır, dist'ten okur (PB gerekmez, repo içeriğiyle)
//   VERIFY_SKIP_BUILD=1 node ...       mevcut build çıktısını ölçer
//   BASE_URL=https://... node ...      canlı/önizleme adresine karşı (build almaz)
// Yeni özellik eklenince satır önce checks.json'a, sonra verify/FEATURES.md'ye yazılır.
import { execSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const cfg = JSON.parse(readFileSync(path.join(ROOT, "verify/checks.json"), "utf8"));
const BASE = (process.env.BASE_URL ?? "").replace(/\/+$/, "");

if (!BASE && process.env.VERIFY_SKIP_BUILD !== "1") {
  execSync(cfg.build, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...(cfg.buildEnv ?? {}) } });
}

const DIST = path.join(ROOT, cfg.dist);
const fromDist = (p) => {
  const clean = decodeURI(p.split("?")[0]);
  const candidates = clean.endsWith("/") ? [`${clean}index.html`] : [clean, `${clean}.html`, `${clean}/index.html`];
  for (const c of candidates) {
    const f = path.join(DIST, c);
    if (existsSync(f)) return { status: 200, body: readFileSync(f, "utf8") };
  }
  const nf = path.join(DIST, "404.html");
  return { status: 404, body: existsSync(nf) ? readFileSync(nf, "utf8") : "" };
};
const fromBase = async (p) => {
  const res = await fetch(BASE + p, { redirect: "manual" });
  return { status: res.status, body: await res.text() };
};

let failed = 0;
for (const c of cfg.checks) {
  if (BASE && c.local) continue;
  const want = c.status ?? 200;
  let r;
  try {
    r = BASE ? await fromBase(c.path) : fromDist(c.path);
  } catch (e) {
    r = { status: 0, body: String(e) };
  }
  const errs = [];
  if (r.status !== want) errs.push(`${r.status} döndü, ${want} bekleniyordu`);
  for (const s of c.has ?? []) if (!r.body.includes(s)) errs.push(`yok: ${JSON.stringify(s)}`);
  for (const s of c.hasNot ?? []) if (r.body.includes(s)) errs.push(`olmamalı: ${JSON.stringify(s)}`);
  if (errs.length) {
    failed++;
    console.log(`❌ ${c.name} (${c.path}): ${errs.join("; ")}`);
  } else console.log(`✅ ${c.name}`);
}
console.log(failed ? `\n${failed}/${cfg.checks.length} kontrol kırmızı` : `\n${cfg.checks.length} kontrol yeşil`);

// Klavye akışları gerçek tarayıcıda (gezinme, vim, typing); canlıya karşı: BASE_URL=... node verify/keys.mjs
if (!BASE) {
  console.log("");
  if (spawnSync(process.execPath, [path.join(ROOT, "verify/keys.mjs")], { stdio: "inherit" }).status !== 0) failed++;
}
process.exit(failed ? 1 : 0);
