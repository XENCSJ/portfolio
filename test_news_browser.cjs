const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium, webkit } = require('playwright');
const base = process.env.NEWS_TEST_URL || 'http://127.0.0.1:8765/';
const expected = require('./news-archive.json').filter(record => record.listed).slice(0, 50);
const configs = [
  ['desktop', chromium, 1440, 1000], ['iphone', webkit, 390, 844],
  ['small-phone', chromium, 320, 750], ['reduced', webkit, 390, 844],
  ['no-js', chromium, 390, 844]
];

async function verify(name, engine, width, height, baseURL = base) {
  console.log('NEWS profile', name, baseURL);
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height },
      reducedMotion: name === 'reduced' ? 'reduce' : 'no-preference',
      javaScriptEnabled: name !== 'no-js' });
    await page.route('**/*', route => {
      const request = route.request();
      if (request.url().startsWith(baseURL) || request.resourceType() === 'image') return route.continue();
      return route.abort();
    });
    await page.goto(baseURL);
    const pinned = require('./news-pinned.json').id;
    const homeIds = expected.filter(record => record.id !== pinned).slice(0, 4).map(record => record.id);
    assert.deepEqual(await page.locator('#xen-news li').evaluateAll(rows => rows.map(row => row.dataset.newsId)), [...homeIds, pinned]);
    await page.goto(baseURL + 'news.html');
    for (let start = 0; start < Math.max(1, expected.length); start += 10) {
      const number = start / 10 + 1;
      if (start) await page.getByRole('link', { name: '次のページ' }).click();
      const list = page.locator('#news-list');
      const records = expected.slice(start, start + 10);
      assert.deepEqual(await list.locator('li').evaluateAll(rows => rows.map(row => row.dataset.newsId)), records.map(row => row.id));
      assert.equal(await page.locator('.news-pages [aria-current]').textContent(), String(number));
      // Slides replace their image nodes. Scroll the stable frame and inspect its current image.
      for (const record of records) {
        const frame = list.locator(`[data-news-id="${record.id}"] .news-thumb`);
        await frame.scrollIntoViewIfNeeded();
        const added = ['video-wnMa_3qzxLM', 'video-6lNcVufTY_U'].includes(record.id);
        if (baseURL === base || added) await page.waitForFunction(id => {
          const img = document.querySelector(`[data-news-id="${id}"] .news-thumb img:not(.news-slide-next)`);
          return img && img.complete && img.naturalWidth > 0;
        }, record.id).catch(async error => {
          console.error('Image failed', name, baseURL, record.id, await frame.locator('img').evaluateAll(images=>images.map(img=>({src:img.src,complete:img.complete,width:img.naturalWidth}))));
          throw error;
        });
        assert.ok(await frame.evaluate(element => {
          const frame = element.getBoundingClientRect();
          const text = element.closest('.news-card').querySelector('.news-copy').getBoundingClientRect();
          return Math.abs(frame.width / frame.height - 16 / 9) < .01 &&
            text.left > frame.right && text.right <= innerWidth;
        }));
        if (record.id === 'video-wnMa_3qzxLM' || record.id === 'video-6lNcVufTY_U') {
          assert.equal(await frame.locator('img').first().getAttribute('src'), record.thumbnail);
        }
      }
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (number === 1) {
        await page.getByRole('heading', {name: /NEWS/}).scrollIntoViewIfNeeded();
        await page.screenshot({path: 'news-qa/' + (baseURL === base ? '' : 'published-') + name + '.png'});
      }
    }
    if (expected.length > 10) {
      await page.getByRole('link', { name: '前のページ' }).click();
      assert.ok(page.url().endsWith('#news-list'));
    }
  } finally { await browser.close(); }
}
(async () => {
  fs.mkdirSync('news-qa', {recursive:true});
  const failures=[];
  for (const config of configs) {
    try { await verify(...config); console.log('PASS checkout',config[0]); }
    catch(error) { console.error(error); failures.push(config[0]); }
  }
  if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' && process.env.GITHUB_REF === 'refs/heads/main') {
    for (const config of configs) {
      try { await verify(...config, 'https://xencsj.github.io/portfolio/'); console.log('PASS published',config[0]); }
      catch(error) { console.error(error); failures.push('published-'+config[0]); }
    }
  }
  assert.deepEqual(failures,[], 'NEWS profile failures');
  await require('./verify-category-titles.cjs')();
})().catch(error => { console.error(error); process.exitCode = 1; });
