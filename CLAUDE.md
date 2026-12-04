# aburakt.com

Kişisel site ve portfolyo: bun monorepo, `apps/web` (Astro, Cloudflare), `apps/api` (Cloudflare Worker). Lint ve format Biome (`biome.json`).

@docs/lessons.md

## Komutlar (bun)
- `bun install` · `bun run dev` · `bun run build` · `bun run typecheck` · `bun run lint` (bütün kod, eski borç dahil) · `bun run lint:new` (yalnız ana dala göre değişen dosyalar) · `bun run verify`

<!-- kisit-katmani -->
## Kısıt katmanı (pstack)
- Kurallar yorum değil, hata. Lint `bun run lint:new` (Biome, `--changed --since=origin/main`), CI'da her PR'da (`kisit-ts.yml`).
- Kademeli kilit: 2026-12-04'te `biome lint .` 36 hata veriyordu; bu borç affedildi. Dokunulan dosya kurala tabi, dosyaya dokundukça borç erir. Eski kodu toplu düzeltme, kural gevşetme, `biome-ignore` ekleme.
- Aynı düzeltme üçüncü kez yapılıyorsa kural adayıdır. Sırayla: tip/yapı ile imkânsız kıl, lint kuralı ekle, en son buraya yaz.
- Doğruluk: `verify/FEATURES.md` özellik haritası, `bun run verify` (`scripts/verify.mjs`, kontroller `verify/checks.json`) build alıp her satırı ölçer; `BASE_URL=https://...` ile canlıya karşı koşar. Yeni sayfa ikisine birlikte eklenir.
- Karar izi `.audit/` altında tutulur, commit edilmez.
- Ders bankası: `docs/lessons.md` (bu repo); yukarıda içe alınır, her oturum okur. Bir düzeltmeden sonra aynı PR'da satır eklenir ya da sayacı artırılır; iki kez görülen hata kurala çevrilir (pstack-tr `lessons-bank`, `/pstack:correct`).
- `claude/` dallarından açılan PR'larda `.github/workflows/ajan-sinir.yml` (base dalındaki hâliyle) workflow, lint config (`biome.json` dahil), CLAUDE.md, migration değişikliğini kırmızı yapar. Bu dosyalara dokunan `claude/` PR'ında kırmızı ajan-sinir kasıtlıdır; merge kararı insanda.
<!-- /kisit-katmani -->

Bitti tanımı: `bun run lint:new && bun --filter @aburakt/web typecheck && bun run verify` (`apps/api` typecheck 2026-12-04 itibarıyla kırık: `tsconfig.base.json` yok)
