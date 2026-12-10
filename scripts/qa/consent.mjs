// Consent defaults by region, the banner, and enhanced conversions. Every outside host is blocked (GTM, Google, Meta
// never load); lead APIs and /api/geo are answered inside the test browser, so nothing reaches the ERP. The consent
// state is worked out from the page's own gtag('consent', ...) commands the way Google applies them (a region default
// for the visitor's country wins over the general one; updates on top). Meta and Clarity are stand-ins that record
// what the page tells them. Test data only (TEST AUDIT - DELETE).
// Usage: node scripts/qa/consent.mjs [base] [screenshot dir]
import { BASE, blockTags, launch, wait } from "./common.mjs";

const SHOTS = process.argv[3] || "";
const NAME = "TEST AUDIT - DELETE", PHONE = "+971500000000", EMAIL = "test-audit@xerebo.com";
const KEYS = ["ad_storage", "analytics_storage", "ad_user_data", "ad_personalization"];
const TEXT_ON = "We use cookies with Google and Meta to measure visits and ads. They stay on unless you reject them.";
const TEXT_OPT_IN = "We use cookies with Google and Meta to measure visits and our ads. Choose Accept all or Reject all.";
const GEO = { AE: { eu: false, country: "AE" }, DE: { eu: true, country: "DE" } };
const b = await launch();
let failed = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
};

/** A page for a visitor from `country`, in a context that keeps cookies across reloads. */
async function visit(ctx, country, path, width = 1440) {
  const p = await ctx.newPage();
  await p.setViewport({ width, height: 900, isMobile: width < 768, hasTouch: width < 768 });
  p.api = [];
  await blockTags(p, (r) => {
    const url = r.url();
    if (!url.startsWith(BASE) && !/^(data|blob):/.test(url)) return r.abort(), true;
    // "HANG": /api/geo never answers, so the 1-second wait at submit runs out.
    if (url.includes("/api/geo")) return country === "HANG" ? true : (r.respond({ status: 200, contentType: "application/json", body: JSON.stringify(GEO[country]) }), true);
    if (url.includes("/api/ad-landing")) return r.respond({ status: 204 }), true;
    if (r.method() === "POST" && /\/api\//.test(url)) {
      p.api.push(JSON.parse(r.postData() || "{}"));
      return r.respond({ status: 200, contentType: "application/json", body: '{"ok":true,"created":true}' }), true;
    }
    return false;
  });
  // Meta's pixel never loads here: a stand-in records the consent calls the page makes.
  await p.evaluateOnNewDocument(() => {
    window.__fbq = [];
    window.fbq = (...a) => window.__fbq.push(a);
  });
  await p.goto(BASE + path + "?utm_source=google&utm_campaign=TEST-AUDIT-DELETE", { waitUntil: "networkidle2", timeout: 180000 });
  await wait(800);
  return p;
}

/** Consent as Google resolves it for this country, from the dataLayer's gtag commands. */
const consentState = (p, country) =>
  p.evaluate((c) => {
    const cmds = (window.dataLayer || []).filter((e) => e && typeof e === "object" && "length" in e && e[0] === "consent").map((e) => [...e]);
    const defaults = cmds.filter((x) => x[1] === "default").map((x) => x[2]);
    const regional = defaults.find((d) => Array.isArray(d.region) && d.region.includes(c));
    const general = defaults.find((d) => !d.region);
    const s = { ...general, ...regional };
    cmds.filter((x) => x[1] === "update").forEach((x) => Object.assign(s, x[2]));
    // The first two dataLayer entries must be the two defaults: nothing can be read before them.
    const dl = window.dataLayer;
    const first = [0, 1].every((i) => dl[i] && "length" in dl[i] && dl[i][0] === "consent" && dl[i][1] === "default");
    return { s, first };
  }, country);
const all = (s, v) => KEYS.every((k) => s[k] === v);
const banner = (p) => p.evaluate(() => {
  const t = document.getElementById("consent-title")?.closest("[role=region]");
  if (!t) return null;
  const btn = (l) => [...t.querySelectorAll("button")].find((x) => x.textContent.trim() === l);
  const [a, r] = [btn("Accept all"), btn("Reject all")];
  const box = (e) => { const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return [Math.round(b.width), Math.round(b.height), e.className, cs.backgroundColor, cs.color, cs.fontSize, cs.fontWeight, cs.borderRadius].join("|"); };
  return {
    text: t.querySelector("p")?.textContent.replace(/\s+/g, " ").trim(),
    same: !!a && !!r && box(a) === box(r),
    privacy: !!t.querySelector("a[href='/privacy']"),
    manage: [...t.querySelectorAll("button")].some((x) => x.textContent.trim() === "Cookie Settings" && x.getAttribute("aria-expanded") === "false"),
    // White, 1px #14213D border, #14213D text, weight 600.
    style: a && (({ backgroundColor, borderTopWidth, borderTopStyle, borderTopColor, color, fontWeight }) => [backgroundColor, `${borderTopWidth} ${borderTopStyle} ${borderTopColor}`, color, fontWeight].join("|"))(getComputedStyle(a)),
  };
});
/** The card's measured layout. */
const layout = (p) => p.evaluate(() => {
  const t = document.getElementById("consent-title").closest("[role=region]");
  const c = t.getBoundingClientRect(), cs = getComputedStyle(t), txt = t.querySelector("p"), ts = getComputedStyle(txt);
  const links = t.querySelector("a[href='/privacy']").parentElement, lr = links.getBoundingClientRect();
  const btns = [...t.querySelectorAll("button")].filter((x) => ["Reject all", "Accept all"].includes(x.textContent.trim())).map((x) => x.getBoundingClientRect());
  return {
    left: Math.round(c.left), rightGap: Math.round(innerWidth - c.right), bottomGap: Math.round(innerHeight - c.bottom), w: Math.round(c.width),
    bg: cs.backgroundColor, border: `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`, radius: cs.borderRadius, pad: cs.padding,
    font: `${ts.fontSize}/${ts.lineHeight}`, color: ts.color, linkFont: getComputedStyle(links).fontSize,
    btnH: btns.map((b) => Math.round(b.height)), h: Math.round(c.height), widthsEqual: btns.length === 2 && Math.abs(btns[0].width - btns[1].width) < 1,
    oneRow: btns.every((b) => b.top < lr.bottom && b.bottom > lr.top), linksLeft: btns.every((b) => b.left > lr.right), maxW: getComputedStyle(t.parentElement).maxWidth,
    linksOneLine: lr.height <= parseFloat(getComputedStyle(links).lineHeight) + 1, linksBelowText: lr.top >= txt.getBoundingClientRect().bottom,
    halves: btns.every((b) => Math.abs(b.width - (c.width - 30) / 2) < 6), sideBySide: btns.length === 2 && Math.round(btns[0].top) === Math.round(btns[1].top),
    focused: document.activeElement === t,
  };
});
/** Tab from the focused banner until each label has been reached (at most 6 presses). */
async function tabReaches(p, labels) {
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    await p.keyboard.press("Tab");
    seen.add(await p.evaluate(() => document.activeElement?.textContent.trim()));
  }
  return labels.every((l) => seen.has(l));
}
const click = (p, label) => p.$$eval("button", (bs, l) => bs.find((x) => x.textContent.trim() === l)?.click(), label);
const fbq = (p) => p.evaluate(() => window.__fbq.filter((a) => a[0] === "consent").map((a) => a[1]));
const clarityOn = (p) => p.evaluate(() => !!window.__bsClarityOk);

// Forms (mocked API): the accounting quote form and the /services plan form.
const type = async (p, sel, v) => {
  await p.waitForSelector(sel, { visible: true, timeout: 15000 });
  await p.click(sel, { clickCount: 3 });
  await p.type(sel, v);
};
const FORMS = {
  // The quote section at the bottom of /accounting (the pop-up is covered in section 2b).
  accounting: { path: "/accounting", submit: (p) => accNewSubmit(p, "bottom") },
  services: {
    path: "/services",
    async submit(p) {
      await type(p, "#xs-name", NAME);
      await type(p, "#xs-phone", "050 000 0000");
      await type(p, "#xs-email", EMAIL);
      await p.evaluate(() => document.querySelector("#plan form button[type=submit]").click());
    },
  },
};
/** form_submit / generate_lead after one submit: user_data as pushed, and the event ids. */
async function conversions(p) {
  await wait(3000);
  return p.evaluate(() => {
    const dl = window.dataLayer || [];
    const fs = dl.filter((e) => e && e.event === "form_submit"), gl = dl.filter((e) => e && e.event === "generate_lead");
    return {
      n: fs.length,
      eligible: fs[0]?.form_data?.lead_conversion_eligible === true,
      eventId: fs[0]?.event_id,
      fsUser: fs[0] && "user_data" in fs[0] ? fs[0].user_data : null,
      glUser: gl[0] && "user_data" in gl[0] ? gl[0].user_data : null,
      raw: JSON.stringify(dl),
    };
  });
}

// ── 1. Head order: the consent default is the first script that runs in <head>, before the page-context push.
{
  const html = await (await fetch(BASE + "/services")).text();
  const head = html.slice(0, html.indexOf("</head>"));
  const inline = [...head.matchAll(/<script(?![^>]*\bsrc=)[^>]*>/g)].map((m) => (m[0].match(/id="([^"]+)"/) || [])[1] || "(inline)");
  check("head: consent-init is the first inline script, before page-context-init", inline[0] === "consent-init" && inline.indexOf("page-context-init") > 0, inline.join(", "));
  check("head: no tag loader (GTM) script in <head>", !/googletagmanager|marktmen|gtm\.js/.test(head));
}

for (const [country, label] of [["AE", "UAE"], ["DE", "Europe"]]) {
  for (const width of [390, 1440]) {
    const ctx = await b.createBrowserContext();
    const p = await visit(ctx, country, "/services", width);
    const st = await consentState(p, country);
    const bn = await banner(p);
    if (width === 1440) {
      check(`${label}, no choice: defaults set before anything else in the dataLayer`, st.first);
      check(`${label}, no choice: ${country === "AE" ? "all four Granted" : "all four Denied"}`, all(st.s, country === "AE" ? "granted" : "denied"), KEYS.map((k) => `${k}=${st.s[k]}`).join(" "));
      check(`${label}, no choice: functionality/personalization denied, security granted, wait_for_update 500`, st.s.functionality_storage === "denied" && st.s.personalization_storage === "denied" && st.s.security_storage === "granted" && st.s.wait_for_update === 500);
      check(`${label}, no choice: Meta ${country === "AE" ? "granted" : "left off"}, Clarity ${country === "AE" ? "released" : "held"}`, JSON.stringify(await fbq(p)) === (country === "AE" ? '["grant"]' : "[]") && (await clarityOn(p)) === (country === "AE"));
    }
    check(`${label} ${width}: banner wording exact`, bn?.text?.startsWith(country === "AE" ? TEXT_ON : TEXT_OPT_IN), bn?.text);
    check(`${label} ${width}: Accept all and Reject all same size and style; Privacy Policy and Cookie Settings (aria-expanded) present`, bn?.same && bn?.privacy && bn?.manage, JSON.stringify(bn));
    check(`${label} ${width}: buttons white, 1px #14213D border, #14213D text, weight 600`, bn?.style === "rgb(255, 255, 255)|1px solid rgb(20, 33, 61)|rgb(20, 33, 61)|600", bn?.style);
    const L = await layout(p);
    if (width === 1440)
      check(`${label} 1440: bottom-left card 24px in, max-width 440px, white, #E9DFD5 border, radius 16, text 14px/21px #3C4659, links on one line under the text with both 38px buttons to their right on the same row`,
        L.left === 24 && L.bottomGap === 24 && L.maxW === "440px" && L.w <= 440 && L.bg === "rgb(255, 255, 255)" && L.border === "1px solid rgb(233, 223, 213)" && L.radius === "16px" && L.font === "14px/21px" && L.color === "rgb(60, 70, 89)" && L.linkFont === "13px" && L.linksOneLine && L.linksBelowText && L.btnH.every((h) => h === 38) && L.widthsEqual && L.oneRow && L.linksLeft, JSON.stringify(L));
    else
      check(`${label} 390: compact full-width bar, 8px sides, card at most 100px high, padding 8px 12px, text 12px/1.35, links stacked left of two equal 40px buttons in one row under the text`,
        L.left === 8 && L.rightGap === 8 && L.h <= 100 && L.pad === "8px 12px" && L.font === "12px/16.2px" && L.linksBelowText && L.btnH.every((h) => h === 40) && L.widthsEqual && L.sideBySide && L.oneRow && L.linksLeft, JSON.stringify(L));
    if (width === 1440) {
      // Hover: #FBF6F1 on both (one class).
      const hov = [];
      for (const l of ["Reject all", "Accept all"]) {
        await p.hover(`xpath/.//button[normalize-space()="${l}"]`);
        await wait(300);
        hov.push(await p.evaluate(() => getComputedStyle(document.querySelector("button:hover")).backgroundColor));
      }
      await p.mouse.move(0, 0);
      check(`${label} 1440: hover background #FBF6F1 on both buttons`, hov.every((c) => c === "rgb(251, 246, 241)"), hov.join(", "));
      await p.evaluate(() => document.getElementById("consent-title").closest("[role=region]").focus());
    }
    check(`${label} ${width}: focus is on the banner; Tab reaches Reject all and Accept all`, L.focused && (await tabReaches(p, ["Reject all", "Accept all"])));
    if (SHOTS) await p.screenshot({ path: `${SHOTS}/banner-${country}-${width}.png` });
    await ctx.close();
  }
}

// ── 1b. 360 wide: the card still fits in 100px with either text.
for (const country of ["AE", "DE"]) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, country, "/services", 360);
  const L = await layout(p);
  check(`${country} 360: card height at most 100px, buttons in one row`, L.h <= 100 && L.sideBySide, `${L.h}px`);
  await ctx.close();
}

// ── 1b'. Phones: the expanded banner sits above a page's sticky bottom bar, never over it; the first screen's main button
// stays clear of both, and the open preferences fit the screen. Bars that show later (DE: the banner never collapses) are
// scrolled to; /cost-calculator's needs answers, so it is switched on here.
const pill = (p) => p.evaluate(() => {
  const t = document.getElementById("consent-title")?.closest("[role=region]");
  const btn = t && [...t.querySelectorAll("button")].find((x) => x.textContent.trim() === "Cookie settings");
  if (!btn) return null;
  const r = btn.getBoundingClientRect(), cs = getComputedStyle(btn);
  return { h: Math.round(r.height), left: Math.round(r.left), bottomGap: Math.round(innerHeight - r.bottom), text: !!t.querySelector("p"), focused: document.activeElement === btn,
    style: [cs.backgroundColor, `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`, cs.color, cs.fontWeight].join("|") };
});
const barGap = (p) => p.evaluate(() => {
  const c = document.getElementById("consent-title").closest("[role=region]").getBoundingClientRect();
  const bars = [...document.querySelectorAll("[data-sticky-bar], .ct-page #dock:not(.hide), .ct-page.mini-on #cxMini, .spv-page #dock.show, .cc-page #mbar:not(.hide), .xs-sticky.is-on, .an-bar.on")].filter((e) => getComputedStyle(e).visibility === "visible").map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.top < innerHeight - 10);
  const hits = [...document.querySelectorAll("a, button")].filter((e) => !e.closest("[aria-labelledby='consent-title'], header, [data-sticky-bar]") && /Plan Your Company Structure|Book a Consultation/.test(e.textContent)).map((e) => e.getBoundingClientRect()).filter((r) => r.height && r.top > 0 && r.top < innerHeight && r.top < c.bottom && r.bottom > c.top);
  return { banner: [Math.round(c.top), Math.round(c.bottom)], bars: bars.map((r) => [Math.round(r.top), Math.round(r.bottom)]), overlap: bars.filter((r) => r.top < c.bottom && r.bottom > c.top).length, main: hits.length };
});
for (const path of ["/", "/freezone", "/mainland", "/offshore"]) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", path, 390);
  await wait(600);
  const g = await barGap(p);
  check(`${path} 390: first visit, banner above the bottom bar, main button clear`, g.bars.length === 1 && g.overlap === 0 && g.main === 0, JSON.stringify(g));
  await p.evaluate(() => [...document.querySelectorAll("[aria-labelledby='consent-title'] button")].find((x) => x.textContent.trim() === "Cookie Settings").click());
  await wait(300);
  const o = await barGap(p);
  check(`${path} 390: open preferences stay on screen above the bar`, o.banner[0] >= 0 && o.overlap === 0, JSON.stringify(o));
  await ctx.close();
}
// Short phones: the bar waits (hidden) while the banner is open, so the main button stays clear; a choice brings it back.
for (const path of ["/", "/freezone", "/mainland", "/offshore"]) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", path, 360);
  await p.setViewport({ width: 360, height: 640, isMobile: true, hasTouch: true });
  await wait(600);
  const g = await barGap(p);
  await click(p, "Reject all");
  await wait(500);
  const back = await p.evaluate(() => getComputedStyle(document.querySelector("[data-sticky-bar]")).visibility === "visible");
  check(`${path} 360x640: main button clear of the banner, bottom bar hidden until a choice, then back`, g.bars.length === 0 && g.main === 0 && back, JSON.stringify({ ...g, back }));
  await ctx.close();
}
// After Reject all: nothing over the hero's "private business consultancy" notice or the bar's button.
for (const path of ["/", "/freezone", "/mainland"]) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", path, 390);
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await wait(400);
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/bar-${path.slice(1) || "home"}-1-first-visit.png` });
  await click(p, "Reject all");
  await wait(400);
  await p.evaluate(() => window.scrollTo({ top: 120, behavior: "instant" }));
  await wait(900);
  const r = await p.evaluate(() => {
    const open = (e) => {
      const q = e.getBoundingClientRect();
      const pts = [0.04, 0.25, 0.5, 0.75, 0.96].flatMap((x) => [0.1, 0.5, 0.9].map((y) => document.elementFromPoint(q.left + q.width * x, q.top + q.height * y)));
      return q.height > 0 && q.top >= 0 && q.bottom <= innerHeight && pts.every((h) => h && (e.contains(h) || h.contains(e)));
    };
    const note = [...document.querySelectorAll("main p, main div, p")].find((e) => /^Best Solution is a private business consultancy/.test(e.textContent.trim()) && e.getBoundingClientRect().height);
    return { banner: !!document.getElementById("consent-title"), note: !!note && open(note), bar: open(document.querySelector("[data-sticky-bar] .btn")) };
  });
  check(`${path} 390x844 after Reject all and a scroll: the consultancy notice and the bar button are uncovered`, !r.banner && r.note && r.bar, JSON.stringify(r));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/bar-${path.slice(1) || "home"}-2-after-reject.png` });
  await ctx.close();
}
// The collapsed pill (UAE, no choice, scrolled past a screen) also stays above every bar, on tall and short phones.
for (const [path, h] of [["/", 844], ["/freezone", 844], ["/mainland", 844], ["/offshore", 844], ["/corporate-tax", 844], ["/spv", 844], ["/cost-calculator", 844], ["/services", 844], ["/mainland", 640]]) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", path, 390);
  await p.setViewport({ width: 390, height: h, isMobile: true, hasTouch: true });
  let seen = 0, bad = 0, last = null, shot = false;
  const max = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 1500; y < max; y += 900) {
    await p.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
    await wait(650);
    if (path === "/cost-calculator") {
      await p.evaluate(() => document.getElementById("mbar").classList.remove("hide"));
      await wait(550);
    }
    if (!(await pill(p))) continue;
    const g = await barGap(p);
    if (g.bars.length) seen++;
    if (SHOTS && g.bars.length && !shot) {
      shot = true;
      await p.screenshot({ path: `${SHOTS}/bar-${path.slice(1) || "home"}-3-pill-${h}.png` });
    }
    if (g.overlap) {
      bad++;
      last = { y, ...g };
    }
  }
  check(`${path} 390x${h}: the Cookie settings pill never covers the bottom bar`, seen > 0 && bad === 0, `bar seen ${seen}x, overlaps ${bad} ${last ? JSON.stringify(last) : ""}`);
  await ctx.close();
}
// /freezone's compare bar takes the place of the bottom bar over the zone list.
{
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", "/freezone", 390);
  await p.evaluate(() => document.getElementById("zones").scrollIntoView({ behavior: "instant" }));
  await wait(1200);
  await p.evaluate(() => document.querySelector("#zones button[aria-label^='Add '][aria-label$=' to compare']").click());
  await wait(1200);
  const g = await barGap(p);
  check("/freezone 390: the pill stays above the zone compare bar, with a gap", !!(await pill(p)) && g.bars.length === 1 && g.bars[0][0] - g.banner[1] >= 6, JSON.stringify(g));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/bar-freezone-4-compare.png` });
  await ctx.close();
}
for (const path of ["/corporate-tax", "/spv", "/cost-calculator", "/services"]) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "DE", path, 390);
  let seen = 0, bad = 0, last = null;
  const max = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 600; y < max; y += 900) {
    await p.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
    await wait(650);
    if (path === "/cost-calculator") {
      await p.evaluate(() => document.getElementById("mbar").classList.remove("hide"));
      await wait(550);
    }
    const g = await barGap(p);
    if (g.bars.length) seen++;
    if (g.overlap) {
      bad++;
      last = { y, ...g };
    }
  }
  check(`${path} 390 (Europe, banner stays open): never over the bottom bar while scrolling`, seen > 0 && bad === 0, `bar seen ${seen}x, overlaps ${bad} ${last ? JSON.stringify(last) : ""}`);
  await ctx.close();
}

// ── 1c. Collapse (outside the EEA/UK/CH only): more than a screen of scrolling from where the banner appeared turns it
// into a "Cookie settings" pill, recording no choice. The pill reopens it, and it then stays open.
/** A keyboard visitor: Tab into the banner, then scroll past a screen; focus follows to the pill. */
async function keyboardCollapse(width) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", "/services", width);
  await p.keyboard.press("Tab");
  const inside = await p.evaluate(() => !!document.activeElement?.closest("[aria-labelledby='consent-title']"));
  await p.evaluate(() => window.scrollBy({ top: innerHeight * 1.3, behavior: "instant" }));
  await wait(600);
  const onPill = await p.evaluate(() => document.activeElement?.textContent.trim() === "Cookie settings");
  await ctx.close();
  return inside && onPill;
}
const noChoice = (p) => p.evaluate(() => !document.cookie.includes("bs_consent=") && !(window.dataLayer || []).some((e) => e && typeof e === "object" && "length" in e && e[0] === "consent" && e[1] === "update"));
const scrollScreens = async (p, n) => { await p.evaluate((k) => window.scrollBy({ top: innerHeight * k, behavior: "instant" }), n); await wait(600); };
for (const width of [390, 1440]) {
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", "/services", width);
  await scrollScreens(p, 0.8);
  const early = await pill(p);
  await scrollScreens(p, 0.5);
  const P = await pill(p);
  const edge = width < 900 ? 12 : 24;
  check(`UAE ${width}: under a screen of scrolling the banner stays open; past it, a 36px "Cookie settings" pill at the bottom-left, white/#14213D; no focus ring on it for a visitor who never used the keyboard`,
    !early && P && P.h === 36 && !P.text && P.left === edge && P.bottomGap <= 32 && P.style === "rgb(255, 255, 255)|1px solid rgb(20, 33, 61)|rgb(20, 33, 61)|600" && !P.focused, JSON.stringify(P));
  check(`UAE ${width}: collapsing records no choice (no bs_consent cookie, no consent update)`, await noChoice(p));
  check(`UAE ${width}: a keyboard visitor who tabbed into the banner follows it to the pill`, await keyboardCollapse(width));
  if (SHOTS) await p.screenshot({ path: `${SHOTS}/collapsed-AE-${width}.png` });
  await p.click(`xpath/.//button[normalize-space()="Cookie settings"]`);
  await wait(400);
  const bn = await banner(p), L = await layout(p);
  await scrollScreens(p, 3);
  check(`UAE ${width}: tapping the pill reopens the full banner with focus on it; it then stays open while scrolling`, bn?.text === TEXT_ON && L.focused && !(await pill(p)) && (await banner(p))?.text === TEXT_ON, JSON.stringify(bn));
  await ctx.close();
}
{
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "DE", "/services", 390);
  await scrollScreens(p, 3);
  check("Europe 390: scrolling never collapses the banner", !(await pill(p)) && (await banner(p))?.text === TEXT_OPT_IN);
  await ctx.close();
}
{
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", "/services", 390);
  await scrollScreens(p, 1.5);
  const was = !!(await pill(p));
  // The footer control (the banner's own "Cookie Settings" is not rendered while collapsed).
  await click(p, "Cookie Settings");
  await wait(400);
  const prefs = await p.evaluate(() => document.querySelectorAll("[aria-labelledby='consent-title'] [role=switch]").length);
  check("UAE: footer Cookie Settings reopens the full banner with preferences from the collapsed pill", was && (await banner(p))?.text === TEXT_ON && prefs === 2);
  await ctx.close();
}
{
  // WebKit lost the Tab starting point when the focused banner went away; the banner now blurs first. Chrome check.
  const ctx = await b.createBrowserContext();
  const p = await visit(ctx, "AE", "/services", 1440);
  await p.click(`xpath/.//button[normalize-space()="Accept all"]`);
  await wait(300);
  await p.keyboard.press("Tab");
  check("after Accept all (real click), Tab moves focus to a page element", await p.evaluate(() => document.activeElement && document.activeElement !== document.body));
  await ctx.close();
}

// ── 2. Choices, persistence and enhanced conversions on both forms.
for (const form of ["accounting", "services"]) {
  const F = FORMS[form];
  // UAE, no choice: Granted, conversions carry the email and E.164 phone.
  {
    const ctx = await b.createBrowserContext();
    const p = await visit(ctx, "AE", F.path);
    await F.submit(p);
    const c = await conversions(p);
    check(`${form} UAE no choice: one form_submit, lead-eligible, evt_ id = the API's`, c.n === 1 && c.eligible && c.eventId === p.api[0]?.event_id && p.api.length === 1, `${c.n} / ${c.eventId}`);
    check(`${form} UAE no choice: form_submit user_data has the email and +971 phone`, c.fsUser?.email === EMAIL && c.fsUser?.phone === PHONE, JSON.stringify(c.fsUser ? Object.keys(c.fsUser) : null));
    if (form === "accounting") check(`${form} UAE no choice: generate_lead user_data too`, c.glUser?.email === EMAIL && c.glUser?.phone_number === PHONE);
    await ctx.close();
  }
  // Europe: Accept all grants everything and sends user_data; Reject all denies and sends none, also after a reload.
  for (const choice of ["Accept all", "Reject all"]) {
    for (const country of ["DE", "AE"]) {
      const ctx = await b.createBrowserContext();
      let p = await visit(ctx, country, F.path);
      await click(p, choice);
      await wait(500);
      const granted = choice === "Accept all";
      let st = await consentState(p, country);
      const meta = await fbq(p);
      check(`${form} ${country} ${choice}: ${granted ? "all Granted" : "all Denied at once"}; Meta ${granted ? "grant" : "revoke"}`, all(st.s, granted ? "granted" : "denied") && meta.at(-1) === (granted ? "grant" : "revoke"), `${KEYS.map((k) => st.s[k]).join(",")} meta=${meta}`);
      await p.close();
      // Later visit: the saved choice is restored by the bootstrap before anything else, and the banner stays away.
      p = await visit(ctx, country, F.path);
      st = await consentState(p, country);
      check(`${form} ${country} ${choice}: still ${granted ? "Granted" : "Denied"} after a reload, banner gone`, all(st.s, granted ? "granted" : "denied") && st.first && !(await banner(p)));
      await F.submit(p);
      const c = await conversions(p);
      if (granted) check(`${form} ${country} Accept all: user_data sent (email, +971 phone)`, c.fsUser?.email === EMAIL && c.fsUser?.phone === PHONE);
      else check(`${form} ${country} Reject all: form_submit still counted, with no user_data and no personal data anywhere in the dataLayer`, c.n === 1 && c.fsUser === null && c.glUser === null && !c.raw.includes(EMAIL) && !c.raw.includes("500000000"), `${c.n} form_submit`);
      if (SHOTS && form === "services" && country === "AE") await p.screenshot({ path: `${SHOTS}/after-${granted ? "accept" : "reject"}-services.png` });
      await ctx.close();
    }
  }
}

// ── 2b. /accounting (built as /accounting-new): the bottom form and the pop-up (opened from the FAQ) use the same consent-aware conversions.
// Clicks and typing go through the DOM, so the banner (still open in the no-choice cases) never takes them.
const ACC_NEW = "/accounting";
async function accNewSubmit(p, where) {
  const root = where === "popup" ? "dialog.an-dlg" : "#quote";
  if (where === "popup") {
    await p.$eval("#questions .s8-go", (e) => e.click());
    await p.waitForSelector("dialog.an-dlg[open]", { timeout: 15000 });
    await wait(500);
  }
  const next = () => p.$eval(`${root} .s9-next`, (b) => b.click());
  await p.$$eval(`${root} .s9-c`, (bs) => bs.find((b) => b.textContent.trim() === "Not sure yet").click());
  await next();
  await wait(300);
  await p.$$eval(`${root} .s9-chips.s`, (rows) => rows.forEach((row) => row.querySelector("button").click()));
  await next();
  await wait(300);
  const pre = where === "popup" ? "an-d" : "an-q";
  for (const [id, v] of [["name", NAME], ["phone", "500000000"], ["email", EMAIL]]) {
    await p.focus(`#${pre}-${id}`);
    await p.keyboard.type(v);
  }
  await next();
}
for (const where of ["bottom", "popup"]) {
  for (const [label, country, choice] of [["UAE no choice", "AE", null], ["Europe no choice", "DE", null], ["UAE Reject all", "AE", "Reject all"], ["geo not answering", "HANG", null]]) {
    const ctx = await b.createBrowserContext();
    const p = await visit(ctx, country, ACC_NEW);
    if (choice) { await click(p, choice); await wait(300); }
    await accNewSubmit(p, where);
    const c = await conversions(p);
    const one = c.n === 1 && p.api.length === 1 && c.eventId === p.api[0]?.event_id && /^evt_/.test(c.eventId || "");
    check(`accounting-new ${where}, ${label}: exactly one form_submit, event_id = the lead's`, one, `${c.n} form_submit / ${p.api.length} lead / ${c.eventId}`);
    if (country === "AE" && !choice)
      check(`accounting-new ${where}, ${label}: user_data on form_submit and generate_lead (ad_user_data Granted)`, c.fsUser?.email === EMAIL && c.fsUser?.phone === PHONE && c.glUser?.email === EMAIL, JSON.stringify(c.fsUser ? Object.keys(c.fsUser) : null));
    else
      check(`accounting-new ${where}, ${label}: no user_data and no email or number anywhere in the dataLayer`, c.fsUser === null && c.glUser === null && !c.raw.includes(EMAIL) && !c.raw.includes("500000000"));
    await ctx.close();
  }
}

// ── 3. Cookie Settings in the footer reopens the choice; switching from Reject to Accept takes effect.
{
  const ctx = await b.createBrowserContext();
  let p = await visit(ctx, "AE", "/services");
  await click(p, "Reject all");
  await wait(300);
  await p.close();
  p = await visit(ctx, "AE", "/services");
  await click(p, "Cookie Settings");
  await wait(400);
  const reopened = !!(await banner(p));
  await click(p, "Accept all");
  await wait(300);
  const st = await consentState(p, "AE");
  check("Cookie Settings reopens the banner; Accept all then grants everything", reopened && all(st.s, "granted"));
  await ctx.close();
}

await b.close();
console.log(failed ? `${failed} FAILED` : "ALL PASS");
process.exit(failed ? 1 : 0);
