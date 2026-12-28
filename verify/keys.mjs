#!/usr/bin/env node
// Klavye akışlarını gerçek tarayıcıda, build çıktısı üzerinde tuş tuş dener (gezinme, vim, typing).
//   node verify/keys.mjs            bütün akışlar (önce build gerekir: apps/web/dist)
//   node verify/keys.mjs survival   yalnız adında "survival" geçenler
//   BASE_URL=https://... node ...   canlı/önizleme adresine karşı
// Tarayıcı: CHROME_PATH, yoksa kurulu Chrome ya da Playwright Chromium'u.
import { existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const DIST = fileURLToPath(new URL("../apps/web/dist", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };

function serve() {
  const isFile = (f) => existsSync(f) && statSync(f).isFile();
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = [p, `${p}.html`, path.join(p, "index.html")].map((c) => path.join(DIST, c)).find(isFile);
    res.writeHead(file ? 200 : 404, { "content-type": TYPES[path.extname(file ?? "404.html")] ?? "application/octet-stream" });
    res.end(readFileSync(file ?? path.join(DIST, "404.html")));
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

const CHROMES = [process.env.CHROME_PATH, "/opt/pw-browsers/chromium", "/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
const executablePath = CHROMES.find((c) => c && existsSync(c));

const tests = [];
const test = (name, url, fn, opts = {}) => tests.push({ name, url, fn, opts });
function assert(ok, msg) {
  if (!ok) throw new Error(msg);
}
const eq = (got, want, msg) => assert(got === want, `${msg}: ${JSON.stringify(got)} geldi, ${JSON.stringify(want)} bekleniyordu`);

/** Koşul sağlanana kadar bekler; olmazsa açıklamayla düşer. */
async function until(fn, msg, ms = 3000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return;
    await new Promise((r) => setTimeout(r, 40));
  }
  throw new Error(msg);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scrollY = (page) => page.evaluate(() => window.scrollY);
const badge = (page) => page.getByRole("button", { name: /-- (NORMAL|INSERT|OFF) --/ });
const palette = (page) => page.getByRole("dialog", { name: /Komut paleti|Command palette/ });
const help = (page) => page.getByRole("dialog", { name: /Klavye Kısayolları|Keyboard Shortcuts/ });
const pathOf = (page) => new URL(page.url()).pathname.replace(/(.)\/$/, "$1");
const game = (page, title) => page.locator("div.rounded-xl, section.rounded-xl").filter({ has: page.getByRole("heading", { name: title }) });
const start = (scope) => scope.getByRole("button", { name: /^(Başla|Start|Testi Başlat)/ }).click();
const again = (scope) => scope.getByRole("button", { name: /^(Tekrar|Play Again|Try Again)/ });

// ---- Gezinme ----
test("nav: j/k kaydırır, G ve gg uçlara gider", "/", async (page) => {
  await page.keyboard.press("j");
  await until(async () => (await scrollY(page)) > 50, "j kaydırmadı");
  await page.keyboard.press("G");
  await until(async () => page.evaluate(() => window.innerHeight + window.scrollY >= document.body.scrollHeight - 5), "G sona gitmedi");
  await page.keyboard.type("gg");
  await until(async () => (await scrollY(page)) === 0, "gg başa gitmedi");
});
test("nav: basılı tutulan j takılmadan kayar", "/", async (page) => {
  for (let i = 0; i < 25; i++) {
    await page.keyboard.down("j");
    await sleep(30);
  }
  const at = await scrollY(page);
  await page.keyboard.up("j");
  assert(at > 900, `750 ms basılı tutunca yalnız ${at}px kaydı`);
});
test("nav: yanlış tuştan hemen sonra gelen gg çalışır", "/", async (page) => {
  await page.evaluate(() => window.scrollTo(0, 800));
  await page.keyboard.type("xgg", { delay: 40 });
  await until(async () => (await scrollY(page)) === 0, "xgg sonrası başa gitmedi");
});
test("nav: H, M, L bölümlere gider", "/", async (page) => {
  /** Kaydırma durunca bölümlerin ekrandaki yeri. */
  const settle = async (key) => {
    const before = await scrollY(page);
    await page.keyboard.press(key);
    await until(async () => (await scrollY(page)) !== before, `${key} hiçbir şey yapmadı`);
    await sleep(700);
    return page.evaluate(() => ({
      head: document.querySelector("header").getBoundingClientRect().bottom,
      height: innerHeight,
      boxes: [...document.querySelectorAll('[data-section]:not([data-section="header"])')].map((s) => {
        const r = s.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, middle: (r.top + r.bottom) / 2 };
      }),
    }));
  };
  await page.evaluate(() => window.scrollTo(0, 300));
  const h = await settle("H");
  assert(h.boxes.some((b) => Math.abs(b.top - h.head) < 40), "H bölümün başını görünür yere getirmedi");
  const m = await settle("M");
  assert(Math.abs(m.boxes[Math.floor(m.boxes.length / 2)].middle - m.height / 2) < 60, "M orta bölümü ortalamadı");
  const l = await settle("L");
  assert(l.boxes.at(-1).bottom <= l.height + 5, "L son bölümü göstermedi");
});
for (const url of ["/portfolio", "/en/portfolio", "/portfolio/redline"])
  test(`nav: H sayfa altına atlamaz (${url})`, url, async (page) => {
    await page.keyboard.press("H");
    await sleep(900);
    const at = await scrollY(page);
    assert(at < 600, `H sayfanın başındayken ${at}px aşağı indi`);
  });
for (const [keys, want] of [["gp", "/lab"], ["gc", "/cv"], ["gl", "/en/about"], [" v", "/lab/vim"], [" t", "/lab/typing"], [" l", "/en/about"]])
  test(`nav: "${keys}" doğru sayfaya gider`, "/about", async (page) => {
    await page.keyboard.type(keys, { delay: 60 });
    await until(async () => pathOf(page) === want, `${want} açılmadı, ${pathOf(page)}`);
  });
test("nav: leader menüsü düşünmeye zaman bırakır, Esc kapatır", "/", async (page) => {
  await page.keyboard.press("Space");
  await sleep(1500);
  await page.keyboard.press("Escape");
  await page.keyboard.press("v");
  await sleep(300);
  eq(pathOf(page), "/", "Esc'ten sonra v çalıştı");
  await page.keyboard.press("Space");
  await sleep(1500);
  await page.keyboard.press("v");
  await until(async () => pathOf(page) === "/lab/vim", "1,5 sn sonra v çalışmadı");
});
test("nav: Space ? kısayolları açar", "/", async (page) => {
  await page.keyboard.press("Space");
  await page.keyboard.press("Shift+?");
  await until(() => help(page).isVisible(), "yardım açılmadı");
});
test("nav: odaktaki düğme Space ile çalışır", "/lab/typing/speed", async (page) => {
  await page.getByRole("button", { name: "Başla" }).focus();
  await page.keyboard.press("Space");
  await until(async () => (await page.locator("[data-vim-insert]").count()) > 0, "Space düğmeyi çalıştırmadı");
});
test("nav: fareyle tıklanan düğmeden sonra Space menüyü açar", "/", async (page) => {
  await badge(page).click();
  await badge(page).click();
  await page.keyboard.press("j");
  await until(async () => (await scrollY(page)) > 50, "tıklayınca j öldü");
  await page.keyboard.press("Space");
  await sleep(100);
  eq((await badge(page).textContent())?.trim(), "-- NORMAL --", "Space rozete yeniden bastı, rozet");
  await page.keyboard.press("v");
  await until(async () => pathOf(page) === "/lab/vim", "Space v çalışmadı");
});
const leaderMenu = (page) => page.getByText("SPACE LEADER").locator("xpath=../..").evaluate((el) => el.style.opacity === "1");
const searchButton = (page) => page.locator('header button[aria-label="Search"]');
test("nav: paletten dönünce tıklanan düğme Space tuşunu yutmaz", "/", async (page) => {
  await searchButton(page).click();
  await until(() => palette(page).isVisible(), "palet açılmadı");
  await sleep(100);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await until(async () => !(await palette(page).isVisible()), "Esc kapatmadı");
  await page.keyboard.press("Space");
  await until(() => leaderMenu(page), "Space menüyü değil düğmeyi çalıştırdı");
});
test("nav: paletin dışına tıklayıp dönünce Tab ile seçilen düğme Space ile çalışır", "/lab/typing/speed", async (page) => {
  await page.getByRole("button", { name: "Başla" }).focus();
  await page.keyboard.press("/");
  await until(() => palette(page).isVisible(), "palet açılmadı");
  await sleep(100);
  await page.mouse.click(20, 500);
  await until(async () => !(await palette(page).isVisible()), "dışına tıklamak kapatmadı");
  await page.keyboard.press("Space");
  await until(async () => (await page.locator("[data-vim-insert]").count()) > 0, "Space yarışı başlatmadı");
});
test("nav: Tab ile gelinen rozet Space ile çalışır", "/", async (page) => {
  await page.mouse.click(5, 300);
  for (let i = 0; i < 80 && !(await badge(page).evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Space");
  await until(async () => (await badge(page).textContent())?.trim() === "-- OFF --", "Space düğmeyi çalıştırmadı");
});
test("nav: açık Space menüsü oyun başlayınca kapanır", "/lab/typing/speed", async (page) => {
  await page.getByRole("button", { name: "Başla" }).evaluate((b) => b.focus());
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press("Space");
  await until(() => leaderMenu(page), "menü açılmadı");
  await page.getByRole("button", { name: "Başla" }).focus();
  await page.keyboard.press("Enter");
  await until(async () => (await page.locator("[data-vim-insert]").count()) > 0, "yarış başlamadı");
  await until(async () => !(await leaderMenu(page)), "menü yarışın üstünde kaldı", 700);
});
for (const how of ["palet", "gl"])
  test(`404: dil değiştirme olmayan sayfaya gitmez (${how})`, "/yok-boyle-sayfa", async (page) => {
    if (how === "gl") await page.keyboard.type("gl", { delay: 50 });
    else {
      await page.keyboard.press("/");
      await sleep(200);
      await page.keyboard.type("Dil Değiştir");
      await page.keyboard.press("Enter");
    }
    await until(async () => pathOf(page) === "/en", `İngilizce ana sayfa açılmadı: ${pathOf(page)}`);
  });
test("404: üstteki dil bağlantısı ana sayfaya gider", "/yok-boyle-sayfa", async (page) => {
  eq(await page.locator('header a[title^="gl"]').getAttribute("href"), "/en/", "bağlantı");
});
test("nav: rozetle kapatılan gezinme rozetle açılır", "/", async (page) => {
  await badge(page).click();
  await page.mouse.click(5, 300);
  await page.keyboard.press("j");
  await sleep(300);
  eq(await scrollY(page), 0, "kapalıyken j kaydırdı");
  await page.reload();
  await page.waitForTimeout(500);
  assert(await badge(page).isVisible(), "kapatınca rozet kayboldu, geri açma yolu yok");
  await badge(page).click();
  await page.mouse.click(5, 300);
  await page.keyboard.press("j");
  await until(async () => (await scrollY(page)) > 50, "yeniden açılınca j çalışmadı");
});

// ---- Komut paleti ve yardım ----
test("palet: / sonrası hemen yazılan metin kaybolmaz", "/", async (page) => {
  await page.keyboard.type("/yazma testi", { delay: 5 });
  await until(() => palette(page).isVisible(), "palet açılmadı");
  eq(await palette(page).getByRole("combobox").inputValue(), "yazma testi", "palete düşen metin");
  await page.keyboard.press("Enter");
  await until(async () => pathOf(page) === "/lab/typing/test", `Enter testi açmadı, ${pathOf(page)}`);
});
test("palet: Esc kapatır, gezinme sürer", "/", async (page) => {
  await page.keyboard.press("/");
  await until(() => palette(page).isVisible(), "palet açılmadı");
  await sleep(150);
  await page.keyboard.press("Escape");
  await until(async () => !(await palette(page).isVisible()), "Esc kapatmadı");
  await page.keyboard.press("j");
  await until(async () => (await scrollY(page)) > 50, "palet kapanınca j öldü");
  eq((await badge(page).textContent())?.trim(), "-- NORMAL --", "rozet");
});
for (const [name, box, key] of [["palet", palette, "/"], ["yardım", help, "Shift+?"]])
  test(`${name}: kapanınca sayfa yerinden oynamaz`, "/", async (page) => {
    await page.locator('main a[href]').first().evaluate((a) => a.focus({ preventScroll: true }));
    await page.evaluate(() => window.scrollTo({ top: 1500, behavior: "instant" }));
    const at = await scrollY(page);
    await page.keyboard.press(key);
    await until(() => box(page).isVisible(), "açılmadı");
    await page.keyboard.press("Escape");
    await until(async () => !(await box(page).isVisible()), "Esc kapatmadı");
    await sleep(500);
    eq(await scrollY(page), at, "kapanınca sayfa kaydı");
  });
test("palet: içindeki boş yere tıklayınca yazmaya devam edilir", "/", async (page) => {
  await page.keyboard.press("/");
  await until(() => palette(page).isVisible(), "palet açılmadı");
  await sleep(100);
  await page.keyboard.type("yaz");
  await palette(page).locator("kbd").click();
  await page.keyboard.type("ma");
  eq(await palette(page).getByRole("combobox").inputValue(), "yazma", "tıklamadan sonra kutu");
});
test("palet: seçili satır görünür kalır", "/", async (page) => {
  await page.keyboard.press("/");
  await sleep(200);
  for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowDown");
  await sleep(100);
  const ok = await page.evaluate(() => {
    const s = document.querySelector('[role=option][aria-selected="true"]').getBoundingClientRect();
    const l = document.querySelector("#search-results").getBoundingClientRect();
    return s.top >= l.top - 1 && s.bottom <= l.bottom + 1;
  });
  assert(ok, "seçili satır listenin dışında kaldı");
});
for (const how of ["enter", "tık"])
  test(`palet: dil değiştirme sayfada kalır (${how})`, "/lab/vim/games", async (page) => {
    await page.keyboard.press("/");
    await sleep(200);
    await page.keyboard.type("Dil Değiştir");
    if (how === "enter") await page.keyboard.press("Enter");
    else await page.getByRole("option", { name: /Dil Değiştir/ }).click();
    await until(async () => pathOf(page) === "/en/lab/vim/games", `sayfa korunmadı: ${pathOf(page)}`);
  });
test("yardım: açıkken arka sayfa kaymaz, ? ve Esc kapatır", "/", async (page) => {
  await page.keyboard.press("Shift+?");
  await until(() => help(page).isVisible(), "yardım açılmadı");
  await page.keyboard.press("j");
  await sleep(300);
  eq(await scrollY(page), 0, "yardım açıkken arka sayfa kaydı");
  await page.keyboard.press("Shift+?");
  await until(async () => !(await help(page).isVisible()), "? kapatmadı");
  await page.keyboard.press("Shift+?");
  await until(() => help(page).isVisible(), "yardım ikinci kez açılmadı");
  await page.keyboard.press("Escape");
  await until(async () => !(await help(page).isVisible()), "Esc kapatmadı");
  await page.keyboard.press("j");
  await until(async () => (await scrollY(page)) > 50, "yardım kapanınca j öldü");
});
test("yardım: Tab pencereden çıkmaz", "/", async (page) => {
  await page.keyboard.press("Shift+?");
  await until(() => help(page).isVisible(), "yardım açılmadı");
  for (const key of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
    await page.keyboard.press(key);
    assert(await page.evaluate(() => document.activeElement.closest('[role="dialog"]') !== null), `${key} odağı arka sayfaya taşıdı`);
  }
  await page.keyboard.press("Enter");
  await until(async () => !(await help(page).isVisible()), "Tab ile gelinen Kapat düğmesi çalışmadı");
});
test("yardım: kısa ekranda taşmaz", "/", async (page) => {
  await page.setViewportSize({ width: 1024, height: 560 });
  await page.keyboard.press("Shift+?");
  await until(() => help(page).isVisible(), "yardım açılmadı");
  const box = await help(page).boundingBox();
  assert(box.y >= 0 && box.y + box.height <= 560, `pencere ekrandan taştı (${Math.round(box.y)}..${Math.round(box.y + box.height)})`);
});

// ---- Typing ----
test("typing test: 360 px ekranda klavye sayfayı yana taşırmaz", "/lab/typing/test", async (page) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(over <= 0, `sayfa ${over}px yana taşıyor`);
});
const target = (page) => page.locator("[data-vim-insert] .rounded-lg.bg-black").first().evaluate((el) => el.textContent.replaceAll("\u00a0", " "));
/** Test bitti ama parmaklar hâlâ yazıyor: tuşlar sayfayı değiştirmemeli. */
async function keepTyping(page) {
  const at = page.url();
  await page.keyboard.type("gp gc /t v gl ", { delay: 45 });
  await sleep(250);
  eq(page.url(), at, "bitişten sonra yazılan tuşlar sayfayı değiştirdi");
  assert(!(await palette(page).isVisible()), "bitişten sonra yazılan tuşlar paleti açtı");
}
/** Bitiş ekranında kısa bekleyişten sonra Enter yeniden başlatır. */
async function enterRestarts(page, playing) {
  await sleep(900);
  await page.keyboard.press("Enter");
  await until(playing, "Enter yeniden başlatmadı");
}
test("typing: tuşlar sayılır, süre biter, tuş sızmaz, Enter tekrar başlatır", "/lab/typing/test", async (page) => {
  await page.getByRole("button", { name: "15s" }).click();
  await start(page);
  const text = await target(page);
  await page.keyboard.type(text.slice(0, 40));
  eq(await page.locator("[data-vim-insert] .rounded-lg.bg-black .text-green-400").count(), 41, "doğru sayılan harf + imleç");
  await page.clock.fastForward(15500);
  await until(() => again(page).isVisible(), "15 sn sonra bitmedi");
  await page.clock.resume();
  await keepTyping(page);
  await enterRestarts(page, async () => (await page.locator("[data-vim-insert]").count()) > 0);
}, { clock: true });
test("typing: boşa tıklayınca yazmaya devam edilir", "/lab/typing/test", async (page) => {
  await start(page);
  const text = await target(page);
  await page.keyboard.type(text.slice(0, 5));
  await page.mouse.click(5, 400);
  await page.keyboard.type(text.slice(5, 12), { delay: 20 });
  const typed = await page.locator("[data-vim-insert] .rounded-lg.bg-black .text-green-400").count();
  assert(typed >= 12, `odak kaybından sonra tuşlar öldü (${typed - 1} harf)`);
});
for (const [url, name] of [["/lab/typing/test", "test"], ["/lab/typing/speed", "hız yarışı"]])
  test(`typing: Esc ${name} ekranından çıkar`, url, async (page) => {
    await start(page);
    await sleep(100);
    await page.keyboard.type("ab");
    await page.keyboard.press("Escape");
    await until(async () => (await page.locator("[data-vim-insert]").count()) === 0, "Esc çıkarmadı");
    await sleep(900);
    await page.keyboard.type("gp", { delay: 50 });
    await until(async () => pathOf(page) === "/lab", "çıkınca gezinme geri gelmedi");
  });
test("typing: hız yarışı biter, sonuç sabit kalır, grafik dolar", "/lab/typing/speed", async (page) => {
  await start(page);
  const text = await target(page);
  await page.keyboard.type(text, { delay: 22 });
  await until(() => again(page).isVisible(), "metin bitince yarış bitmedi");
  const wpm = () => page.locator("p.text-5xl").textContent();
  const first = await wpm();
  assert(Number(first) > 0, `sonuç ${first}`);
  assert((await page.getByText("WPM Grafiği").count()) > 0, "WPM grafiği boş");
  await keepTyping(page);
  eq(await wpm(), first, "sonuç WPM'i ekranda değişti");
  await page.reload();
  await page.waitForTimeout(400);
  assert((await page.getByText(/En iyi/).count()) > 0, "en iyi skor yenileyince kayboldu");
});
test("typing: özensiz yazılan yarış en iyi skor olmaz", "/lab/typing/speed", async (page) => {
  await start(page);
  await sleep(100);
  await page.keyboard.type("x".repeat((await target(page)).length));
  await until(() => again(page).isVisible(), "yarış bitmedi");
  eq(await page.evaluate(() => localStorage.getItem("typing-speed-best")), null, "rastgele tuşlar en iyi skor oldu");
});
for (const where of ["boşluk", "sonuç kutusu"])
  test(`typing: sonuç ekranında ${where} tıklanınca Enter yine başlatır`, "/lab/typing/speed", async (page) => {
    await start(page);
    await sleep(100);
    await page.keyboard.type(await target(page));
    await until(() => again(page).isVisible(), "yarış bitmedi");
    await sleep(900);
    if (where === "boşluk") await page.mouse.click(5, 400);
    else await page.locator("p.text-5xl").click();
    await page.keyboard.press("Enter");
    await until(async () => (await page.locator("[data-vim-insert]").count()) > 0, "Enter yeniden başlatmadı");
  });
test("typing: oyun sırasında açılan palet Esc ile kapanır, oyun sürer", "/lab/typing/speed", async (page) => {
  await start(page);
  await sleep(100);
  const text = await target(page);
  await page.keyboard.type(text.slice(0, 3));
  await searchButton(page).click();
  await until(() => palette(page).isVisible(), "palet açılmadı");
  await sleep(100);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await until(async () => !(await palette(page).isVisible()), "Esc paleti kapatmadı");
  assert((await page.locator("[data-vim-insert]").count()) > 0, "Esc paletle birlikte oyunu da bitirdi");
  await page.keyboard.type(text.slice(3, 9), { delay: 20 });
  const typed = await page.locator("[data-vim-insert] .rounded-lg.bg-black .text-green-400").count();
  assert(typed >= 9, `palet kapanınca tuşlar oyuna gitmedi (${typed - 1} harf)`);
});
test("typing: AltGr ile yazılan karakter kabul edilir", "/lab/typing/speed", async (page) => {
  await start(page);
  await sleep(100);
  await page.evaluate(() => {
    const e = new KeyboardEvent("keydown", { key: "@", ctrlKey: true, altKey: true, modifierAltGraph: true, bubbles: true, cancelable: true });
    document.activeElement.dispatchEvent(e);
  });
  await until(async () => (await page.getByText("1 hata").count()) > 0, "AltGr karakteri yutuldu", 800);
});
for (const [url, tr] of [["/lab/typing/lessons", true], ["/en/lab/typing/lessons", false]])
  test(`dersler (${tr ? "tr" : "en"}): baştan sona gider, tekrar edilir`, url, async (page) => {
    await page.locator("button.group").first().click();
    const total = Number((await page.getByText(/^\d+ \/ \d+$/).textContent()).split("/")[1]);
    const next = page.getByRole("button", { name: /Sonraki Metin|Next Text/ });
    const done = page.getByText(/Ders Tamamlandı|Lesson Complete/);
    const run = async () => {
      for (let i = 0; i < total; i++) {
        assert(!(await done.isVisible()), `${i}. metinden sonra ders erken "tamamlandı"`);
        assert(!(await next.isVisible()), `${i + 1}. metin yazılmadan "Sonraki" göründü`);
        await sleep(80);
        await page.keyboard.type(await target(page));
        if (i < total - 1) {
          await until(() => next.isVisible(), `${i + 1}. metinden sonra "Sonraki" yok`);
          await sleep(900);
          await page.keyboard.press("Enter");
          await until(async () => (await page.getByText(`${i + 2} / ${total}`).count()) > 0, "Enter sonraki metne geçmedi");
        }
      }
      await until(() => done.isVisible(), "ders bitmedi");
    };
    await run();
    if (tr) assert((await page.getByText("Doğruluk", { exact: true }).count()) > 0, "sonuç etiketleri İngilizce");
    await again(page).or(page.getByRole("button", { name: "Retry" })).first().click();
    await run();
  });
test("dersler: biten metin tıklanınca değişmez, Enter sonrakine geçer", "/lab/typing/lessons", async (page) => {
  await page.locator("button.group").first().click();
  const total = (await page.getByText(/^\d+ \/ \d+$/).textContent()).split("/")[1].trim();
  await sleep(80);
  const text = await target(page);
  await page.keyboard.type(text);
  await until(() => page.getByRole("button", { name: /Sonraki Metin/ }).isVisible(), "metin bitmedi");
  await sleep(900);
  await page.locator(".rounded-lg.bg-black").first().click();
  await page.keyboard.press("Backspace");
  await page.keyboard.type(text.slice(-1));
  await sleep(150);
  const bar = await page.locator(".h-1 > div").evaluate((el) => Number.parseFloat(el.style.width));
  assert(Math.abs(bar - 100 / Number(total)) < 1, `aynı metin iki kez sayıldı (ilerleme %${Math.round(bar)})`);
  await page.keyboard.press("Enter");
  await until(async () => (await page.getByText(`2 / ${total}`).count()) > 0, "Enter sonraki metne geçmedi");
});
test("dersler: yarım bırakılan ders baştan başlar", "/lab/typing/lessons", async (page) => {
  await page.locator("button.group").first().click();
  await sleep(80);
  await page.keyboard.type(await target(page));
  await page.getByRole("button", { name: /Dersler/ }).click();
  await page.locator("button.group").first().click();
  await sleep(150);
  assert(!(await page.getByRole("button", { name: /Sonraki Metin/ }).isVisible()), 'metin yazılmadan "Sonraki" göründü');
});

// ---- Typing oyunları ----
test("sprint: kelimeler sayılır, bitince tuş sızmaz, Enter tekrar başlatır", "/lab/typing/games", async (page) => {
  const g = game(page, /Type Sprint/);
  await start(g);
  await sleep(120);
  for (let i = 0; i < 4; i++) await page.keyboard.type(`${await g.locator("[data-current-word]").getAttribute("data-current-word")} `);
  assert((await g.getByText(/4 kelime/).count()) > 0, "4 kelime sayılmadı");
  // bittiği anda dur: sahte saat ilerlerse sonuç ekranının bekleme süresi de geçer
  for (let i = 0; i < 160 && !(await again(g).isVisible()); i++) await page.clock.runFor(200);
  assert(await again(g).isVisible(), "30 sn sonra bitmedi");
  await page.clock.resume();
  await keepTyping(page);
  await enterRestarts(page, async () => (await g.getByRole("textbox").count()) > 0);
}, { clock: true });
test("survival: her kelime bir skor, süre dolunca tek can", "/lab/typing/games", async (page) => {
  const g = game(page, /Survival/);
  await start(g);
  await sleep(120);
  const word = () => g.locator("[data-current-word]").getAttribute("data-current-word");
  for (let i = 0; i < 3; i++) await page.keyboard.type(`${await word()} `);
  assert((await g.getByText(/Skor: 3/).count()) > 0, "3 kelime 3 skor etmedi");
  const lives = async () => [...(await g.locator("span.text-lg").textContent()).matchAll(/❤/gu)].length;
  await page.keyboard.type("yanlış ");
  eq(await lives(), 2, "yanlış kelimeden sonra can");
  await page.clock.runFor(5200);
  eq(await lives(), 1, "süre dolunca can");
  await page.keyboard.type("yanlış ");
  await until(() => again(g).isVisible(), "canlar bitince oyun bitmedi");
  await page.clock.resume();
  await keepTyping(page);
  await enterRestarts(page, async () => (await g.getByRole("textbox").count()) > 0);
}, { clock: true });
test("word rain: kelimeler yakalanır, Esc bitirir", "/lab/typing/games", async (page) => {
  const g = game(page, /Word Rain/);
  await start(g);
  await until(async () => (await g.locator("[data-word]").count()) > 0, "kelime düşmedi", 6000);
  await page.keyboard.type(`${await g.locator("[data-word]").first().getAttribute("data-word")} `);
  assert((await g.getByText(/Skor: 1/).count()) > 0, "yakalanan kelime sayılmadı");
  eq(await g.getByRole("textbox").inputValue(), "", "kelimeden sonra kutuda artık kaldı");
  await page.keyboard.type("qqq ");
  eq(await g.getByRole("textbox").inputValue(), "", "Space yanlış kelimeyi silmedi");
  await page.keyboard.press("Escape");
  await until(() => again(g).isVisible(), "Esc bitirmedi");
  await keepTyping(page);
  await enterRestarts(page, async () => (await g.getByRole("textbox").count()) > 0);
});
test("word rain: aynı karede iki kelime düşünce çökmez", "/lab/typing/games", async (page) => {
  const g = game(page, /Word Rain/);
  await page.evaluate(() => {
    Math.random = () => 0.5;
  });
  await start(g);
  // sekme arkaplandayken saat atlar, düşenler üst üste biner
  await page.evaluate(() => {
    const real = Date.now;
    let skew = 0;
    Date.now = () => real() + skew;
    window.__skip = (ms) => {
      skew += ms;
    };
  });
  for (let i = 0; i < 400 && (await again(g).count()) === 0; i++) {
    await page.evaluate(() => window.__skip(900));
    await sleep(20);
  }
  assert((await page.getByRole("heading", { name: /Word Rain/ }).count()) > 0, "oyun çöktü, bileşen sayfadan silindi");
  await until(() => again(g).isVisible(), "5 kaçırmada oyun bitmedi");
});
test("word rain: başka kelimenin başı olan kelime yazmayı bölmez", "/lab/typing/games", async (page) => {
  const g = game(page, /Word Rain/);
  // "al" (23) ile "alan" (38) birlikte düşer; oyuncu "alan" yazar
  await start(g);
  await page.evaluate(() => {
    const seq = [23.5 / 51, 0.2, 0, 38.5 / 51, 0.7, 0];
    let i = 0;
    Math.random = () => seq[i++ % seq.length];
  });
  await until(async () => (await g.locator('[data-word="alan"]').count()) > 0, "alan düşmedi", 9000);
  await page.keyboard.type("alan");
  await sleep(100);
  eq(await g.locator('[data-word="alan"]').count(), 0, "alan yazılınca yok olmadı");
  eq(await g.getByRole("textbox").inputValue(), "", "kutuda artık");
  eq(await g.locator('[data-word="al"]').count(), 1, '"alan" yazarken "al" harcandı');
  await page.keyboard.type("al ");
  eq(await g.locator('[data-word="al"]').count(), 0, '"al" + Space yakalamadı');
});
test("oyunlar: Esc bırakır, ikinci oyun ilkini durdurur", "/lab/typing/games", async (page) => {
  const sprint = game(page, /Type Sprint/);
  const surv = game(page, /Survival/);
  await start(sprint);
  await start(surv);
  await sleep(150);
  eq(await sprint.getByRole("textbox").count(), 0, "iki oyun aynı anda çalışıyor");
  await page.keyboard.press("Escape");
  await until(async () => (await surv.getByRole("textbox").count()) === 0, "Esc survival'dan çıkarmadı");
  await sleep(900);
  await page.keyboard.press("k");
  await page.keyboard.type("gp", { delay: 50 });
  await until(async () => pathOf(page) === "/lab", "çıkınca gezinme geri gelmedi");
});

test("survival: palet açıkken biten oyun klavyeyi paletten almaz", "/lab/typing/games", async (page) => {
  const g = game(page, /Survival/);
  await start(g);
  await sleep(120);
  await searchButton(page).click();
  await until(() => palette(page).isVisible(), "palet açılmadı");
  await sleep(100);
  await page.keyboard.type("ya");
  for (let i = 0; i < 120 && !(await again(g).isVisible()); i++) await page.clock.runFor(200);
  assert(await again(g).isVisible(), "canlar bitince oyun bitmedi");
  await page.keyboard.type("zma");
  eq(await palette(page).getByRole("combobox").inputValue(), "yazma", "oyun bitince palete yazılan");
  await page.clock.resume();
  await sleep(900);
  await page.keyboard.press("Escape");
  await until(async () => !(await palette(page).isVisible()), "Esc paleti kapatmadı");
  await enterRestarts(page, async () => (await g.getByRole("textbox").count()) > 0);
}, { clock: true });
test("oyunlar: bırakılan oyundan sonra Enter eski oyunu başlatmaz", "/lab/typing/games", async (page) => {
  const rain = game(page, /Word Rain/);
  const surv = game(page, /Survival/);
  await start(rain);
  await page.keyboard.press("Escape");
  await until(() => again(rain).isVisible(), "Esc bitirmedi");
  await sleep(900);
  await start(surv);
  await sleep(150);
  await page.keyboard.press("Escape");
  await until(async () => (await surv.getByRole("textbox").count()) === 0, "Esc survival'dan çıkarmadı");
  await page.keyboard.press("Enter");
  await sleep(300);
  assert(await again(rain).isVisible(), "Enter başka oyunu yeniden başlattı");
  // sonucuna tıklanan oyun yine Enter ile başlar
  await rain.locator("h2").click();
  await rain.getByText(/Enter:/).click();
  await enterRestarts(page, async () => (await rain.getByRole("textbox").count()) > 0);
});

// ---- Vim alıştırmaları ----
const SOLVE = {
  1: ["wwwdw"], 2: ["jdd"], 3: ["wciwworld", "Escape"], 4: ['f"lci"new', "Escape"], 5: ["wwD"], 6: ["yyp"],
  7: ["f(lci)y", "Escape"], 8: ["3Gdd"], 9: ["wrb"], 10: ["J"], 11: ["jVj>"], 12: ["f{di}"], 13: ["/target", "Enter"],
  14: [":%s/foo/bar/g", "Enter"], 15: ["Control+v", "2jI//", "Escape"], 16: ["2jdip"], 17: ["ddp"], 18: ["f,;;x"],
  19: ["f>lct<new text", "Escape"], 20: ["qaA;", "Escape", "jq3@a"],
};
const NAMED = /^(Escape|Enter|Control\+.)$/;
async function keysTo(page, steps) {
  for (const s of steps) await (NAMED.test(s) ? page.keyboard.press(s) : page.keyboard.type(s, { delay: 15 }));
}
const taskNo = async (page) => Number((await page.getByText(/^Görev \d+\/20/).textContent()).match(/\d+/)[0]);
test("alıştırmalar: 20 görev klavyeden çözülür ve geçilir", "/lab/vim/practice", async (page) => {
  const bad = [];
  for (let i = 1; i <= 20; i++) {
    eq(await taskNo(page), i, "görev sırası");
    await keysTo(page, SOLVE[i]);
    await sleep(120);
    if (!(await page.getByText("✓ Çözüldü").isVisible())) bad.push(`${i}: ${JSON.stringify(await page.locator(".cm-content").innerText())}`);
    if (i === 20) break;
    await page.keyboard.press("Escape");
    await page.keyboard.type(":n");
    await page.keyboard.press("Enter");
    await sleep(120);
    if ((await taskNo(page)) === i) {
      bad.push(`${i}: klavyeden sonraki göreve geçilemedi`);
      await page.getByRole("button", { name: /Sonraki/ }).click();
      await sleep(80);
    }
  }
  assert(!bad.length, bad.join(" | "));
});
test("alıştırmalar: :q editörden çıkar, gezinme çalışır, Sıfırla geri döndürür", "/lab/vim/practice", async (page) => {
  await sleep(200);
  await page.keyboard.type(":q");
  await page.keyboard.press("Enter");
  await sleep(900);
  await page.keyboard.press("j");
  await until(async () => (await scrollY(page)) > 20, ":q sonrası j sayfayı kaydırmadı");
  await page.getByRole("button", { name: /Sıfırla/ }).click();
  await sleep(100);
  await page.keyboard.type("www");
  assert(await page.evaluate(() => document.activeElement.closest(".cm-editor") !== null), "Sıfırla editöre odaklanmadı");
});
test("alıştırmalar: ipucu ve kontrol sonrası editöre dönülür", "/lab/vim/practice", async (page) => {
  await sleep(200);
  for (const b of [/İpucu/, /Kontrol/]) {
    await page.getByRole("button", { name: b }).click();
    await sleep(80);
    assert(await page.evaluate(() => document.activeElement.closest(".cm-editor") !== null), `${b} sonrası tuşlar editöre gitmiyor`);
  }
});

// ---- Vim oyunları ----
for (const n of [0, 1, 2, 3, 4])
  test(`vim oyunu ${n + 1}: bırakma düğmesi ve :q çıkarır`, "/lab/vim/games", async (page) => {
    const g = page.locator("section.rounded-xl").nth(n);
    await start(g);
    await sleep(200);
    assert(await page.evaluate(() => document.activeElement.closest(".cm-editor") !== null), "başlayınca editör odakta değil");
    await page.keyboard.type(":q");
    await page.keyboard.press("Enter");
    await until(async () => (await g.locator(".cm-editor").count()) === 0, ":q oyundan çıkarmadı");
    await start(g);
    await g.getByRole("button", { name: /Bırak/ }).click({ timeout: 1500 });
    await until(async () => (await g.locator(".cm-editor").count()) === 0, "Bırak çıkarmadı");
    await sleep(900);
    await page.keyboard.type("gp", { delay: 50 });
    await until(async () => pathOf(page) === "/lab", "çıkınca gezinme geri gelmedi");
  });
test("vim oyunu: boşa tıklayınca tuşlar editöre döner", "/lab/vim/games", async (page) => {
  const g = page.locator("section.rounded-xl").filter({ hasText: "Word Jump" });
  await start(g);
  await sleep(200);
  await page.mouse.click(5, 300);
  await page.keyboard.type("0$", { delay: 40 });
  assert(await page.evaluate(() => document.activeElement.closest(".cm-editor") !== null), "odak kaybından sonra tuşlar öldü");
});
test("vim oyunu: AltGr tuş sayılmaz", "/lab/vim/games", async (page) => {
  const g = page.locator("section.rounded-xl").filter({ hasText: "Word Jump" });
  await start(g);
  await sleep(200);
  await page.keyboard.press("AltGraph");
  await page.keyboard.type("0");
  await until(async () => (await g.getByText("Tuş sayısı: 1").count()) > 0, `sayaç: ${await g.getByText(/Tuş sayısı/).textContent()}`, 800);
});
test("vim oyunu: tur değişirken açılan palet klavyeyi kaybetmez", "/lab/vim/games", async (page) => {
  const g = page.locator("section.rounded-xl").filter({ hasText: "Delete Speed" });
  await start(g);
  await sleep(200);
  await page.keyboard.type("dd");
  await searchButton(page).click();
  await until(async () => (await g.getByText(/^Tur 2\//).count()) > 0, "ikinci tur gelmedi");
  await sleep(100);
  await page.keyboard.type("cv");
  eq(await palette(page).getByRole("combobox").inputValue(), "cv", "tur değişince palete yazılan");
  await page.keyboard.press("Escape");
  await page.keyboard.type("dd", { delay: 40 });
  await until(async () => (await g.getByText(/^Tur 3\//).count()) > 0, "palet kapanınca tuşlar oyuna dönmedi");
});
test("vim oyunu: eski sonuç paneline tıklamak süren oyunu bozmaz", "/lab/vim/games", async (page) => {
  const done = page.locator("section.rounded-xl").filter({ hasText: "Delete Speed" });
  const running = page.locator("section.rounded-xl").filter({ hasText: "Word Jump" });
  await start(done);
  for (let i = 0; i < 40 && !(await again(done).isVisible()); i++) {
    await page.keyboard.type("dd");
    await sleep(420);
  }
  assert(await again(done).isVisible(), "ilk oyun bitmedi");
  await sleep(900);
  await start(running);
  await sleep(200);
  await done.locator("[data-game-result]").click();
  await page.keyboard.press("Enter");
  await page.keyboard.type("0$", { delay: 40 });
  assert(await again(done).isVisible(), "Enter eski oyunu yeniden başlattı");
  assert(await running.evaluate((g) => g.contains(document.activeElement) && document.activeElement.closest(".cm-editor") !== null), "tuşlar süren oyuna gitmedi");
});
/** Oyun görünür alanda mı: tur çubuğu menünün altına, editör ekranın dışına taşmaz, imleç editörde görünür. */
async function gameInView(g) {
  let view;
  const ok = await until(async () => {
    view = await g.evaluate((section) => {
      const box = (el) => el.getBoundingClientRect();
      const editor = box(section.querySelector(".cm-editor"));
      const cursor = section.querySelector(".cm-fat-cursor");
      return {
        üst: Math.round(box(section.querySelector(".cm-editor").parentElement.parentElement).top - box(document.querySelector("header")).bottom),
        alt: Math.round(window.innerHeight - editor.bottom),
        imleç: cursor !== null && box(cursor).top >= editor.top && box(cursor).bottom <= editor.bottom,
      };
    });
    return view.üst >= 0 && view.alt >= 0 && view.imleç;
  }, "", 1500).then(() => true, () => false);
  assert(ok, `oyun ekrana sığmıyor: ${JSON.stringify(view)}`);
}
for (const title of ["Delete Speed", "CI Game", "Relative Jump", "Word Jump", "Macro Run"])
  test(`vim oyunu ${title}: başlayınca görev ve editör ekranda görünür`, "/lab/vim/games", async (page) => {
    const g = page.locator("section.rounded-xl").filter({ hasText: title });
    // imleç son satırda başlasın, hedef baştaki satırlardan biri olsun
    await page.evaluate(() => {
      let n = 0;
      Math.random = () => (n++ % 2 ? 0.01 : 0.99);
    });
    const button = g.getByRole("button", { name: /^Başla/ });
    // düğme ekranın altında, sonra menünün hemen altındayken başlat
    for (const edge of [780, 90]) {
      await button.evaluate((b, y) => {
        const r = b.getBoundingClientRect();
        window.scrollBy({ top: y === 90 ? r.top - y : r.bottom - y, behavior: "instant" });
      }, edge);
      await button.evaluate((b) => b.focus({ preventScroll: true }));
      await page.keyboard.press("Enter");
      await sleep(500);
      await gameInView(g);
      await page.keyboard.type(":q");
      await page.keyboard.press("Enter");
      await until(() => button.isVisible(), ":q oyundan çıkarmadı");
    }
  });
/** Bir turu ekranda yazanı okuyarak çözer. */
const PLAY = {
  "Delete Speed": async (page) => page.keyboard.type("dd"),
  "CI Game": async (page, g) => {
    await page.keyboard.type(`0C${await g.locator("[data-goal]").textContent()}`);
    await page.keyboard.press("Escape");
  },
  "Relative Jump": async (page, g) => page.keyboard.type(await g.locator("[data-jump] span").last().textContent()),
  "Word Jump": async (page, g, moved) => {
    await page.keyboard.type(`${(await g.getByText(/satır \d+/).textContent()).match(/satır (\d+)/)[1]}G0`);
    for (let i = 0; i < 25 && !(await moved()); i++) await page.keyboard.type("w", { delay: 25 });
  },
};
for (const [title, play] of Object.entries(PLAY))
  test(`vim oyunu ${title}: bütün turlar oynanır, tuş sızmaz, Enter tekrar başlatır`, "/lab/vim/games", async (page) => {
    const g = page.locator("section.rounded-xl").filter({ hasText: title });
    await start(g);
    // tek okuma: sayıp sonra okumak, tur arada kapanınca 30 sn bekler
    const at = async () => (await g.getByText(/^Tur \d+\/\d+$/).allTextContents())[0];
    const total = Number((await at()).split("/")[1]);
    for (let i = 1; i <= total; i++) {
      await until(async () => (await at()) === `Tur ${i}/${total}`, `${i}. tur gelmedi`);
      await sleep(60);
      await play(page, g, async () => (await at()) !== `Tur ${i}/${total}`);
    }
    await until(() => again(g).isVisible(), "son turdan sonra bitmedi");
    await keepTyping(page);
    await enterRestarts(page, async () => (await g.locator(".cm-editor").count()) > 0);
  });
const MACROS = [["qa0f_x~jq4@a"], ["qaI- ", "Escape", "jq4@a"], ["qa0cwconst", "Escape", "jq4@a"], ['qa0f:wi"', "Escape", 'A"', "Escape", "jq4@a"]];
test("macro run: 4 tur gösterilen makrolarla biter, tuş sızmaz, Enter tekrar başlatır", "/lab/vim/games", async (page) => {
  const g = page.locator("section.rounded-xl").filter({ hasText: "Macro Run" });
  await start(g);
  for (let i = 0; i < 4; i++) {
    await until(async () => (await g.getByText(`Tur ${i + 1}/4`).count()) > 0, `${i + 1}. tur gelmedi`);
    await sleep(150);
    await keysTo(page, MACROS[i]);
  }
  await until(() => again(g).isVisible(), "4 turdan sonra bitmedi");
  await keepTyping(page);
  await enterRestarts(page, async () => (await g.locator(".cm-editor").count()) > 0);
});
test("macro run: kayıt sürerken çözülen tur sonrakini bozmaz", "/lab/vim/games", async (page) => {
  const g = page.locator("section.rounded-xl").filter({ hasText: "Macro Run" });
  await start(g);
  await sleep(150);
  // kayıt açıkken beş satırı elle düzelt: tur, q basılmadan biter
  await page.keyboard.type("qa0f_x~j0f_x~j0f_x~j0f_x~j0f_x~", { delay: 10 });
  await until(async () => (await g.getByText("Tur 2/4").count()) > 0, "ilk tur bitmedi");
  await sleep(150);
  await keysTo(page, MACROS[1]);
  await until(async () => (await g.getByText("Tur 3/4").count()) > 0, "açık kalan kayıt ikinci turu bozdu");
});

// ---- Çalıştır ----
const only = process.argv[2];
const queue = tests.filter((t) => !only || t.name.includes(only));
if (!queue.length) {
  console.error(`"${only}" adında geçen akış yok`);
  process.exit(1);
}
const server = process.env.BASE_URL ? null : await serve();
const BASE = (process.env.BASE_URL ?? `http://127.0.0.1:${server.address().port}`).replace(/\/+$/, "");
const browser = await chromium.launch(executablePath ? { executablePath } : { channel: "chrome" });
const lines = [];
/** Playwright ü, ş gibi harfleri tuşa basmadan metin olarak ekler; Türkçe klavyede onlar da tuştur. */
async function realKeys(ctx, page) {
  const cdp = await ctx.newCDPSession(page);
  const ascii = page.keyboard.type.bind(page.keyboard);
  page.keyboard.type = async (text, { delay = 0 } = {}) => {
    for (const ch of text) {
      if (ch <= "~") await ascii(ch);
      else {
        await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: ch, text: ch, unmodifiedText: ch });
        await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: ch });
      }
      if (delay) await sleep(delay);
    }
  };
}
async function runOne({ name, url, fn, opts }) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
  await ctx.addInitScript(() => {
    localStorage.setItem("boot_seen", "1");
    localStorage.setItem("hint_seen", "1");
  });
  // yazı tipleri ve API: test dış ağa çıkmaz, canlı veriye yazmaz
  await ctx.route((u) => !u.href.startsWith(BASE), (r) => r.abort());
  const page = await ctx.newPage();
  await realKeys(ctx, page);
  const errors = [];
  // sayfa değişirken yarıda kalan geçişi tarayıcı hata diye bildirir, sitenin kodu değildir
  page.on("pageerror", (e) => /^Transition was aborted/.test(e.message) || errors.push(e.message));
  try {
    if (opts.clock) await page.clock.install();
    await page.goto(BASE + url);
    await page.waitForFunction(() => !document.querySelector("astro-island[ssr]"), null, { timeout: 10_000 });
    await sleep(120);
    await fn(page);
    assert(!errors.length, `sayfa hatası: ${errors[0]}`);
    return `✅ ${name}`;
  } catch (e) {
    const extra = errors.length ? ` [sayfa hatası: ${errors[0].split("\n")[0]}]` : "";
    return `❌ ${name}: ${e.message.split("\n")[0]}${extra}`;
  } finally {
    await ctx.close();
  }
}
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      const line = await runOne(t);
      lines.push(line);
      console.log(line);
    }
  }),
);
await browser.close();
server?.close();
const failed = lines.filter((l) => l.startsWith("❌")).length;
console.log(failed ? `\n${failed}/${lines.length} klavye akışı kırmızı` : `\n${lines.length} klavye akışı yeşil`);
process.exit(failed ? 1 : 0);
