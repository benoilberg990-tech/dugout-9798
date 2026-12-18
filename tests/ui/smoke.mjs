/* global window, document */
// Browser smoke test: starts the local server, plays through every screen on a phone-sized
// window and fails on any page error. Run with `npm run test:ui` (needs `npx playwright install chromium`
// the first time, or set CHROME_PATH to an installed Chrome).
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { server } from '../../tools/serve.mjs';

await new Promise(r => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] } : {});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.route(/fonts\.g/, r => r.abort());
const step = async (name, fn) => { try { await fn(); console.log(`ok - ${name}`); } catch (e) { console.log(`not ok - ${name}`); throw e; } };

try {
  await page.goto(url);
  await step('new game screen', async () => {
    await page.fill('#mg', 'Ben');
    await page.click('.card >> nth=0');
    assert.match(await page.textContent('#cn'), /\w/);
  });
  await step('squad, formations and weakest spot', async () => {
    await page.click('[data-v=squad]');
    for (const f of ['4-3-3', '4-5-1', '4-4-2']) await page.click(`[data-a=fm][data-f="${f}"]`);
    assert.equal(await page.locator('.pitch g[transform]').count(), 11);
  });
  await step('pick your own team: swap shirts, substitutes and reserves', async () => {
    const sel = () => page.evaluate(() => window.dugout.S.sel);
    await page.click('.pitch g[data-i="1"]');
    assert.match(await page.textContent('.hint'), /Now tap/);
    await page.click('.bench .bt >> nth=0');
    assert.equal((await sel()).auto, false, 'swapping switches to I pick');
    assert.equal(await page.getAttribute('[data-a=selm][data-m=me]', 'aria-pressed'), 'true');
    const res = page.locator('.bt.pk.res').first(), rid = +(await res.getAttribute('data-id'));
    await res.click();
    await page.click('.pitch g[data-i="2"]');
    assert.equal((await sel()).xi[2], rid, 'a reserve tapped then a shirt goes into that slot');
    await page.click('.pitch g[data-i="3"]');
    await page.keyboard.press('Escape');
    assert.doesNotMatch(await page.textContent('.hint'), /Now tap/, 'Escape cancels a selection');
    await page.click('[data-a=fm][data-f="4-3-3"]');
    assert.equal(new Set((await sel()).xi).size, 11);
    await page.click('[data-a=fm][data-f="4-4-2"]');
    await page.click('[data-a=selm][data-m=auto]');
    assert.equal((await sel()).auto, true);
    await page.click('[data-a=selm][data-m=me]');
    await page.click('[data-a=pfm]');
    assert.equal(await page.locator('.pitch g[transform]').count(), 11);
  });
  await step('tactics: new formations and mentality', async () => {
    assert.equal(await page.locator('[data-a=fm]').count(), 6);
    for (const f of ['3-5-2', '5-3-2', '4-2-4']) {
      await page.click(`[data-a=fm][data-f="${f}"]`);
      assert.equal(await page.locator('.pitch g[transform]').count(), 11, f);
    }
    for (const m of ['D', 'A', 'N']) {
      await page.click(`[data-a=mt][data-m=${m}]`);
      assert.equal(await page.getAttribute(`[data-a=mt][data-m=${m}]`, 'aria-pressed'), 'true');
    }
    await page.click('[data-a=mt][data-m=D]');
    await page.click('[data-a=fm][data-f="4-4-2"]');
    assert.equal(await page.evaluate(() => window.dugout.S.cl[window.dugout.S.hc].mt), 'D');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('transfer search, attribute filters and reset', async () => {
    await page.click('[data-v=transfers]');
    await page.selectOption('#tf-ty', 'free');
    await page.click('[data-a=afadd]');
    await page.selectOption('#af-a0', '11');
    await page.selectOption('#af-v0', '10');
    assert.equal(await page.isDisabled('[data-a=tfreset]'), false);
    await page.click('[data-a=tfreset]');
    assert.equal(await page.locator('.afr').count(), 0);
  });
  await step('player screen and history tab', async () => {
    await page.click('#trs .lk >> nth=0');
    await page.click('[data-a=ptab][data-t=hist]');
    await page.click('[data-a=ptab][data-t=skills]');
    assert.ok(await page.locator('.at').count() >= 19);
  });
  await step('contract talks open and close', async () => {
    const offer = page.locator('[data-a=free]');
    if (await offer.count()) {
      await offer.click();
      await page.fill('#tw', '50');
      await page.click('#f-terms [type=submit]');
      if (await page.locator('[data-a=walk]').count()) await page.click('[data-a=walk]');
      else await page.click('[data-a=close]');
    }
  });
  await step('finances and budget move', async () => {
    await page.click('[data-v=finances]');
    await page.click('[data-a=tp][data-d="1"]');
    const up = page.locator('[data-a=topup][data-n="500"]');
    if (!(await up.isDisabled())) await up.click();
  });
  await step('ten weeks, answering any offers', async () => {
    for (let i = 0; i < 10; i++) {
      await page.click('#go');
      while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
      const label = await page.textContent('#go');
      if (/^Reply/.test(label)) { await page.click('#go'); await page.locator('[data-a=brej]').first().click(); }
    }
    assert.ok(await page.evaluate(() => window.dugout.S.wk) >= 6);
    assert.equal(await page.evaluate(() => window.dugout.S.sel.xi.filter(Boolean).length), 11, 'your team is still picked');
    assert.match(await page.evaluate(() => window.dugout.S.msg.map(m => m.b).find(b => /You played/.test(b))), /\(defensive\)/);
  });
  await step('injuries: tag, locked pick button, player screen and a replacement in your team', async () => {
    const id = await page.evaluate(() => {
      const d = window.dugout, p = d.S.pl.find(x => x.id === d.S.sel.xi[5]);
      p.iw = 3;
      p.in = 'a hamstring strain';
      d.render();
      return p.id;
    });
    await page.click('[data-v=squad]');
    const row = page.locator('tbody tr', { has: page.locator(`.lk[data-id="${id}"]`) });
    assert.match(await row.textContent(), /Inj 3w.*hamstring strain, back /);
    assert.equal(await row.locator('.pkc button').isDisabled(), true, 'an injured player cannot be picked');
    await row.locator('.lk').click();
    assert.match(await page.textContent('body'), /Injured: a hamstring strain\. Back around /);
    await page.click('#go');
    while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
    if (/^Reply/.test(await page.textContent('#go'))) { await page.click('#go'); await page.locator('[data-a=brej]').first().click(); }
    const S = () => page.evaluate(() => window.dugout.S);
    assert.ok(!(await S()).sel.xi.includes(id), 'the coach replaced him in your team');
    assert.ok((await S()).msg.some(m => /\(.+ is injured\)/.test(m.b)), 'you were told who replaced him');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('table, fixtures, inbox and game screens', async () => {
    for (const v of ['table', 'fixtures', 'inbox', 'game']) await page.click(`[data-v=${v}]`);
    await page.click('[data-a=tdiv][data-d="0"]').catch(() => {});
  });
  await step('career survives a reload', async () => {
    const wk = await page.evaluate(() => window.dugout.S.wk);
    await page.reload();
    await page.waitForFunction(() => window.dugout && window.dugout.S && window.dugout.S.hc >= 0);
    assert.equal(await page.evaluate(() => window.dugout.S.wk), wk);
  });
  assert.deepEqual(errors, [], 'no page errors');
  console.log('UI smoke test passed');
} catch (e) {
  if (errors.length) console.log('Page errors:', errors);
  throw e;
} finally {
  await browser.close();
  server.close();
}
