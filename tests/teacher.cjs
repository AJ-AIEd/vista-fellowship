// A teacher uses VISTA from start to finish, one step at a time. Synthetic words only.
// npm run build && PORT=8821 npm run serve, then: VISTA_URL=http://127.0.0.1:8821 node tests/teacher.cjs
const {chromium} = require(process.env.PW || 'playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const base = process.env.VISTA_URL || 'http://127.0.0.1:8765', opt = {executablePath: process.env.VISTA_BROWSER || process.env.X};
const ready = p => p.waitForFunction(() => document.documentElement.dataset.vistaReady === 'true');
const saved = p => p.waitForFunction(() => document.getElementById('saveIndicator').dataset.state === 'saved');
const next = p => p.locator('.view.active .pacer-next').click(), hash = p => p.evaluate(() => location.hash);
// Fill every visible field on the page, then return what was typed.
const fill = async (p, words) => {
  for (const c of await p.locator('.view.active .cl-card:visible').all()) if (!(await c.getAttribute('class')).includes(' on')) await c.click();
  for (const s of ['.rc[data-d="subs"]', '.sail-row[data-level="L3"]']) { const e = p.locator('.view.active ' + s + ':visible'); if (await e.count() && !(await e.getAttribute('class')).includes(' on')) await e.click(); }
  for (const b of await p.locator('.view.active input[type=checkbox]:visible').all()) await b.check();
  for (const f of await p.locator('.view.active :is(textarea,input[type=text]):visible').all()) { const id = await f.getAttribute('id'); if (['fdate', 'ahtrsail'].includes(id)) continue; const v = id === 'fa' || id === 'faf' ? 'Source evaluation' : `My note for ${id}`; await f.fill(v); words[id] = v; }
};
const check = async (p, words) => { for (const [id, v] of Object.entries(words)) assert.equal(await p.locator('#' + id).inputValue(), v, id); };
const all = {
  async wholeCycle() {
    for (const [w, h] of [[1280, 800], [390, 844]]) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vista-t-')), o = {...opt, viewport: {width: w, height: h}, acceptDownloads: true};
      let c = await chromium.launchPersistentContext(dir, o), p = await c.newPage(); const errors = [], sent = [];
      p.on('pageerror', e => errors.push(e.message)); p.on('request', r => { if (r.method() !== 'GET') sent.push(r.url()); });
      await p.goto(base + '/vista'); await ready(p); assert.equal(await p.locator('input[type=password]').count(), 0);
      await p.locator('#startOwn').click(); const words = {}; let pages = 0;
      while (await p.evaluate(() => VistaForm.view()) !== 'launch' && pages < 30) { await fill(p, words); pages++; await next(p); }
      assert.equal(pages, 16); assert.ok(Object.keys(words).length >= 28, 'fields ' + Object.keys(words).length); await saved(p); await check(p, words);
      // Close the whole browser and come back.
      await c.close(); c = await chromium.launchPersistentContext(dir, o); p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
      await p.goto(base + '/vista'); await ready(p); await check(p, words); assert.equal(await p.locator('.cl-card.on').count(), 5); assert.equal(await p.locator('.rc.on').getAttribute('data-d'), 'subs');
      assert.ok(await p.locator('#startResume').isVisible()); await p.locator('#startResume').click(); assert.notEqual(await p.evaluate(() => VistaForm.view()), 'launch');
      // Report, then a backup carried to a different device.
      await p.locator('#reportButton').click(); await p.waitForSelector('#reportFrame'); assert.match(await p.frameLocator('#reportFrame').locator('body').innerText(), /My note for dd4/); await p.locator('.dialog-close:visible').click();
      await p.locator('#cycleButton').click(); const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#cyclesDialog .dialog-tools button').first().click()]); const file = path.join(dir, 'b.json'); await d.saveAs(file);
      const b2 = await chromium.launch(opt), q = await b2.newPage(); await q.goto(base + '/vista'); await ready(q); await q.locator('#cycleButton').click(); await q.setInputFiles('#backupFile', file); await q.locator('.cycle-row .primary').first().click(); await check(q, words); await b2.close();
      assert.deepEqual(errors, []); assert.deepEqual(sent.filter(u => !/_vercel/.test(u)), [], 'nothing is sent'); await c.close(); console.log('whole cycle', w, pages, 'pages', Object.keys(words).length, 'answers kept');
    }
  },
  async backButton() {
    const b = await chromium.launch(opt), p = await b.newPage({viewport: {width: 390, height: 844}}); await p.goto(base + '/vista'); await ready(p); await p.locator('#startOwn').click(); await p.locator('#s1task').fill('A task I teach every year.'); await next(p); await next(p); assert.equal(await hash(p), '#initial/3');
    await p.goBack(); assert.equal(await hash(p), '#initial/2'); assert.ok(await p.locator('.cl-card').first().isVisible()); await p.goBack(); assert.ok(await p.locator('#s1task').isVisible()); assert.equal(await p.locator('#s1task').inputValue(), 'A task I teach every year.'); await p.goBack(); assert.ok(await p.locator('#view-launch').isVisible());
    await p.goForward(); await p.goForward(); await p.reload(); await ready(p); assert.equal(await hash(p), '#initial/2'); assert.ok(await p.locator('.cl-card').first().isVisible()); assert.equal(await p.locator('#s1task').inputValue(), 'A task I teach every year.');
    await p.locator('#stageSelect').selectOption('redesign'); await p.getByRole('button', {name: /Go to the estimate/}).click(); assert.ok(await p.locator('.rc').first().isVisible()); assert.equal(await hash(p), '#initial/3');
    await p.locator('.view.active .pacer-whole').click(); assert.ok(await p.locator('#s1task').isVisible() && await p.locator('#lr1').isVisible()); await p.locator('.view.active .pacer-whole').click(); assert.equal(await p.locator('#lr1').isVisible(), false);
    await p.locator('#langToggle').click(); assert.match(await p.locator('.view.active .pacer-next').innerText(), /Siguiente/); assert.equal(await p.locator('#s1task').inputValue(), 'A task I teach every year.'); await p.locator('#stageSelect').selectOption('implementation'); assert.ok(await p.locator('.leave-box button').isVisible(), 'backup offered before teaching'); console.log('back button, reload, whole page, Spanish'); await b.close();
  },
  async oldDraftAndBlocked() {
    const b = await chromium.launch(opt); let c = await b.newContext(), p = await c.newPage();
    await p.addInitScript(() => { if (!sessionStorage.s) { sessionStorage.s = 1; localStorage.setItem('dlp_draft_v2', JSON.stringify({meta: {assessment: 'June lab report', teacher: 'A'}, s1task: 'My June task words', selectedTypes: ['proc'], rating: 'part'})); } });
    await p.goto(base + '/vista'); await ready(p); assert.equal(await p.locator('#fa').inputValue(), 'June lab report'); await p.locator('#cycleButton').click(); assert.match(await p.locator('#cycleList').innerText(), /June lab report/); await c.close();
    c = await b.newContext({acceptDownloads: true}); p = await c.newPage(); await p.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('no', 'QuotaExceededError'); }; });
    await p.goto(base + '/vista'); await ready(p); await p.locator('#startOwn').click(); await p.locator('#s1task').fill('Words that cannot be saved here.'); await p.waitForFunction(() => !document.getElementById('cycleNotice').hidden && document.getElementById('cycleNotice').dataset.kind === 'error');
    const [d] = await Promise.all([p.waitForEvent('download'), p.locator('#cycleNotice button').click()]); assert.match(fs.readFileSync(await d.path(), 'utf8'), /Words that cannot be saved here/); console.log('June draft found, blocked browser warns and hands over the notes'); await b.close();
  }
};
Promise.all(Object.entries(all).filter(([n]) => !process.argv[2] || n === process.argv[2]).map(([n, f]) => f().catch(e => { console.log('FAIL', n, String(e.stack).slice(0, 700)); process.exitCode = 1; }))).then(() => process.exit());
