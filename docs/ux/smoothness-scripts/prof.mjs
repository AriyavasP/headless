import { chromium } from "playwright";
import fs from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p);
await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: 90000 });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 });
await cdp.send("Profiler.start");
await p.goto("http://localhost:3217/", { waitUntil: "load" });
await p.waitForTimeout(4000); // no scrolling: pure load cost
const { profile } = await cdp.send("Profiler.stop");
const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
const self = new Map(); const dt = profile.timeDeltas; let total = 0;
profile.samples.forEach((id, i) => { const d = dt[i] / 1000; total += d; self.set(id, (self.get(id) || 0) + d); });
const byFn = {}, byUrl = {};
for (const [id, ms] of self) { const n = nodes.get(id).callFrame; const u = (n.url || "(native)").replace("http://localhost:3217", "").slice(0, 70); const k = `${n.functionName || "(anon)"} @ ${u}:${n.lineNumber}`; byFn[k] = (byFn[k] || 0) + ms; byUrl[u] = (byUrl[u] || 0) + ms; }
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v)}ms  ${k}`);
const out = `total sampled ${Math.round(total)}ms\n\nBY FILE\n${top(byUrl, 12).join("\n")}\n\nBY FUNCTION (self time)\n${top(byFn, 25).join("\n")}`;
fs.writeFileSync("profile-summary.txt", out); console.log(out); await b.close();
