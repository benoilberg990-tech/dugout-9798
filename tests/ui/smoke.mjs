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
page.on('pageerror', e => errors.push(e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 4).join(' | ')));
page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.route(/fonts\.g/, r => r.abort());
const step = async (name, fn) => { try { await fn(); console.log(`ok - ${name}`); } catch (e) { console.log(`not ok - ${name}`); throw e; } };
// Continue, then let any match replay finish (skip it and close it).
// A Match day screen can come first: Kick off (the same button) plays the week.
// Skip each replay to its end, play the second half at half-time, close it.
const playOut = async () => {
  for (;;) {
    if (await page.locator('[data-a=mskip]:visible').count()) await page.click('[data-a=mskip]');
    else if (await page.locator('[data-a=sh2]:visible').count()) await page.locator('[data-a=sh2]').first().click();
    else if (await page.locator('[data-a=mnext]:visible').count()) await page.click('[data-a=mnext]');
    else break;
  }
};
// Finish one replay (through half-time) without closing it.
const playOut0 = async () => {
  for (;;) {
    if (await page.locator('[data-a=mskip]:visible').count()) await page.click('[data-a=mskip]');
    else if (await page.locator('[data-a=sh2]:visible').count()) await page.locator('[data-a=sh2]').first().click();
    else break;
  }
};
const cont = async () => {
  await page.click('#go');
  if (await page.locator('.pre').count()) await page.click('#go');
  await playOut();
};

// The commentary: the latest line in the box, the rest in the list below it.
const cmText = () => page.evaluate(() => (document.querySelector('.now')?.textContent || '') + (document.querySelector('.cm')?.textContent || ''));
try {
  await page.goto(url);
  await step('new game screen', async () => {
    await page.fill('#mg', 'Ben');
    assert.equal(await page.locator('.card').count(), 5);
    assert.match(await page.textContent('#mn'), /Division Two/);
    // Any club: twenty a division, with reputation and budget.
    assert.equal(await page.locator('.pick tbody tr').count(), 20);
    await page.click('[data-a=ngd][data-d="1"]');
    assert.equal(await page.locator('.pick tbody tr').count(), 20);
    assert.match(await page.textContent('.pick thead'), /Reputation[\s\S]*Budget/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
    await page.click('[data-a=ngd][data-d="0"]');
    await page.click('.card >> nth=0');
    assert.match(await page.textContent('#cn'), /\w/);
    assert.equal(await page.evaluate(() => window.dugout.S.cl[window.dugout.S.hc].d), 2, 'you start in Division Two');
  });
  await step('squad, formations and weakest spot', async () => {
    await page.click('[data-v=squad]');
    for (const f of ['4-3-3', '4-5-1', '4-4-2']) await page.click(`[data-a=fm][data-f="${f}"]`);
    assert.equal(await page.locator('.pitch g[transform]').count(), 11);
  });
  await step('player card while picking: hover a shirt or a row, tap one and it stays', async () => {
    await page.click('[data-v=squad]');
    assert.equal(await page.locator('#pcd').isHidden(), true, 'no card until you point at someone');
    const who = i => page.evaluate(i => window.dugout.S.pl.find(p => p.id === i).l, i);
    await page.hover('.pitch g[data-i="0"]');
    assert.equal(await page.locator('#pcd').isVisible(), true);
    assert.match(await page.textContent('#pcd'), /At goalkeeper \d+\.\d[\s\S]*Handl/);
    const id = +(await page.locator('tbody tr').nth(5).getAttribute('data-pid'));
    await page.hover('tbody tr >> nth=5');
    assert.match(await page.textContent('#pcd .pcn'), new RegExp(await who(id)));
    // Tapped (as on an iPad): his card stays while you scroll and point at nothing.
    await page.click('.pitch g[data-i="9"]');
    const nm9 = await page.textContent('#pcd .pcn');
    await page.mouse.move(2, 2);
    assert.equal(await page.textContent('#pcd .pcn'), nm9, 'the picked player stays on the card');
    await page.locator('tbody tr >> nth=15').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('#pcd').isVisible(), true, 'still in view lower down the page');
    // Mac: with one picked, pointing at another puts the two side by side.
    await page.hover('tbody tr >> nth=15');
    assert.equal(await page.locator('#pcd .pcc .pcn').count(), 2, 'two players side by side');
    assert.equal(await page.textContent('#pcd .pcc .pcn >> nth=0'), nm9, 'the picked one first');
    assert.match(await page.textContent('#pcd'), /At [a-z ]+: [\s\S]*\d\.\d[\s\S]*Click to swap them/);
    assert.equal(await page.locator('#pcd .pcx .at').first().locator('b').count(), 2, 'both figures for each attribute');
    await page.locator('.pitch').scrollIntoViewIfNeeded();
    await page.hover('.pitch g[data-i="9"]');
    assert.equal(await page.locator('#pcd .pcc').count(), 0, 'pointing at the picked one: his card alone');
    await page.keyboard.press('Escape');
    await page.mouse.move(2, 2);
    assert.equal(await page.locator('#pcd').isHidden(), true, 'gone once nobody is picked');
    assert.ok((await page.evaluate(() => window.dugout.S.sel)) == null, 'looking changed nothing: the coach still picks');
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
    // Mentality and instructions start folded behind the Tactics bar, and stay open once opened.
    assert.equal(await page.isVisible('[data-a=mt][data-m=D]'), false);
    assert.match(await page.textContent('.tco'), /instructions all Normal/);
    await page.click('[data-a=tco]');
    for (const m of ['D', 'A', 'N']) {
      await page.click(`[data-a=mt][data-m=${m}]`);
      assert.equal(await page.getAttribute(`[data-a=mt][data-m=${m}]`, 'aria-pressed'), 'true');
    }
    await page.click('[data-a=mt][data-m=D]');
    await page.click('[data-a=fm][data-f="4-4-2"]');
    assert.equal(await page.evaluate(() => window.dugout.S.cl[window.dugout.S.hc].mt), 'D');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('pre-season friendlies: three offers a Saturday, arrange one and call it off', async () => {
    await page.click('[data-v=fixtures]');
    assert.equal(await page.evaluate(() => window.dugout.S.wk), 0, 'still pre-season');
    assert.ok((await page.locator('[data-a=fra][data-w="1"]').count()) >= 2, 'offers for the first Saturday');
    await page.locator('[data-a=fra][data-w="1"]').first().click();
    assert.equal(await page.evaluate(() => window.dugout.S.fr.g.length), 1);
    assert.equal(await page.locator('[data-a=frc][data-w="1"]').count(), 1);
    assert.match(await page.textContent('#mn'), /Friendly/);
    // Left arranged, the later steps' first week would play it: call it off.
    await page.click('[data-a=frc][data-w="1"]');
    assert.equal(await page.evaluate(() => window.dugout.S.fr.g.length), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('inbox tabs: all, needs a reply and each kind', async () => {
    await page.click('[data-v=inbox]');
    assert.equal(await page.locator('[data-a=ibt]').count(), 6);
    const all = await page.locator('.ms').count();
    await page.click('[data-a=ibt][data-k=c]');
    const club = await page.locator('.ms').count();
    assert.ok(club >= 1 && club <= all, `club ${club} of ${all}`);
    await page.click('[data-a=ibt][data-k=r]');
    assert.equal(await page.getAttribute('[data-a=ibt][data-k=r]', 'aria-pressed'), 'true');
    await page.click('[data-a=ibt][data-k=a]');
    assert.equal(await page.locator('.ms').count(), all);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('two bids for one player: ask both for their best offer', async () => {
    // Two rival bids put straight into the inbox (bidsForMe would need weeks of luck).
    await page.evaluate(() => {
      const d = window.dugout, S = d.S, p = S.pl.find(x => x.c === S.hc && !x.iw),
        cs = S.cl.filter(c => c.id !== S.hc && c.tb > 200000).slice(0, 2);
      p.ls = true;
      p.lp = 100000;
      for (const c of cs)
        S.msg.unshift({ id: ++S.mid, d: 'Sat 19.7.97', t: `${c.nm} bid £60k`, b: 'A bid.', rd: false, g: 't',
          act: { k: 'bid', pid: p.id, cid: c.id, fee: 60000, mx: 100000, exp: S.wk + 2 } });
      S.ui.ib = 'r';
      S.ui.v = 'inbox';
      d.render();
    });
    await page.locator('.ms .mh').first().click();
    await page.locator('[data-a=bbest]').first().click();
    assert.equal(await page.locator('[data-a=bbest]').count(), 0, 'asked once');
    const acts = await page.evaluate(() => window.dugout.S.msg.slice(0, 2).map(m => [m.act.done || '', m.act.bo]));
    assert.equal(acts.filter(a => /dropped out/.test(a[0])).length, 1, 'one club drops out');
    assert.equal(acts.filter(a => !a[0]).length, 1, 'one best offer stands');
    // Turn it down, so the week can go on (open it first if the one shown was the other club's).
    if (!(await page.locator('[data-a=brej]').count())) await page.locator('.ms .mh').first().click();
    await page.locator('[data-a=brej]').first().click();
    assert.equal(await page.evaluate(() => window.dugout.S.msg.slice(0, 2).every(m => m.act.done)), true);
    await page.click('[data-a=ibt][data-k=a]'); // back to All for the steps after
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('transfer search, attribute filters and reset', async () => {
    await page.click('[data-v=transfers]');
    // The filters fold away: open them (they stay open until closed).
    assert.ok(await page.locator('#tf').isHidden(), 'filters folded at first');
    await page.click('[data-a=tfo]');
    await page.selectOption('#tf-ty', 'free');
    await page.click('[data-a=afadd]');
    await page.selectOption('#af-a0', '11');
    const minus = '[data-a=afs][data-k="0"][data-d="-1"]',
      plus = '[data-a=afs][data-k="0"][data-d="1"]',
      shown = () => page.evaluate(() => +(document.querySelector('#trs .mut').textContent.match(/Showing \d+ of (\d+)/) || [0, 0])[1]);
    await page.click(minus);
    await page.click(minus);
    assert.equal(await page.textContent('#af-v0'), '10+', 'minus twice from 12');
    const at10 = await shown();
    for (let i = 0; i < 4; i++) await page.click(plus);
    assert.equal(await page.textContent('#af-v0'), '14+');
    assert.deepEqual(await page.evaluate(() => window.dugout.S.ui.tf.af[0]), [11, 14]);
    assert.ok((await shown()) <= at10, 'a higher minimum never finds more players');
    for (let i = 0; i < 6; i++) await page.click(plus);
    assert.equal(await page.isDisabled(plus), true, 'plus stops at 20');
    assert.equal(await page.textContent('#af-v0'), '20+');
    assert.equal(await page.isDisabled('[data-a=tfreset]'), false);
    await page.click('[data-a=tfreset]');
    assert.equal(await page.locator('.afr').count(), 0);
  });
  await step('ready-made searches: a template, save, reload and delete', async () => {
    await page.selectOption('#tf-ty', 'all');
    await page.selectOption('#tf-tp', 'tG');
    assert.equal(await page.locator('.afr').count(), 5, 'the goalkeeper template sets five attributes');
    assert.equal(await page.inputValue('#tf-pos'), 'G');
    assert.equal(await page.locator('#tf-q').count(), 0, 'no name search');
    await page.click('[data-a=tfsave]');
    await page.fill('#svn', 'Keepers');
    await page.click('#f-svs [type=submit]');
    assert.equal(await page.evaluate(() => window.dugout.S.svs.length), 1);
    await page.click('[data-a=tfreset]');
    assert.equal(await page.locator('.afr').count(), 0);
    await page.selectOption('#tf-tp', 's0');
    assert.equal(await page.locator('.afr').count(), 5, 'the saved search comes back');
    await page.click('[data-a=tfsave]');
    await page.click('[data-a=tfdel][data-n="0"]');
    assert.equal(await page.evaluate(() => window.dugout.S.svs.length), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
    await page.click('[data-a=tfreset]');
  });
  await step('a young player shows a potential range, an older one does not', async () => {
    const [young, old] = await page.evaluate(() => {
      const d = window.dugout, S = d.S, age = p => S.yr - p.by;
      return [S.pl.find(p => p.c === S.hc && age(p) <= 21).id, S.pl.find(p => p.c >= 0 && age(p) >= 28).id];
    });
    const open = id => page.evaluate(i => { const d = window.dugout; d.S.ui.pid = i; d.S.ui.v = 'player'; d.render(); }, id);
    await open(young);
    assert.match(await page.textContent('#mn'), /Potential/);
    assert.doesNotMatch(await page.textContent('#mn'), /Knowledge/, 'your own players are known in full');
    await open(old);
    assert.doesNotMatch(await page.textContent('#mn'), /Potential/);
    await page.click('[data-v=transfers]');
  });
  await step('a player from another division shows knowledge and ranges, not exact numbers', async () => {
    const id = await page.evaluate(() => {
      const S = window.dugout.S;
      return S.pl.find(p => S.cl[p.c] && S.cl[p.c].d !== S.cl[S.hc].d).id;
    });
    await page.evaluate(i => { const d = window.dugout; d.S.ui.pid = i; d.S.ui.v = 'player'; d.render(); }, id);
    assert.match(await page.textContent('#mn'), /Knowledge\s*15%/);
    assert.ok((await page.locator('.at b', { hasText: /^\d+-\d+$/ }).count()) >= 10, 'attributes shown as ranges');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
    await page.click('[data-v=transfers]');
  });
  await step('player screen and history tab', async () => {
    await page.click('#trs .lk >> nth=0');
    for (const t of ['fit', 'con', 'hist', 'skills']) await page.click(`[data-a=ptab][data-t=${t}]`);
    assert.ok(await page.locator('.at').count() >= 19);
  });
  await step('contract talks open and close', async () => {
    const offer = page.locator('[data-a=free]');
    if (await offer.count()) {
      await offer.click();
      await page.fill('#tw', '50');
      // The extras: a signing-on fee, bonuses and a release clause, kept between offers.
      // Open the extras (already open if he insists on a release clause).
      if (!(await page.evaluate(() => document.querySelector('.ctx').open))) await page.click('.ctx summary');
      await page.fill('#tsf', '5000');
      await page.fill('#tab', '100');
      await page.fill('#tpb', '2000');
      await page.selectOption('#trc', '1.5');
      await page.selectOption('#tcc', { index: 1 });
      await page.click('#f-terms [type=submit]');
      assert.match(await page.textContent('#tr'), /\S/, 'the agent answers');
      assert.equal(await page.evaluate(() => window.dugout.S.ui.ngx?.ab), 100);
      assert.equal(await page.evaluate(() => window.dugout.S.ui.ngx?.pb), 2000);
      assert.match(await page.evaluate(() => window.dugout.S.ui.ngx?.cc), /^r:/);
      assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 390, 'no sideways scroll');
      if (await page.locator('[data-a=walk]').count()) await page.click('[data-a=walk]');
      else await page.click('[data-a=close]');
    }
  });
  await step('transfers: asking prices, shortlist, sorting, listing price and the six-month rule', async () => {
    await page.click('[data-v=transfers]');
    await page.click('[data-a=tfreset]').catch(() => {});
    await page.selectOption('#tf-mw', '2500');
    assert.match(await page.textContent('#trs'), /wanting up to £2,500 a week/);
    await page.selectOption('#tf-mw', '');
    await page.selectOption('#tf-so', 'price');
    await page.locator('#trs [data-a=star]').first().click();
    await page.selectOption('#tf-ty', 'short');
    assert.equal(await page.locator('#trs tbody tr').count(), 1, 'one player on the shortlist');
    assert.equal(await page.isDisabled('#tf-pos'), true, 'other filters greyed out on the shortlist');
    if (await page.locator('[data-a=scsl]').count()) {
      await page.click('[data-a=scsl]');
      assert.match(await page.textContent('#trs'), /Report (in \d wk|this week)/, 'the shortlist run has begun');
    }
    await page.selectOption('#tf-ty', 'all');
    // One attribute: Pace (11), a column of its own; a column's heading sorts by it.
    await page.selectOption('#tf-so', 'a11');
    assert.match(await page.textContent('#trs'), /sorted by pace/);
    assert.equal(await page.getAttribute('#trs th[aria-sort] [data-a=tfsort]', 'data-so'), 'a11');
    assert.ok((await page.locator('#trs td.atc').count()) > 5, 'pace shown in the rows');
    await page.selectOption('#tf-pos', 'DC');
    await page.click('#trs [data-a=tfsort][data-so="a7"]');
    assert.match(await page.textContent('#trs'), /sorted by heading/);
    assert.equal(await page.inputValue('#tf-so'), 'a7', 'the sort menu follows');
    // Scout from the results: the row then says when the report is due.
    if (await page.locator('#trs [data-a=scq]').count()) {
      await page.locator('#trs [data-a=scq]').first().click();
      assert.match(await page.textContent('#trs'), /Report (in \d wk|this week)/);
    }
    await page.selectOption('#tf-pos', '');
    await page.selectOption('#tf-so', 'r');
    await page.selectOption('#tf-wj', '1');
    await page.locator('#trs .lk', { hasNotText: 'Free agent' }).first().click();
    if (await page.locator('[data-a=bid]').count()) {
      await page.click('[data-a=bid]');
      assert.match(await page.textContent('#mdl'), /want £[\d.,]+[mk]? for him/);
      assert.match(await page.textContent('#mdl'), /He'd want about £[\d,]+ a week/);
      await page.click('[data-a=close]');
    }
    // List one of your own players at a price, and try one below the floor first.
    const own = await page.evaluate(() => window.dugout.S.pl.find(p => p.c === window.dugout.S.hc && !p.ls).id);
    await page.evaluate(id => { const d = window.dugout; d.S.ui.pid = id; d.S.ui.v = 'player'; d.render(); }, own);
    await page.click('[data-a=list]');
    await page.fill('#lp', '0');
    await page.click('#f-list [type=submit]');
    assert.match(await page.textContent('#lr'), /The lowest you can ask is/);
    await page.fill('#lp', '900000');
    await page.click('#f-list [type=submit]');
    assert.equal(await page.evaluate(id => window.dugout.S.pl.find(p => p.id === id).lp, own), 900000);
    assert.match(await page.textContent('.kv'), /Asking price£900k/);
    await page.click('[data-a=unlist]');
    assert.equal(await page.evaluate(id => window.dugout.S.pl.find(p => p.id === id).ls, own), false);
    // A free agent you sign can't move for six months.
    const fa = await page.evaluate(async () => {
      const d = window.dugout, mk = await import('/js/core/market.js');
      const p = d.S.pl.filter(x => x.c < 0).sort((a, b) => b.r - a.r)[0];
      mk.complete(p, d.S.hc, 0, 500, 2);
      d.S.ui.pid = p.id;
      d.S.ui.v = 'player';
      d.render();
      return p.id;
    });
    await page.click('[data-a=ptab][data-t=con]');
    assert.match(await page.textContent('.kv'), /Can moveFrom \w{3} \d+\.\d+\.\d+/);
    assert.ok(fa >= 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('finances and budget move', async () => {
    await page.click('[data-v=finances]');
    await page.click('[data-a=tp][data-d="1"]');
    const up = page.locator('[data-a=topup][data-n="500"]');
    if (!(await up.isDisabled())) await up.click();
  });
  await step('sponsorship and ground work', async () => {
    assert.match(await page.textContent('body'), /Sponsorship offers/);
    assert.equal(await page.locator('[data-a=spon]').count(), 3);
    await page.locator('[data-a=spon]').nth(1).click();
    assert.match(await page.textContent('body'), /for every league win/);
    assert.equal(await page.evaluate(() => window.dugout.S.so), null);
    assert.match(await page.textContent('body'), /Kit supplier offers/);
    assert.match(await page.textContent('body'), /Shirt sales and the club shop are running at \d+%/);
    assert.equal(await page.locator('[data-a=kit]').count(), 3);
    await page.locator('[data-a=kit]').nth(1).click();
    assert.match(await page.textContent('body'), /from shirt sales/);
    assert.equal(await page.evaluate(() => window.dugout.S.ko), null);
    assert.match(await page.textContent('body'), /twice a season: once in pre-season and once in January/);
    await page.click('[data-a=ask][data-k=t]');
    assert.match(await page.textContent('body'), /You've asked once this pre-season/);
    assert.equal(await page.locator('[data-a=ask][data-k=t]').isDisabled(), true);
    await page.evaluate(() => { window.dugout.S.cl[window.dugout.S.hc].bal = 5e7; window.dugout.render(); });
    await page.click('[data-a=build][data-k=ct]');
    await page.click('[data-a=buildok]');
    assert.match(await page.textContent('body'), /Building now: catering and club shop/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('backroom staff: refused, hired, sacked', async () => {
    await page.click('[data-v=staff]');
    assert.match(await page.textContent('body'), /Coach[\s\S]*Physio[\s\S]*Youth coach/);
    const ids = () => page.evaluate(() => window.dugout.S.st.co && window.dugout.S.st.co.id);
    const before = await ids();
    // One far above your standing is marked and can't be asked; one too dear is refused.
    await page.evaluate(() => {
      const S = window.dugout.S;
      S.sm.co[0].q = 20;
      S.sm.co[1].q = 1;
      S.sm.co[1].w = 1e6;
      window.dugout.render();
    });
    assert.match(await page.textContent('.cand'), /Won't come/);
    await page.locator('[data-a=shire][data-k=co]').first().click();
    await page.click('#f-hire [type=submit]');
    assert.match(await page.textContent('#hr'), /wage bill would rise/);
    assert.equal(await ids(), before);
    await page.click('#f-hire [data-a=close]');
    // A modest one joins.
    await page.evaluate(() => {
      const S = window.dugout.S;
      S.sm.co[1].w = 100;
    });
    await page.locator('[data-a=shire][data-k=co]').first().click();
    await page.click('#f-hire [type=submit]');
    assert.notEqual(await ids(), before, 'new coach in post');
    await page.click('[data-a=ssack][data-k=ph]');
    await page.click('[data-a=ssack2]');
    assert.equal(await page.evaluate(() => window.dugout.S.st.ph), null);
    assert.match(await page.textContent('body'), /Vacant/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('scouts: change an assignment, scout a player, see it on the shortlist', async () => {
    assert.equal(await page.locator('.scout').count(), 1, 'one scout');
    await page.selectOption('#sca0', 'd0');
    assert.deepEqual(await page.evaluate(() => window.dugout.S.sc[0].as), { k: 'd', d: 0, i: 0 });
    assert.match(await page.locator('#sca0 option:checked').textContent(), /Premier Division/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
    const id = await page.evaluate(() => {
      const S = window.dugout.S;
      return S.pl.find(p => S.cl[p.c] && S.cl[p.c].d === 0).id;
    });
    await page.evaluate(i => { const d = window.dugout; d.S.ui.pid = i; d.S.ui.v = 'player'; d.render(); }, id);
    await page.click('[data-a=scp]');
    assert.match(await page.textContent('#mn'), /is watching him: report in \d weeks?/);
    assert.equal(await page.evaluate(() => window.dugout.S.sc[0].as.k), 'p');
    await page.click('[data-a=star]');
    await page.click('[data-v=transfers]');
    await page.selectOption('#tf-ty', 'short');
    assert.match(await page.textContent('#trs'), /known 15%/);
    await page.selectOption('#tf-ty', 'all');
    await page.evaluate(() => { window.dugout.S.sl = []; });
    await page.click('[data-v=staff]');
    assert.match(await page.locator('#sca0 option:checked').textContent(), /report in/);
  });
  await step('match day: before the match, change formation and mentality, then kick off; can be turned off', async () => {
    const before = await page.evaluate(() => (window.dugout.S.cm || []).length);
    for (let i = 0; i < 6 && !(await page.locator('.pre').count()); i++) {
      await page.click('#go');
      while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
    }
    await page.waitForSelector('.pre');
    assert.equal(await page.textContent('#go'), 'Kick off');
    assert.equal(await page.evaluate(() => (window.dugout.S.cm || []).length), before, 'nothing played yet');
    assert.match(await page.textContent('.pre'), /Rating[\s\S]*Position[\s\S]*Form/);
    const fm = await page.evaluate(() => window.dugout.S.cl.find(c => c.id === window.dugout.S.hc).fm);
    await page.locator(`.pre [data-a=fm]:not([data-f="${fm}"])`).first().click();
    assert.notEqual(await page.evaluate(() => window.dugout.S.cl.find(c => c.id === window.dugout.S.hc).fm), fm, 'formation changed');
    await page.click('.pre [data-a=mt][data-m=A]');
    assert.equal(await page.evaluate(() => window.dugout.S.cl.find(c => c.id === window.dugout.S.hc).mt), 'A');
    assert.ok(await page.locator('.pre').count(), 'still on Match day after a change');
    await page.click('.pre [data-a=view][data-v=squad]');
    await page.click('#go');
    assert.ok(await page.locator('.pre').count(), 'Continue from the squad comes back to Match day');
    await page.click('[data-a=ko]');
    await playOut();
    assert.ok(await page.evaluate(() => (window.dugout.S.cm || []).length) > before, 'the match was played');
    // League results say how you played; a cup tie has no such message, so check the setting held.
    if ((await page.evaluate(() => window.dugout.S.cm.at(-1).k)) === 'l') assert.match(await page.evaluate(() => window.dugout.S.msg.map(m => m.b).find(b => /You played/.test(b))), /\(attacking\)/);
    assert.equal(await page.evaluate(() => window.dugout.S.cl.find(c => c.id === window.dugout.S.hc).mt), 'A');
    await page.click('[data-v=game]');
    await page.click('[data-a=pmo][data-o="1"]');
    assert.equal(await page.evaluate(() => window.dugout.S.pmo), 1);
    await cont();
    assert.equal(await page.locator('.pre').count(), 0, 'turned off: no Match day');
    await page.click('[data-v=game]');
    await page.click('[data-a=pmo][data-o="0"]');
    await page.evaluate(() => { const S = window.dugout.S; S.cl.find(c => c.id === S.hc).mt = 'D'; });
  });
  await step('ten weeks, answering any offers', async () => {
    for (let i = 0; i < 10; i++) {
      await cont();
      while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
      const label = await page.textContent('#go');
      if (/^Reply/.test(label)) { await cont(); await page.locator('[data-a=brej]').first().click(); }
    }
    assert.ok(await page.evaluate(() => window.dugout.S.wk) >= 6);
    assert.equal(await page.evaluate(() => window.dugout.S.sel.xi.filter(Boolean).length), 11, 'your team is still picked');
    assert.match(await page.evaluate(() => window.dugout.S.msg.map(m => m.b).find(b => /You played/.test(b))), /\(defensive\)/);
  });
  await step('match screen: the replay, speed, skip, then read it again from the inbox and fixtures', async () => {
    // Continue until a match plays (an offer to answer can come first).
    for (let i = 0; i < 6 && !(await page.locator('.msb').count()); i++) {
      await page.click('#go');
      while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
    }
    await page.waitForSelector('.msb');
    assert.equal(await page.locator('#nv').isHidden(), true, 'menu hidden while it plays');
    assert.equal(await page.locator('#cb').isHidden(), true, 'Continue hidden while it plays');
    // Press and release like a person (150ms apart) while it plays: the replay must not redraw
    // the buttons between the two, or the click is lost. Done early in the match, and mostly at
    // Normal speed, so a slow runner can't reach full-time (when the buttons rightly change).
    const press = async sel => {
      await page.locator(sel).scrollIntoViewIfNeeded();
      const bx = await page.locator(sel).boundingBox();
      await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(150);
      await page.mouse.up();
    };
    const speed = () => page.evaluate(() => window.dugout.S.ui.msp || 'n');
    await press('[data-a=msp][data-k=q]');
    assert.equal(await speed(), 'q', 'a slow press changes the speed');
    await press('[data-a=msp][data-k=n]');
    assert.equal(await speed(), 'n');
    const n0 = await page.locator('.cm li').count();
    // Wait for the next line rather than a fixed time: CI runners can be slow.
    const moved = await page
      .waitForFunction(n => document.querySelectorAll('.cm li').length > n, n0, { timeout: 15000 })
      .then(() => true, () => false);
    assert.ok(moved, 'the commentary moves on');
    // Skip while it redraws fastest, at Quick.
    await press('[data-a=msp][data-k=q]');
    assert.equal(await speed(), 'q');
    await press('[data-a=mskip]');
    // Skipping stops at half-time (the panel) or the end; wait for one of them to be drawn.
    await page.waitForFunction(() => document.querySelector('[data-a=sh2]') || /Full-time|on penalties/.test((document.querySelector('.now')?.textContent || '') + (document.querySelector('.cm')?.textContent || '')));
    // Half-time: the panel, a substitution, the other scores; then the second half.
    if (await page.locator('[data-a=sh2]').count()) {
      assert.match(await page.textContent('.htt'), /Rating/, 'the half-time team sheet');
      assert.match(await cmText(), /Half-time/);
      assert.doesNotMatch(await cmText(), /Full-time/);
      assert.equal(await page.evaluate(() => window.dugout.S.htp), 1, 'stopped, unsaved');
      // A substitution when there is one to make (the world is seeded from the clock: injuries
      // may have used them all, or the bench may be empty).
      const canSub = (await page.locator('#hsi0 option').count()) > 1 && (await page.locator('#hso0 option').count()) > 2;
      let onName = null;
      if (canSub) {
        const offV = await page.locator('#hso0 option').nth(2).getAttribute('value'),
          onV = await page.locator('#hsi0 option').nth(1).getAttribute('value');
        await page.selectOption('#hso0', offV);
        await page.selectOption('#hsi0', onV);
        onName = await page.evaluate(id => window.dugout.S.pl.find(p => p.id === +id).l, onV);
      }
      await page.click('[data-a=htm][data-m=A]');
      await page.click('[data-a=hti][data-k=t][data-v=H]');
      assert.equal(await page.evaluate(() => window.dugout.S.ui.htc.ins.t), 'H', 'second-half instructions');
      if (canSub) assert.notEqual(await page.locator('#hso0').inputValue(), '', 'the choice survives a redraw');
      if ((await page.evaluate(() => window.dugout.S.cm.at(-1).k)) === 'l')
        assert.match(await page.textContent('.ost'), /\d-\d/, 'other scores at half-time');
      // A new shape: everyone placed by best fit, then two swapped by clicking.
      const fm0 = await page.evaluate(() => window.dugout.S.ui.mq.ht.fm),
        fm1 = fm0 === '4-5-1' ? '4-4-2' : '4-5-1';
      await page.click(`[data-a=htf][data-f="${fm1}"]`);
      assert.match(await page.textContent('.htp'), new RegExp(`Playing ${fm1}|\\(${fm1} with`), 'the new shape');
      const pl0 = await page.evaluate(() => window.dugout.S.ui.htc.pl.slice());
      await page.click('[data-a=htw][data-i="1"]');
      await page.click('[data-a=htw][data-i="2"]');
      const pl1 = await page.evaluate(() => window.dugout.S.ui.htc.pl.slice());
      assert.equal(pl1[1], pl0[2], 'swapped');
      assert.equal(pl1[2], pl0[1]);
      await press('.htp [data-a=sh2]');
      await press('[data-a=mskip]');
      await page.waitForFunction(() => /Full-time|on penalties/.test((document.querySelector('.now')?.textContent || '') + (document.querySelector('.cm')?.textContent || '')));
      if (onName) assert.match(await cmText(), new RegExp(onName));
      assert.equal(await page.evaluate(() => window.dugout.S.htp), undefined);
    }
    assert.match(await cmText(), /(Full-time|on penalties)/);
    assert.ok(
      await page.evaluate(() => ![...document.querySelectorAll('.cm li')].some(l => l.textContent.endsWith(document.querySelector('.now').textContent))),
      'the latest line is in the box, not repeated in the list'
    );
    while (await page.locator('[data-a=mnext]').textContent() !== 'Done') {
      await page.click('[data-a=mnext]');
      await playOut0();
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
    await page.click('[data-a=mnext]');
    assert.equal(await page.locator('#nv').isHidden(), false);
    const mid = await page.evaluate(() => window.dugout.S.msg.find(m => m.act && m.act.k === 'cm').id);
    await page.click(`[data-a=msg][data-id="${mid}"]`);
    await page.click('[data-a=cmv]');
    assert.match(await cmText(), /(Full-time|on penalties)/);
    await page.click('[data-a=back]');
    await page.click('[data-v=fixtures]');
    await page.click('.cml >> nth=0');
    assert.ok(await page.locator('.msb').count());
    await page.click('[data-a=back]');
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
    // Play on until the week has moved (a bid waiting for an answer holds it up: reject and go on).
    const wk0 = await page.evaluate(() => window.dugout.S.wk);
    for (let i = 0; i < 4 && (await page.evaluate(() => window.dugout.S.wk)) === wk0; i++) {
      while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
      await cont();
    }
    while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
    const S = () => page.evaluate(() => window.dugout.S);
    assert.ok(!(await S()).sel.xi.includes(id), 'the coach replaced him in your team');
    assert.ok((await S()).msg.some(m => /\(.+ is injured\)/.test(m.b)), 'you were told who replaced him');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('cups: the table tabs, your ties on the fixtures and the cups message', async () => {
    await page.click('[data-v=table]');
    for (const d of ['0', '1', '2']) {
      await page.click(`[data-a=tdiv][data-d="${d}"]`);
      assert.match(await page.textContent('#mn'), [/Premier/, /Division One/, /Division Two/][d]);
      assert.equal(await page.locator('#mn tbody tr').count(), 20);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'five tabs fit');
    await page.click('[data-a=tdiv][data-d="l"]');
    assert.match(await page.textContent('#mn'), /First round/);
    assert.match(await page.textContent('.hb'), /League Cup/);
    await page.click('[data-a=tdiv][data-d="c"]');
    assert.match(await page.textContent('#mn'), /First round/);
    assert.match(await page.textContent('#mn'), /final is at a neutral ground, after the last league match/);
    // The two European cups: a tab each, their first rounds drawn.
    for (const [d, n, who] of [
      ['e', /European Cup/, /champions of each nation/],
      ['w', /Cup Winners' Cup/, /cup winners/]
    ]) {
      await page.click(`[data-a=tdiv][data-d="${d}"]`);
      assert.match(await page.textContent('.hb'), n);
      assert.match(await page.textContent('#mn'), /First round/);
      assert.match(await page.textContent('#mn'), who);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
    await page.click('[data-v=fixtures]');
    const mine = await page.evaluate(() => {
      const S = window.dugout.S;
      return ['l', 'c'].some(k => S.cup[k].rd.some(r => r.some(t => t.h === S.hc || t.a === S.hc)));
    });
    if (mine) assert.match(await page.textContent('#mn'), /Cup, /);
    assert.ok(await page.evaluate(() => window.dugout.S.msg.some(m => m.t === 'The cups')));
    if (await page.evaluate(() => window.dugout.S.f.cg > 0)) {
      await page.click('[data-v=finances]');
      assert.match(await page.textContent('#mn'), /Cup gates/);
    }
  });
  await step('Scotland: its tables, a division tab, and the League filter in transfers', async () => {
    await page.click('[data-v=table]');
    await page.click('[data-a=tdiv][data-d="b:SCO:0"]');
    assert.match(await page.textContent('main'), /Scottish Premier Division/);
    await page.click('[data-a=tdiv][data-d="b:SCO:3"]');
    assert.match(await page.textContent('main'), /Scottish Division Three/);
    assert.equal(await page.locator('main tbody tr').count(), 10);
    assert.equal(await page.locator('tr.zp').count(), 1, 'the champions go up');
    await page.click('[data-v=transfers]');
    await page.selectOption('#tf-lg', 'SCO');
    await page.waitForFunction(() => /Showing/.test(document.querySelector('#trs')?.textContent || ''));
    const club = await page.textContent('#trs tbody tr small');
    const names = await page.evaluate(() => window.dugout.S.bg.map(c => c.nm));
    assert.ok(names.some(n => club.includes(n)), 'a Scottish club');
    await page.selectOption('#tf-lg', '');
  });
  await step('Sweden and Norway: one division each, no promotion, a break in the calendar', async () => {
    await page.click('[data-v=table]');
    for (const [lg, nm] of [['SWE', /Swedish League/], ['NOR', /Norwegian League/]]) {
      await page.click(`[data-a=tdiv][data-d="b:${lg}:0"]`);
      const t = await page.textContent('main');
      assert.match(t, nm);
      assert.match(t, /No promotion or relegation/);
      assert.match(t, /then it breaks until the summer/);
      assert.equal(await page.locator('main tbody tr').count(), 14);
      assert.equal(await page.locator('tr.zp, tr.zr').count(), 0, 'nobody goes up or down');
      assert.equal(await page.locator(`[data-a=tdiv][data-d="b:${lg}:1"]`).count(), 0, 'no division row');
    }
  });
  await step('table, fixtures, inbox and game screens', async () => {
    await page.click('[data-v=table]');
    await page.click('[data-a=tdiv][data-d="1"]');
    assert.equal(await page.locator('tr.zp').count(), 2, 'top two go up');
    assert.equal(await page.locator('tr.zo').count(), 4, '3rd to 6th in the play-offs');
    // History: every tab draws; mid-season in the first year, it says when records begin.
    await page.click('[data-a=tdiv][data-d=h]');
    for (const k of ['s', 'h', 'r', 'c']) {
      await page.click(`[data-a=hy][data-k=${k}]`);
      assert.equal(await page.locator(`[data-a=hy][data-k=${k}].on`).count(), 1);
    }
    assert.match(await page.textContent('#mn'), /first entry is written|Records began/);
    await page.click('[data-a=hy][data-k=r]');
    assert.match(await page.textContent('#mn'), /Biggest win/);
    for (const v of ['table', 'fixtures', 'inbox', 'game']) await page.click(`[data-v=${v}]`);
    await page.click('[data-a=tdiv][data-d="0"]').catch(() => {});
    await page.fill('#mgn', 'Sam Holt');
    await page.click('#f-mgr [type=submit]');
    assert.match(await page.textContent('header'), /Manager: Sam Holt/);
  });
  await step('morale: squad and player screen, a transfer request with List and Refuse', async () => {
    await page.click('[data-v=squad]');
    assert.match(await page.textContent('.sum'), /Morale (Superb|Good|Fine|Low|Very low)/);
    // Two unhappy players about to ask to leave.
    const ids = await page.evaluate(() => {
      // No release clause: an AI club can trigger one in any week (clauses), and he'd be gone.
      const S = window.dugout.S, q = S.pl.filter(p => p.c === S.hc && !p.lo && !p.ls && !p.iw && !p.rcl).slice(-2);
      for (const p of q) { p.mo = 1; p.mq = 2; p.a[3] = 1; delete p.tq; }
      return q.map(p => p.id);
    });
    await page.click(`[data-a=pl][data-id="${ids[0]}"]`);
    assert.match(await page.textContent("#mn"), /Morale\s*Very low/);
    // The requests come from the week's morale round, so the whole week has to be played: no bid
    // left waiting (that stops the week), and a midweek cup tie stops it half-way (S.hw).
    const rejectBids = async () => {
      await page.click('[data-v=inbox]');
      while (await page.locator('[data-a=brej]').count()) await page.locator('[data-a=brej]').first().click();
    };
    // Only requests made from now on: either may have an older one from earlier in the run.
    const from = await page.evaluate(() => window.dugout.S.mid);
    const asked = () =>
      page.evaluate(
        ([ids, from]) =>
          ids.every(pid => window.dugout.S.msg.some(m => m.id > from && m.act && m.act.k === 'treq' && m.act.pid === pid)),
        [ids, from]
      );
    for (let i = 0; i < 3 && (i === 0 || !(await asked())); i++) {
      await rejectBids();
      await cont();
    }
    await rejectBids();
    const why = await page.evaluate(ids => {
      const S = window.dugout.S;
      return JSON.stringify({ wk: S.wk, hw: S.hw, ps: ids.map(id => S.pl.find(p => p.id === id)).map(p => p && { c: p.c === S.hc, mo: p.mo, mq: p.mq, tq: p.tq, ls: p.ls, lo: !!p.lo }) });
    }, ids);
    assert.ok(await asked(), `both asked to leave: ${why}`);
    for (const [k, id] of [['tlist', ids[0]], ['tref', ids[1]]]) {
      const mid = await page.evaluate(
        ([pid, from]) => window.dugout.S.msg.find(m => m.id > from && m.act && m.act.k === 'treq' && m.act.pid === pid).id,
        [id, from]
      );
      await page.click(`[data-a=msg][data-id="${mid}"]`);
      await page.click(`[data-a=${k}][data-id="${mid}"]`);
    }
    const [l, r] = await page.evaluate(ids => ids.map(id => window.dugout.S.pl.find(p => p.id === id)), ids);
    assert.ok(l.ls && !r.ls, 'listed one, refused the other');
    assert.ok(r.tq, `no new request for a while: ${JSON.stringify({ c: r.c, mine: r.c === (await page.evaluate(() => window.dugout.S.hc)), mo: r.mo, mq: r.mq, lo: r.lo, rcl: r.rcl, h: (r.h || []).slice(-2) })}`);
  });
  await step('loans: borrow a player, see him on the squad, make one of yours available', async () => {
    await page.evaluate(() => {
      const S = window.dugout.S;
      // Ample room in the wage budget: the world differs every run (it is seeded from the clock),
      // and the top player on the list can earn more than a small top-up.
      S.cl[S.hc].wb += 1e6;
      S.cl[S.hc].tb += 1e7; // and for a loan fee
      S.wk = Math.min(S.wk, 30);
    });
    await page.click('[data-v=transfers]');
    await page.click('[data-a=tfreset]').catch(() => {});
    await page.selectOption('#tf-ty', 'loan');
    assert.match(await page.textContent('#mn'), /Loan/);
    // Try the first few players on the list; a club may still say no (shown in #lnr).
    let id = null;
    const why = [];
    for (let i = 0; i < 5 && id == null; i++) {
      if (i) {
        await page.click('[data-v=transfers]');
        await page.selectOption('#tf-ty', 'loan');
      }
      const rows = page.locator('.trt [data-a=pl]');
      if ((await rows.count()) <= i) break;
      await rows.nth(i).click();
      await page.click('[data-a=loan]');
      await page.selectOption('#lw', '1');
      await page.click('#f-loan [type=submit]');
      const pid = await page.evaluate(() => window.dugout.S.ui.pid);
      if (await page.evaluate(i => !!window.dugout.S.pl.find(p => p.id === i).lo, pid)) id = pid;
      else {
        why.push(await page.textContent('#lnr').catch(() => '?'));
        await page.click('#f-loan [data-a=close]').catch(() => {});
        await page.keyboard.press('Escape');
      }
    }
    assert.ok(id != null, `he is on loan (refusals: ${why.join(' | ')})`);
    assert.match(await page.textContent('#mn'), /On loan/);
    await page.click('[data-v=squad]');
    assert.ok(await page.locator('.tag', { hasText: 'Loan' }).count() >= 1);
    await page.locator('#mn [data-a=pl]').first().click();
    if (await page.locator('[data-a=la]').count()) {
      await page.click('[data-a=la]');
      assert.match(await page.textContent('#mn'), /Available For Loan|Not available for loan/);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
  });
  await step('career survives a reload', async () => {
    const wk = await page.evaluate(() => window.dugout.S.wk);
    await page.reload();
    await page.waitForFunction(() => window.dugout && window.dugout.S && window.dugout.S.hc >= 0);
    assert.equal(await page.evaluate(() => window.dugout.S.wk), wk);
    assert.equal(await page.evaluate(() => window.dugout.S.mgr), 'Sam Holt', 'the new name was saved');
  });
  await step('save file: download it, start another career, load it back', async () => {
    await page.click('[data-v=game]');
    const S0 = await page.evaluate(() => ({ wk: window.dugout.S.wk, hc: window.dugout.S.hc, n: window.dugout.S.pl.length }));
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a=dl]')]);
    assert.match(dl.suggestedFilename(), /^dugout-[a-z0-9-]+-\d{4}-\d{2}-\d{2}\.json$/);
    const file = await dl.path();
    assert.match(await page.textContent('.dlr'), /Downloaded dugout-/);
    // On the new game screen a save file loads straight in (there is no career to lose).
    await page.click('[data-a=newq]');
    await page.click('[data-a=newgame]');
    await page.setInputFiles('#upf', file);
    await page.waitForFunction(hc => window.dugout.S.hc === hc, S0.hc);
    assert.equal(await page.evaluate(() => window.dugout.S.wk), S0.wk);
    // Another career in this browser (a son's, say), from the Game screen.
    await page.click('[data-v=game]');
    await page.click('[data-a=newq]');
    await page.click('[data-a=newgame]');
    await page.click('.card >> nth=0');
    assert.equal(await page.evaluate(() => window.dugout.S.wk), 0);
    // Not a save file: refused, nothing changes.
    await page.click('[data-v=game]');
    await page.setInputFiles('#upf', { name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
    await page.waitForFunction(() => /isn't a Dugout save file/.test(document.querySelector('#upr').textContent));
    // The real one: asks first, names both careers, then loads.
    await page.setInputFiles('#upf', file);
    await page.waitForSelector('[data-a=uplgo]');
    assert.match(await page.textContent('#mdl'), /It replaces the career in this browser/);
    await page.click('[data-a=uplgo]');
    assert.deepEqual(await page.evaluate(() => ({ wk: window.dugout.S.wk, hc: window.dugout.S.hc, n: window.dugout.S.pl.length })), S0);
    await page.reload();
    await page.waitForFunction(() => window.dugout && window.dugout.S && window.dugout.S.hc >= 0);
    assert.equal(await page.evaluate(() => window.dugout.S.wk), S0.wk, 'the loaded career is saved in this browser');
  });
  await step('a save the browser refuses: a warning on every screen until saving works again', async () => {
    await page.evaluate(() => {
      window.__set = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
    });
    await page.click('[data-v=game]');
    await page.fill('#mgn', 'Sam Holt');
    await page.click('#f-mgr [type=submit]');
    assert.match(await page.textContent('.savew'), /isn't being saved.*storage for this site is full/);
    await page.click('[data-v=squad]');
    assert.equal(await page.locator('.savew').count(), 1, 'still shown on another screen');
    await page.evaluate(() => {
      Storage.prototype.setItem = window.__set;
    });
    await page.click('[data-v=game]');
    await page.click('#f-mgr [type=submit]');
    assert.equal(await page.locator('.savew').count(), 0, 'gone once a save works');
  });
  await step('jobs: the list, sacked, out of work, an offer taken', async () => {
    await page.click('[data-v=jobs]');
    assert.match(await page.textContent('#mn'), /Your reputation as a manager[\s\S]*Vacancies[\s\S]*Your career[\s\S]*Managers in/);
    assert.equal(await page.locator('[data-a=resign]').count(), 1);
    await page.evaluate(() => window.dugout.sack('Results have not been good enough.'));
    assert.match(await page.textContent('#cs'), /Out of work/);
    assert.equal(await page.locator('[data-v=squad]').count(), 0, 'no club screens');
    for (const v of ['inbox', 'table', 'fixtures', 'game', 'jobs']) await page.click(`[data-v=${v}]`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'no sideways scroll');
    // Weeks pass until a club calls.
    for (let i = 0; i < 30 && !(await page.locator('[data-a=jacc]').count()); i++) {
      await page.click('#go');
      await page.click('[data-v=jobs]');
    }
    await page.click('[data-a=jacc] >> nth=0');
    await page.click('[data-a=jacc2]');
    assert.doesNotMatch(await page.textContent('#cs'), /Out of work/);
    // The big moment, then on.
    assert.match(await page.textContent('#mn'), /A new job[\s\S]*You are the new manager/);
    await page.click('[data-a=bmok]');
    await page.click('[data-v=squad]');
    await page.click('[data-v=finances]');
    assert.match(await page.textContent('#mn'), /since you took over/);
  });
  await step('training focus on the Staff screen', async () => {
    await page.click('[data-v=staff]');
    await page.click('[data-a=trn][data-k=Y]');
    assert.equal(await page.evaluate(() => window.dugout.S.tf), 'Y');
    assert.match(await page.textContent('.trn'), /21 or under/);
    await page.click('[data-a=trn][data-k=B]');
    assert.equal(await page.evaluate(() => window.dugout.S.tf), undefined);
  });
  await step('team instructions on the Squad screen', async () => {
    await page.click('[data-v=squad]');
    if (!(await page.isVisible('[data-a=ins][data-k=p][data-v=H]'))) await page.click('[data-a=tco]');
    await page.click('[data-a=ins][data-k=p][data-v=H]');
    assert.match(await page.textContent('.tco'), /pressing high/);
    assert.deepEqual(await page.evaluate(() => window.dugout.S.cl[window.dugout.S.hc].ins), { p: 'H' });
    assert.equal(await page.getAttribute('[data-a=ins][data-k=p][data-v=H]', 'aria-pressed'), 'true');
    await page.click('[data-a=ins][data-k=p][data-v=N]');
    assert.equal(await page.evaluate(() => window.dugout.S.cl[window.dugout.S.hc].ins), undefined);
  });
  await step('set-piece takers on the Squad screen', async () => {
    await page.click('[data-v=squad]');
    assert.match(await page.textContent('#tk-p option:first-child'), /Best available \(/);
    const v = await page.locator('#tk-p option').nth(2).getAttribute('value');
    await page.selectOption('#tk-p', v);
    assert.equal(await page.evaluate(() => window.dugout.S.tk.p), +v);
    await page.selectOption('#tk-p', '');
    assert.equal(await page.evaluate(() => window.dugout.S.tk), undefined);
  });
  await step('choosing a captain on the Squad screen', async () => {
    assert.match(await page.textContent('#cps option:first-child'), /Best leader \(/);
    const v = await page.locator('#cps option').nth(3).getAttribute('value');
    await page.selectOption('#cps', v);
    assert.equal(await page.evaluate(() => window.dugout.S.cpt), +v);
    assert.equal(await page.locator('.tag:text-is("Capt")').count(), 1, 'one Capt tag');
    await page.selectOption('#cps', '');
    assert.equal(await page.evaluate(() => window.dugout.S.cpt), undefined);
  });
  await step('the Stats tab: leaders by division and your squad', async () => {
    await page.click('[data-v=table]');
    await page.click('[data-a=tdiv][data-d=s]');
    const t = await page.textContent('#mn');
    assert.match(t, /Top scorers[\s\S]*Assists[\s\S]*Best average rating[\s\S]*Clean sheets[\s\S]*Your squad/);
    await page.click('[data-a=sdiv][data-d="0"]');
    assert.equal(await page.evaluate(() => window.dugout.S.ui.sd), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, 'no sideways scroll');
  });
  await step('help text off, the keep-a-copy reminder, Back and keyboard shortcuts', async () => {
    await page.click('[data-v=squad]');
    const help = () => page.locator('.hlp:visible').count();
    assert.ok((await help()) > 0, 'help text shows by default');
    await page.click('[data-v=game]');
    await page.click('[data-a=nhl][data-o="1"]');
    await page.click('[data-v=squad]');
    assert.equal(await help(), 0, 'help text off');
    await page.click('[data-v=game]');
    await page.click('[data-a=nhl][data-o="0"]');
    // Four days without a copy: the reminder, gone once a copy is downloaded.
    await page.evaluate(() => {
      window.dugout.S.dk = { f: Date.now() - 4 * 864e5 };
      window.dugout.render();
    });
    assert.match(await page.textContent('.dln'), /Keep a copy of your career/);
    await page.click('.dln [data-a=dlz]');
    assert.equal(await page.locator('.dln').count(), 0, 'snoozed');
    await page.evaluate(() => {
      window.dugout.S.dk = { f: Date.now() - 4 * 864e5 };
      window.dugout.render();
    });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('.dln [data-a=dl]')]);
    assert.match(dl.suggestedFilename(), /\.json$/);
    await page.click('[data-v=inbox]');
    assert.equal(await page.locator('.dln').count(), 0, 'gone after a download');
    assert.match(await page.textContent('#mn'), /./);
    // Back returns through the screens.
    await page.click('[data-v=squad]');
    await page.click('[data-v=finances]');
    await page.goBack();
    assert.equal(await page.evaluate(() => window.dugout.S.ui.v), 'squad');
    await page.goBack();
    assert.equal(await page.evaluate(() => window.dugout.S.ui.v), 'inbox');
    // Keys: a screen each, never while typing.
    await page.keyboard.press('l');
    assert.equal(await page.evaluate(() => window.dugout.S.ui.v), 'table');
    await page.keyboard.press('g');
    await page.click('#mgn');
    await page.keyboard.press('s');
    assert.equal(await page.evaluate(() => window.dugout.S.ui.v), 'game', 'typing is not a shortcut');
    await page.click('h2.hb');
    await page.keyboard.press('t');
    assert.equal(await page.evaluate(() => window.dugout.S.ui.v), 'transfers');
    // The filters fold away again, and open.
    assert.ok(await page.locator('#tf').isVisible(), 'still open from earlier');
    await page.click('[data-a=tfo]');
    assert.ok(await page.locator('#tf').isHidden());
    await page.click('[data-a=tfo]');
    assert.ok(await page.locator('#tf').isVisible());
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
