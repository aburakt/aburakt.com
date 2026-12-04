# Özellikler

Son güncelleme: 2026-12-04. Kaynak `verify/checks.json`; verify komutu (`scripts/verify.mjs`) her satırı build çıktısında, `BASE_URL` verilirse o adreste ölçer. Ölçülen yer `apps/web/dist` (`bun run build`). Yeni özellik eklenince satır önce `checks.json`'a, sonra buraya yazılır.

| özellik | nasıl ulaşılır | çalışıyor demek |
|---|---|---|
| Ana sayfa | `GET /` | 200; içerir `<html lang="tr"`, `Güçlü dijital platformlar inşa eden full-stack gel` |
| Ben Ahmet Burak Tekin, Türkiye'nin kamu sektörüne güvenilir  | `GET /about/` | 200; içerir `<html lang="tr"`, `Hakkımda \| Ahmet Burak Tekin` |
| Articles | `GET /articles/` | 200; içerir `<html lang="tr"`, `Articles` |
| Delivering Analytics Across 81 Provinces | `GET /articles/analytics-across-81-provinces/` | 200; içerir `<html lang="tr"`, `Delivering Analytics Across 81 Provinces` |
| Ahmet Burak Tekin · CV | `GET /cv/` | 200; içerir `<html lang="tr"`, `Ahmet Burak Tekin · CV` |
| /dashboard/ | `GET /dashboard/` | 200 |
| Full-stack developer building resilient digital platforms. | `GET /en/` | 200; içerir `<html lang="en"`, `Full-stack developer building resilient digital pl` |
| I'm Ahmet Burak Tekin, a front-end-focused full-stack develo | `GET /en/about/` | 200; içerir `<html lang="en"`, `About \| Ahmet Burak Tekin` |
| Articles | `GET /en/articles/` | 200; içerir `<html lang="en"`, `Articles` |
| Ahmet Burak Tekin · CV | `GET /en/cv/` | 200; içerir `<html lang="en"`, `Ahmet Burak Tekin · CV` |
| /en/dashboard/ | `GET /en/dashboard/` | 200 |
| Lab | `GET /en/lab/` | 200; içerir `<html lang="en"`, `Lab` |
| /en/playground/ | `GET /en/playground/` | 200 |
| Portfolio | `GET /en/portfolio/` | 200; içerir `<html lang="en"`, `Portfolio` |
| Lab | `GET /lab/` | 200; içerir `<html lang="tr"`, `Lab` |
| İstatistikler | `GET /lab/stats/` | 200; içerir `<html lang="tr"`, `İstatistikler` |
| Yazma Merkezi | `GET /lab/typing/` | 200; içerir `<html lang="tr"`, `Yazma Merkezi` |
| Yazma Oyunları | `GET /lab/typing/games/` | 200; içerir `<html lang="tr"`, `Yazma Oyunları` |
| Yazma Dersleri | `GET /lab/typing/lessons/` | 200; içerir `<html lang="tr"`, `Yazma Dersleri` |
| Hız Yarışı | `GET /lab/typing/speed/` | 200; içerir `<html lang="tr"`, `Hız Yarışı` |
| Yazma Testi | `GET /lab/typing/test/` | 200; içerir `<html lang="tr"`, `Yazma Testi` |
| Vim Öğrenme Merkezi | `GET /lab/vim/` | 200; içerir `<html lang="tr"`, `Vim Öğrenme Merkezi` |
| Vim Oyunları | `GET /lab/vim/games/` | 200; içerir `<html lang="tr"`, `Vim Oyunları` |
| Vim Hareketleri & Cheatsheet | `GET /lab/vim/motions/` | 200; içerir `<html lang="tr"`, `Vim Hareketleri &amp; Cheatsheet \| Ahmet Burak Tekin` |
| İnteraktif Alıştırmalar | `GET /lab/vim/practice/` | 200; içerir `<html lang="tr"`, `İnteraktif Alıştırmalar` |
| /playground/ | `GET /playground/` | 200 |
| Portfolyo | `GET /portfolio/` | 200; içerir `<html lang="tr"`, `Portfolyo` |
| Arolat Motors | `GET /portfolio/arolatmotors/` | 200; içerir `<html lang="tr"`, `Arolat Motors` |
| 404 sayfası | `GET /yok-boyle-bir-sayfa-verify/` | 404 |
| Sitemap | `GET /sitemap-index.xml` | 200 |
| Robots | `GET /robots.txt` | 200; içerir `Sitemap:` |
| Güvenlik başlıkları | `GET /_headers` | 200; yalnız build çıktısında |
| Yönlendirmeler | `GET /_redirects` | 200; yalnız build çıktısında |

## Verify dışındakiler

- API (`apps/api`, Cloudflare Worker + D1) ve `/dashboard/`: oturum ve canlı veri ister, elle denenir.
- Canlı alan adı, DNS ve Cloudflare ayarları: `BASE_URL=https://aburakt.com npm run verify` sayfa kontrollerini canlıda koşar.
