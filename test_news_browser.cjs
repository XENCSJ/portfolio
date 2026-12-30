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
      if (new URL(baseURL).hostname === '127.0.0.1' && request.url() === baseURL + 'profile') {
        return route.fulfill({path: 'creator.html',contentType: 'text/html; charset=utf-8'});
      }
      if (request.url().startsWith(baseURL) || request.resourceType() === 'image') return route.continue();
      return route.abort();
    });
    await page.goto(baseURL);
    // The home and NEWS templates swap these adjacent same-day releases only with JS.
    const displayOrder = records => {
      const i = records.findIndex(row => row.id === 'video-IQS4srEpC1Y');
      if (name !== 'no-js' && i >= 0 && records[i + 1]?.id === 'video-smxjQYXl33A') {
        [records[i], records[i + 1]] = [records[i + 1], records[i]];
      }
      return records;
    };
    const homeIds = displayOrder(expected.slice(0, 6)).map(record => record.id);
    assert.deepEqual(await page.locator('#xen-news li').evaluateAll(rows => rows.map(row => row.dataset.newsId)), homeIds);
    // Exercise the paths a visitor can follow from the latest releases.
    if (['desktop', 'iphone', 'small-phone'].includes(name)) {
      const fits = async label => {
        const [width, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
        assert.ok(width <= viewport + 1, label + ' horizontal overflow: ' + width + '/' + viewport);
        console.log('PASS', name, label, viewport);
      };
      await fits('INDEX');
      await page.locator('.xen-header-toggle').click();
      const drawer = page.locator('#xen-drawer[open]');
      await drawer.waitFor({state:'visible'});
      await drawer.locator('.xen-drawer-close').click();
      await drawer.waitFor({state:'hidden'});
      const creator = page.locator('.orbit a[href="./profile"]');
      await creator.focus();
      await creator.press('Enter');
      await page.waitForURL(baseURL + 'profile');
      const qa = page.locator('#xen-qa details');
      assert.equal(await qa.count(), 1);
      assert.equal(await qa.locator('.xen-qa-question').count(), 8);
      await qa.locator('summary').click();
      await qa.locator('.xen-qa-answer').first().waitFor({state:'visible'});
      await fits('menu, orbit, CREATOR Q&A');
      await qa.locator('summary').click();
      await page.goto(baseURL + 'sound.html');
      const genre = page.locator('#music-genre-1-toggle');
      await genre.click();
      await page.locator('#j-pop-song-links').waitFor({state:'visible'});
      await fits('MUSIC genre');
      await genre.click();
      await page.locator('#j-pop-song-links').waitFor({state:'hidden'});
      await page.goto(baseURL + 'artworks.html');
      const artwork = page.locator('.gallery-item').first();
      const artworkTitle = await artwork.locator('img').getAttribute('alt');
      await artwork.click();
      const artworkDetail = page.locator('#artwork-work-dialog[open]');
      await artworkDetail.waitFor({state:'visible'});
      assert.equal(await artworkDetail.locator('#artwork-work-title').innerText(), artworkTitle);
      assert.equal(await artworkDetail.locator('.artwork-related-tile').count(), 6);
      await fits('ART GALLERY details');
      await artworkDetail.locator('.artwork-full-size').click();
      const viewer = page.locator('#image-viewer[open]');
      await viewer.waitFor({state:'visible'});
      await page.waitForFunction(() => document.querySelector('#image-viewer img')?.naturalWidth > 0);
      await fits('ART GALLERY zoom');
      await viewer.locator('.viewer-close').click();
      await viewer.waitFor({state:'hidden'});
      await artworkDetail.locator('.artwork-work-close').click();
      await artworkDetail.waitFor({state:'hidden'});
      for (const slug of ['design','animation','shirowashi','takoleo','apparel']) {
        await page.goto(baseURL + slug + '.html', {waitUntil:'domcontentloaded'});
        await page.locator('h1').waitFor({state:'visible'});
        await fits(slug);
      }
    }
    await page.goto(baseURL + 'news.html');
    for (let start = 0; start < Math.max(1, expected.length); start += 10) {
      const number = start / 10 + 1;
      if (start) await page.getByRole('link', { name: '次のページ' }).click();
      const list = page.locator('#news-list');
      const records = displayOrder(expected.slice(start, start + 10));
      const visibleIds = () => list.locator('#news-results > li').evaluateAll(rows => rows.map(row => row.dataset.newsId));
      const total = list.locator('.ed-count');
      assert.equal(await list.locator('#news-results').count(), 1);
      if (name !== 'no-js' && expected.length) {
        const trigger = page.locator('.ed-head .ed-filter');
        await total.waitFor({state:'visible'});
        assert.equal(await total.textContent(), '全' + expected.length + '件');
        assert.ok(await page.locator('.ed-head h1 .rv-icon').isVisible());
        if (number === 1) {
          await trigger.click();
          const chooser = page.locator('#ed-choose[open]');
          assert.equal(await chooser.locator('[data-topic]').count(), 8);
          const checkFilter = async (topic, topics) => {
            const ids = expected.filter(entry => entry.topics.some(tag => topics.includes(tag))).map(entry => entry.id);
            const pager = list.locator('.news-pages:visible');
            const checkPage = async n => {
              assert.equal(new URL(page.url()).searchParams.get('category'), topic);
              assert.equal(await total.textContent(), '全' + ids.length + '件');
              assert.deepEqual(await visibleIds(), ids.slice((n - 1) * 10, n * 10));
              assert.equal(await pager.count(), ids.length > 10 ? 1 : 0);
              if (ids.length > 10) assert.equal(await pager.locator('[aria-current]').textContent(), String(n));
            };
            await checkPage(1);
            if (ids.length > 10) {
              await pager.getByRole('link', {name:'次のページ'}).click();
              await checkPage(2);
              await pager.getByRole('link', {name:'前のページ'}).click();
              await checkPage(1);
            }
          };
          await chooser.locator('[data-topic="go"]').click();
          await checkFilter('go', ['go']);
          await trigger.click();
          await chooser.locator('[data-topic="works"]').click();
          const designTopics = ['design', 'shop', 'website'];
          const worksTopics = ['art', 'photo', 'animation', ...designTopics];
          await checkFilter('works', worksTopics);
          await page.locator('.news-narrow [data-topic="design"]').click();
          await checkFilter('design', designTopics);
          await trigger.click();
          await chooser.locator('[data-topic="all"]').click();
          assert.equal(await total.textContent(), '全' + expected.length + '件');
        }
      }
      assert.deepEqual(await visibleIds(), records.map(row => row.id));
      const pager = list.locator('.news-pages:visible');
      assert.equal(await pager.locator('[aria-current]').textContent(), String(number));
      assert.equal(await pager.getByRole('link', {name:'次のページ'}).count(), start + 10 < expected.length ? 1 : 0);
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
          const lead = element.closest('li').matches(':first-child');
          const layout = lead
            ? text.top >= frame.bottom && Math.abs(frame.width - element.closest('.news-card').getBoundingClientRect().width) < 1
            : text.left > frame.right;
          return Math.abs(frame.width / frame.height - 16 / 9) < .01 && layout && text.right <= innerWidth + 1;
        }));
        if (record.id === 'video-wnMa_3qzxLM' || record.id === 'video-6lNcVufTY_U') {
          assert.equal(await frame.locator('img').first().getAttribute('src'), record.preview);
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
