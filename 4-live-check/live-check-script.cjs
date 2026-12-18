const { chromium } = require('playwright');
const TEXT = "Hi, I run a small yoga studio in Indore called Prana Studio. I need a website where people can see class timings and book a trial class. Budget is around 20,000. We also want a page for teacher profiles and photos. Can it be ready by the end of January? My partner says we can go up to 35,000 if online payment is included.";
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  let t0 = 0; const events = [];
  p.on('request', r => { if (r.url().includes('/api/analyse')) { t0 = Date.now(); events.push('analyse request sent'); } });
  p.on('response', r => { if (r.url().includes('/api/analyse')) events.push(`analyse status ${r.status()} after ${Date.now()-t0} ms (headers)`); });
  p.on('requestfinished', r => { if (r.url().includes('/api/analyse')) events.push(`analyse finished after ${Date.now()-t0} ms`); });
  p.on('requestfailed', r => { if (r.url().includes('/api/analyse')) events.push(`analyse failed after ${Date.now()-t0} ms: ${r.failure()?.errorText}`); });
  await p.goto('https://brief-ready-ochre.vercel.app/workspace', { waitUntil: 'networkidle' });
  await p.locator('#request').fill(TEXT);
  const start = Date.now();
  await p.getByRole('button', { name: 'Review this request' }).first().click();
  let toast = null;
  try { const el = p.getByText(/The AI read the message too/); await el.first().waitFor({ timeout: 15000 }); toast = await el.first().innerText(); } catch {}
  events.push(`toast: ${toast ? `"${toast}" at ${Date.now()-start} ms after Review` : 'none within 15 s'}`);
  await p.screenshot({ path: 'after.png', fullPage: false });
  console.log(events.join('\n')); await b.close();
})();
