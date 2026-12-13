// Exercise the production build over a private loopback origin. No external services.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium, webkit, firefox } = require("playwright");
const root = path.resolve("build");
const mime = {".html":"text/html",".js":"application/javascript",".css":"text/css",
  ".json":"application/json",".png":"image/png",".ico":"image/x-icon"};
const server = http.createServer((req,res) => {
  const pathname = new URL(req.url,"http://localhost").pathname;
  const file = path.resolve(root, pathname.slice(7) || "index.html");
  if (!pathname.startsWith("/timer/") || !file.startsWith(root + path.sep) ||
      !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200,{"Content-Type":mime[path.extname(file)] || "application/octet-stream"});
  fs.createReadStream(file).pipe(res);
});

async function check(engine, origin) {
  const browser = await engine.launch();
  try {
    const context = await browser.newContext({timezoneId:"Asia/Karachi"});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", async dialog => { await dialog.accept(); });
    const button = name => page.getByRole("button", {name,exact:typeof name==="string"});
    const read = () => page.locator(".digits").innerText();
    await page.goto(origin+"/timer/");
    await button("Start").waitFor();
    for (const [width,height] of [[360,740],[768,1024],[1024,768],[1366,768],[1920,1080]]) {
      await page.setViewportSize({width,height});
      const outside = await page.locator("button").evaluateAll(buttons => buttons.filter(button => {
        const box = button.getBoundingClientRect();
        return box.left < -1 || box.right > innerWidth + 1;
      }).map(button => button.getAttribute("aria-label") || button.textContent));
      assert.deepEqual(outside, [], engine.name() + " controls beyond viewport at " + width + ": " + outside);
      const sizes = await page.locator(".digits").evaluate(el => ({
        text: el.scrollWidth, box: el.clientWidth, page: document.documentElement.scrollWidth
      }));
      assert.ok(sizes.text <= sizes.box+1 && sizes.page <= width+1,
        engine.name() + " setup overflow at " + width + " " + JSON.stringify(sizes));
    }
    await button(/Edit duration/).click();
    const input = page.getByRole("textbox");
    await input.fill("00:99:00");
    await input.press("Tab");
    assert.ok(await button("Start").isDisabled());
    await input.fill("00:10:00");
    await input.press("Enter");
    await button("Extra time groups").click();
    await page.getByLabel("Extra minutes").fill("15");
    await button("Add group").click();
    await button("Start").click();
    await button("Pause").click();
    assert.match(await read(),/^00:(10:00|09:5\d)$/);
    const paused = await read();
    await page.reload();
    await button("Resume").waitFor();
    assert.equal(await read(),paused);
    await button("Add five minutes").click();
    assert.match(await read(),/^00:(15:00|14:5\d)$/);
    await button("Resume").click();
    await button("Lock controls").click();
    await page.keyboard.press("Space");
    assert.equal(await button("Resume").count(),0);
    await page.keyboard.press("l");
    await button("Pause").click();
    for (const [width,height] of [[375,812],[1024,768],[1920,1080]]) {
      await page.setViewportSize({width,height});
      const bounds = await page.locator(".digits").boundingBox();
      assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width + 1 && bounds.y >= 0 &&
        bounds.y + bounds.height <= height, "Exam display outside viewport " + width);
    }
    if (engine === chromium) {
      await page.evaluate(async () => { await navigator.serviceWorker.ready; });
      await page.reload();
      await button("Resume").waitFor();
      const frozen = await read();
      await context.setOffline(true);
      await page.reload();
      await button("Resume").waitFor();
      assert.equal(await read(), frozen);
      await button("Resume").click();
      await button("Pause").click();
    }
    assert.deepEqual(errors,[]);
    console.log(engine.name(), "production browser checks passed");
  } finally { await browser.close(); }
}

server.listen(0,"127.0.0.1",async () => {
  try {
    for (const engine of [chromium,firefox,webkit]) {
      await check(engine, "http://127.0.0.1:"+server.address().port);
    }
  } catch (error) { console.error(error); process.exitCode=1; }
  finally { server.close(); }
});
