// Optional Chromium end-to-end tests. The reader itself has no dependencies.
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");
const { pathToFileURL } = require("node:url");
const path = require("node:path");
const fs = require("node:fs/promises");

const current = "#content article.current[data-chapter]";
const article = (id) => '#content article[data-chapter="' + id + '"]';

async function expectChapter(p, id, mode) {
  await p.waitForFunction(
    ([id, mode]) => {
      const active = document.querySelectorAll("#content article.current");
      const nav = document.querySelectorAll("#outline a.active");
      return (
        location.hash.split("/").slice(0, 2).join("/") === "#" + mode + "/" + id &&
        active.length === 1 &&
        active[0].dataset.chapter === id &&
        nav.length === 1 &&
        nav[0].hash.split("/")[1] === id &&
        !!document.querySelector('#right [data-anchor="' + id + '-h1"]')
      );
    },
    [id, mode],
  );
}

// Scroll only. No hash changes, button presses or direct jumps to the next chapter.
async function scrollAcross(p, id, direction, mode) {
  const arrived = await p.evaluate(
    async ([selector, direction]) => {
      for (let i = 0; i < 75; i++) {
        const target = document.querySelector(selector);
        const distance = target ? target.getBoundingClientRect().top + 220 : direction * innerHeight;
        if (Math.abs(distance) <= 2) return true;
        const limit = innerHeight * 0.72;
        window.scrollBy(0, Math.max(-limit, Math.min(distance, limit)));
        await new Promise(requestAnimationFrame);
      }
      return false;
    },
    [article(id), direction],
  );
  assert.ok(arrived, "Cannot reach " + id + " by scrolling");
  await expectChapter(p, id, mode);
}

async function continuousReading(p, slugs) {
  const [first, second, third] = slugs;
  await expectChapter(p, first, "read");
  const historyLength = await p.evaluate(() => history.length);
  await scrollAcross(p, second, 1, "read");
  await scrollAcross(p, third, 1, "read");
  await scrollAcross(p, second, -1, "read");
  assert.equal(await p.evaluate(() => history.length), historyLength, "Scrolling polluted browser history");
  const ids = await p.locator("#content [id]").evaluateAll((els) => els.map((el) => el.id));
  assert.equal(new Set(ids).size, ids.length, "A chapter control has a duplicate id");

  // Check chapter-relative position, independent of how many pages were mounted above it.
  const top = await p.locator(article(second)).evaluate((el) => el.getBoundingClientRect().top);
  await p.reload();
  await expectChapter(p, second, "read");
  await p.waitForFunction(
    ([selector, top]) => Math.abs(document.querySelector(selector).getBoundingClientRect().top - top) < 65,
    [article(second), top],
  );
  await scrollAcross(p, first, -1, "read");
}

async function testBook(browser, base, expected) {
  const ctx = await browser.newContext({ viewport: { width: 1320, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url());
  });
  const stem = path.resolve(__dirname, "../examples", base);
  const open = pathToFileURL(stem + ".html").href;
  await ctx.setOffline(true);
  await p.goto(open);
  const click = (sel) => p.locator(sel).first().click();
  const clickHere = (sel) => click(current + " " + sel);
  const count = (sel) => p.locator(sel).count();
  const mode = async (m) => {
    await click('[data-mode="' + m + '"]');
    await p.waitForSelector('[data-mode="' + m + '"][aria-pressed="true"]');
  };
  await p.waitForSelector(".hero");
  assert.equal(await count(".entry"), expected);
  const titles = { "ai-guide": "AI完全自学手册", "used-car": "打工人的二手车购买避坑指南" };
  if (titles[base]) {
    assert.equal(await p.innerText(".hero h1"), titles[base]);
    assert.ok((await p.title()).startsWith(titles[base]));
  }
  const slugs = await p.locator(".chapTitle").evaluateAll((links) => links.map((a) => a.hash.split("/")[1]));
  if (process.env.KM_SCREENSHOTS)
    await p.screenshot({ path: path.join(process.env.KM_SCREENSHOTS, base + ".png") });
  await click('[data-level="short"]');
  assert.equal(await count(".entry p:visible"), 0);
  await click('[data-level="long"]');
  assert.equal(await count(".entry p:visible"), expected);
  await click('[data-do="fold"]');
  assert.equal(await count("#outline details[open]"), 0);
  await click('[data-do="fold"]');
  await p.locator("#resizer").focus();
  await p.keyboard.press("ArrowRight");
  assert.equal(await p.getAttribute("#resizer", "aria-valuenow"), "280");
  await p.keyboard.press("ArrowLeft");
  await click('[data-do="begin"]');
  await continuousReading(p, slugs);
  assert.equal(await count(".deep:visible"), 0);
  await clickHere(".cite");
  assert.equal(await count('dialog[open] a[target="_blank"]'), 1);
  await click("#dismiss");
  await clickHere('[data-do="bookmark"]');
  await clickHere('[data-do="note"]');
  assert.ok((await p.innerText("#dialogtitle")).includes(await p.innerText(current + " h1")));
  await p.fill("#memo", "个人笔记 <b>应保留原文</b>");
  await click("#save");
  await clickHere('[data-do="done"]');
  await clickHere('[data-do="expand"]');
  assert.match(await p.inputValue("#request"), /knowledge-mastery/);
  await click("#dismiss");
  await clickHere(".goDeep");
  await p.waitForSelector(current + ".full .deep:visible");
  await expectChapter(p, slugs[0], "deep");
  await scrollAcross(p, slugs[1], 1, "deep");
  await scrollAcross(p, slugs[0], -1, "deep");
  await p.reload();
  await p.waitForSelector(current);
  assert.ok((await p.innerText("#progress")).startsWith("1 / "));
  await click('a[href="#saved"]');
  await p.waitForSelector(".annotation");
  assert.match(await p.innerText(".annotation"), /<b>应保留原文/);
  assert.equal(await count(".annotation p b"), 0);
  await click('a[href="#tasks"]');
  const first = p.locator(".catalog input[data-task]").first();
  await first.check();
  await p.reload();
  assert.ok(await first.isChecked());
  await click('a[href="#terms"]');
  await p.fill(
    "#filter",
    base.startsWith("git") ? "Git" : base.startsWith("rent") ? "租" : base.startsWith("used") ? "车" : "AI",
  );
  assert.ok((await count("#list .term")) > 0);
  await click('a[href="#sources"]');
  await p.waitForSelector("#list .source");
  await p.keyboard.press("Control+k");
  await p.fill(
    "#query",
    base.startsWith("git")
      ? "菜单"
      : base.startsWith("rent")
        ? "押金"
        : base.startsWith("used")
          ? "车"
          : "MCP",
  );
  assert.ok((await count(".match")) > 0);
  await click(".match");
  await p.waitForSelector(current);
  await mode("read");
  if (base.startsWith("renting")) {
    await p.goto(open + "#read/budget");
    await expectChapter(p, "budget", "read");
    const calc = p.locator(article("budget") + " .calc").first();
    const prepay = calc.locator('[data-var="prepay"]');
    const output = calc.locator("output");
    assert.equal(await output.innerText(), "14800.00");
    await prepay.fill("3200");
    assert.equal(await output.innerText(), "8400.00");
    await prepay.fill("-1");
    assert.match(await output.innerText(), /非负/);
    await calc.locator("[data-reset]").click();
    assert.equal(await output.innerText(), "14800.00");
  }
  if (base.startsWith("ai-") || base.startsWith("used")) {
    const ai = base.startsWith("ai-");
    const go = async (target) => {
      await p.goto(open + "#deep/" + target);
      await expectChapter(p, target, "deep");
    };
    await go(ai ? "models" : "energy");
    await clickHere(".compareButton");
    assert.ok(await count("#comparison h4"));
    await p.selectOption("#secondChoice", "0");
    assert.match(await p.innerText("#comparison"), /不同/);
    await p.selectOption("#secondChoice", "2");
    assert.ok(await count("#comparison h4"));
    await click("#dismiss");
    await go(ai ? "commerce" : "charging");
    const input = p.locator(current + (ai ? ' [data-var="returns"]' : ' [data-var="share"]'));
    await input.fill("121");
    assert.match(await p.innerText(current + " .calc output"), /不得超过/);
    await input.fill(ai ? "15" : "70");
    assert.equal(await p.innerText(current + " .calc output"), ai ? "1620.00" : "193.20");
    await click('a[href="#tools"]');
    await p.waitForSelector("#content .catalog");
    assert.ok((await count(".calc")) >= 5);
    await go(ai ? "mcp" : "anatomy");
    await click('#right [data-do="jump"]:nth-of-type(2)');
    assert.ok(await p.evaluate(() => scrollY > 0));
    await p.setViewportSize({ width: 375, height: 815 });
    await clickHere(".picture button");
    await click('[data-do="oneToOne"]');
    assert.ok(await p.evaluate(() => document.querySelector(".imageViewport").scrollWidth > 375));
    await click("#dismiss");
    await p.setViewportSize({ width: 1320, height: 900 });
  }
  await click('[data-do="more"]');
  const dl = p.waitForEvent("download");
  await click('#more [data-do="md"]');
  const md = await fs.readFile(await (await dl).path(), "utf8");
  assert.equal(md, await fs.readFile(stem + ".md", "utf8"));
  assert.ok(!md.includes("个人笔记 <b>"));
  await click("#theme");
  await click('[data-do="more"]');
  await click('[data-do="larger"]');
  assert.equal(await p.innerText("#fontVal"), "17");
  await p.keyboard.press("Escape");
  await mode("overview");
  for (const width of [1320, 375, 320]) {
    await p.setViewportSize({ width, height: 820 });
    if (width === 375) {
      await click("#sidebutton");
      await p.waitForSelector(".drawer #outline");
      await p.locator("#shade").click({ position: { x: 364, y: 170 } });
    }
    for (const id of [null, ...slugs]) {
      const target = id ? "#deep/" + id : "#overview";
      await p.goto(open + target);
      await p.waitForFunction(
        (h) =>
          location.hash === h &&
          (h === "#overview"
            ? !!document.querySelector(".hero")
            : !!document.querySelector('article.full.current h3[id^="' + h.split("/")[1] + '-h"]')),
        target,
      );
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (width === 1320) {
        const pics = await p.evaluate(async () => {
          const images = Array.from(document.querySelectorAll("#content article.current img"));
          await Promise.all(
            images.map(async (img) => {
              img.loading = "eager";
              await img.decode();
            }),
          );
          return images.every((img) => img.naturalWidth > 0);
        });
        assert.ok(pics);
      }
      assert.ok(overflow <= 1, base + " " + target + " " + width + " overflow " + overflow);
    }
    if (width === 375) {
      await p.goto(open + "#deep/" + slugs[0]);
      await expectChapter(p, slugs[0], "deep");
      await scrollAcross(p, slugs[1], 1, "deep");
      await scrollAcross(p, slugs[0], -1, "deep");
    }
  }
  await p.setViewportSize({ width: 1200, height: 800 });
  const pdf = await p.pdf({ format: "A4" });
  assert.ok(pdf.length > 10000);
  assert.deepEqual(errors, []);
  console.log(base, expected, "chapters verified offline, continuous reading + resume, 3 widths, print OK");
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch(
    process.env.CHROME_BIN
      ? { executablePath: process.env.CHROME_BIN, headless: true }
      : { channel: "chrome", headless: true },
  );
  try {
    await testBook(browser, "ai-guide", 64);
    await testBook(browser, "used-car", 23);
    await testBook(browser, "git-and-github", 8);
    await testBook(browser, "renting-in-shanghai", 6);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
