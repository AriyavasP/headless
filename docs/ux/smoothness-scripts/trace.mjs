import { chromium } from "playwright";
import fs from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const VARIANT = process.env.V || "base";
const p = await ctx.newPage();
if (VARIANT === "nocontain") await p.addInitScript(() => { const st = document.createElement("style"); st.textContent = "*{container-type:normal !important}"; document.addEventListener("DOMContentLoaded", () => document.head.appendChild(st)); new MutationObserver((_, o) => { if (document.head) { document.head.appendChild(st); o.disconnect(); } }).observe(document, { childList: true, subtree: true }); });
if (VARIANT === "nofonts") await p.route("**/*.woff2", (r) => r.abort());
if (VARIANT === "novideo") await p.route("**/*.mp4", (r) => r.abort());
if (VARIANT === "noswiperloop") await p.addInitScript(() => { const st = document.createElement("style"); st.textContent = ".swiper-wrapper{transition:none!important}"; new MutationObserver((_, o) => { if (document.head) { document.head.appendChild(st); o.disconnect(); } }).observe(document, { childList: true, subtree: true }); });
const cdp = await ctx.newCDPSession(p);
await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: 90000 });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
const events = [];
cdp.on("Tracing.dataCollected", (e) => events.push(...e.value));
const done = new Promise((r) => cdp.on("Tracing.tracingComplete", r));
await cdp.send("Tracing.start", { categories: "devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,v8.execute", transferMode: "ReportEvents" });
await p.goto("http://localhost:3217/", { waitUntil: "load" });
await p.waitForTimeout(4000);
await cdp.send("Tracing.end"); await done;
const agg = {}; const ev = events.filter((e) => e.ph === "X" && e.dur);
// main renderer thread = thread with most RunTask
const byTid = {}; for (const e of ev) if (e.name === "RunTask") byTid[e.tid] = (byTid[e.tid] || 0) + e.dur;
const main = Object.entries(byTid).sort((a, b) => b[1] - a[1])[0][0];
for (const e of ev) if (String(e.tid) === main && e.name !== "RunTask") { agg[e.name] = agg[e.name] || { ms: 0, n: 0 }; agg[e.name].ms += e.dur / 1000; agg[e.name].n++; }
const lines = Object.entries(agg).sort((a, b) => b[1].ms - a[1].ms).slice(0, 25).map(([k, v]) => `${Math.round(v.ms)}ms n=${v.n} ${k}`);
// tasks > 50ms with their biggest child
const tasks = ev.filter((e) => String(e.tid) === main && e.name === "RunTask" && e.dur > 50000).sort((a, b) => b.dur - a.dur).slice(0, 8).map((t) => { const kids = ev.filter((k) => String(k.tid) === main && k.ts >= t.ts && k.ts + k.dur <= t.ts + t.dur && k.name !== "RunTask").sort((a, b) => b.dur - a.dur).slice(0, 3).map((k) => `${k.name}:${Math.round(k.dur / 1000)}`); return `${Math.round(t.dur / 1000)}ms @${Math.round((t.ts - ev[0].ts) / 1000)} -> ${kids.join(", ")}`; });
const out = "MAIN THREAD EVENT TOTALS (self+nested, may overlap)\n" + lines.join("\n") + "\n\nLONG TASKS (>50ms)\n" + tasks.join("\n");
fs.writeFileSync("trace-"+VARIANT+".txt", out); console.log(VARIANT, lines.slice(0,5).join(" | "), "\n", tasks.slice(0,3).join("\n")); await b.close();
