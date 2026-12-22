// Verify the actual GitHub Pages SHOP and exact BASE feed identity after publication.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const expected = JSON.parse(fs.readFileSync('base-products.json','utf8'));
const feedIds = [163232279,162561554,159175661,157787639,157783299,156849283,167270162,167236524,167289456,156850693,156851036,156851056];
const staticIds = [94767782,73386875,160077299,'lapis-lazuli-ring'];
// Independently derive the expected first 18 rows and the complete product set.
const localData=fs.readFileSync('xen-shop-v2-data.js','utf8');
const localProducts=JSON.parse(localData.slice(localData.indexOf('['),localData.indexOf('];')+1));
function newest(catalog=[]){
  const dates=new Map(localProducts.map(row=>[String(row.id),Date.parse(row.created_at)||0]));
  for(const row of catalog){
    const id=String(row.id);
    dates.set(id,Date.parse(row.created_at)||dates.get(id)||0);
  }
  return [...dates.keys()].sort((a,b)=>dates.get(b)-dates.get(a));
}
const firstPageSize=18;
const expectedIds=localProducts.map(record=>String(record.id)).sort();
for(const id of [...feedIds,...staticIds]) assert.ok(expectedIds.includes(String(id)), 'Retain product '+id);
const catalog=Array.isArray(expected.catalog)?expected.catalog:[];
const currentPrices=new Map([...expected.items,...catalog].map(item=>[String(item.id),item]));
const expandedIds=[...new Set([...expectedIds,...catalog.map(row=>String(row.id))])].sort();
const names={
  ...Object.fromEntries(localProducts.map(row=>[row.id,row.name])),
  159175661:'脚下照顧',167270162:'DONUT PARTY',156850693:'XEN K18 SIGNET RING',94767782:'XEN LOGO HOODIE',
  157783299:'たこれお',156851036:'K18 Sculpted Choker',160077299:'日日是好日',157787639:'しろわし',
  73386875:'XEN BUCKET HAT',167236524:'LUNCH BOX',156851056:'K18 Sculpted Bangle',163232279:'STATE OF MIND',
  156849283:'くろうさぎ',162561554:'善因善果',167289456:'CHRISTMAS TREATS','lapis-lazuli-ring':'XEN K18 LAPIS LAZULI SIGNET RING'
};
const designTargets={156850693:'k18-signet-ring',156851036:'product',156851056:'product',156849283:'kuro-usagi'};
const origin=process.env.BASE_PUBLIC_URL || 'https://xencsj.github.io/portfolio/';
const shop='https://xen.official.ec/';
const priceText=item=>item.price===null?'価格はストアで確認':'¥'+item.price.toLocaleString('ja-JP');
const card=(page,id)=>page.locator(`#cards [id="base-product-${id}"]`);
(async()=>{
  fs.mkdirSync('base-products-qa',{recursive:true});
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{})});
  try{
    const results=[];
    for(const width of [375,390,768,1440]){
      const context=await browser.newContext({viewport:{width,height:1000},reducedMotion:'reduce'});
      const page=await context.newPage();
      page.setDefaultTimeout(30000);
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(origin+'apparel.html?verify='+Date.now(),{waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>document.body.dataset.feed==='ready');
      assert.equal(await page.locator('body').getAttribute('data-feed-updated-at'),expected.updated_at,'Use the exact published BASE timestamp');
      assert.equal(await page.locator('#feed-notice:visible').count(),0,'No BASE update banner in the storefront');
      const order=newest(catalog);
      const ids=()=>page.locator('#cards .card .select').evaluateAll(els=>els.map(e=>e.dataset.open));
      await page.locator('#cards .card').nth(firstPageSize-1).waitFor();
      assert.deepEqual(await ids(),order.slice(0,firstPageSize));
      if(order.length>firstPageSize)await page.locator('#load-more').click();
      await page.locator('#cards .card').nth(order.length-1).waitFor();
      assert.deepEqual(await ids(),order,'Newest first after expansion');
      assert.deepEqual((await ids()).sort(),expandedIds);
      const localCards=page.locator(expectedIds.map(id=>'#cards #base-product-'+id).join(','));
      for(const image of await localCards.locator('.first').all()){
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(img=>img.decode());
      }
      const images=await localCards.locator('.first').evaluateAll(nodes=>nodes.map(img=>({loaded:img.complete&&img.naturalWidth>0,meaningful:!!img.alt,square:Math.abs(img.clientWidth-img.clientHeight)<2})));
      assert.equal(images.length,expectedIds.length);
      assert.ok(images.every(img=>img.loaded&&img.meaningful&&img.square),'All curated product cover images load and remain square');
      for(const id of expectedIds){
        const item=currentPrices.get(id);
        const product=card(page,id);
        assert.equal(await product.locator('.name').textContent(),names[id]);
        if(item)assert.equal(await product.locator('.price').textContent(),priceText(item),`Published price for ${id}`);
        await product.locator('.select').click();
        await page.locator('#item[open]').waitFor();
        assert.equal(await page.locator('#productTitle').textContent(),names[id]);
        const buy=page.locator('#buy');
        if(item){
          assert.ok((await page.locator('#cost').innerText()).includes(priceText(item)));
          assert.equal(await buy.evaluate(el=>el.href),item.url);
          assert.match(await buy.innerText(),item.available?/オンラインストアで購入/:/オンラインストアで確認/);
          assert.equal(await buy.getAttribute('target'),'_blank');
          if(!item.available){
            const label=item.sales_status==='item_waiting_for_sale'?'販売準備中':item.sales_status==='item_end_of_sale'?'販売終了':'SOLD OUT';
            assert.ok((await page.locator('#item').innerText()).includes(label));
          }
        }else if(id==='lapis-lazuli-ring'){
          assert.match(await page.locator('#cost').innerText(),/販売準備中/);
          assert.match(await buy.innerText(),/デザインを見る/);
          assert.equal(new URL(await buy.evaluate(el=>el.href)).hash,'#lapis-lazuli-ring');
          assert.match(new URL(await buy.evaluate(el=>el.href)).pathname,/\/design\.html$/);
        }else{
          assert.equal(await buy.evaluate(el=>el.href),shop+'items/'+id);
          assert.match(await buy.innerText(),/オンラインストアで確認/);
        }
        if(designTargets[id]){
          const link=page.locator('#more a').filter({hasText:'デザインを見る'});
          assert.equal(await link.count(),1);
          assert.equal(await link.evaluate(a=>a.href),origin+'design.html#'+designTargets[id]);
          const destination=await page.context().newPage();
          await destination.goto(await link.evaluate(a=>a.href),{waitUntil:'domcontentloaded'});
          assert.equal(await destination.locator('#'+designTargets[id]).count(),1);
          await destination.close();
        }
        await page.locator('#item .quit').click();
        await page.locator('#item:not([open])').waitFor({state:'attached'});
      }
      const gallery=await page.locator('#cards .card').evaluateAll(nodes=>nodes.map(card=>{
        const visual=card.querySelector('.frame').getBoundingClientRect(), meta=card.querySelector('.name').getBoundingClientRect(), touch=card.querySelector('.select').getBoundingClientRect();
        return {square:Math.abs(visual.width-visual.height)<2,below:meta.top>=visual.bottom-1,touch:touch.width>=44&&touch.height>=44,overflow:card.scrollWidth>card.clientWidth+1};
      }));
      assert.ok(gallery.every(row=>row.square&&row.below&&row.touch&&!row.overflow),'Responsive product cards');
      const columns=await page.locator('#cards').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.equal(columns,3);
      assert.equal(await page.locator('.all-store a').evaluate(a=>a.href),shop);
      const filmIds=['OvsxT_ngrWg','PQs_Ii2_hI8','yBNfm0PbP4Y'];
      const embeds=await page.locator('template[data-xen-youtube]').evaluateAll(nodes=>nodes.map(n=>new URL(n.content.querySelector('iframe').src).pathname.split('/').pop()));
      const external=await page.locator('#films a[href]').evaluateAll(links=>links.map(a=>{
        const url=new URL(a.href);return url.hostname==='youtu.be'?url.pathname.slice(1):url.hostname.endsWith('youtube.com')?url.searchParams.get('v'):null;
      }).filter(Boolean));
      assert.deepEqual([...new Set([...embeds,...external])].sort(),filmIds.sort());
      assert.equal(await page.locator('iframe[src*="youtube"]').count(),0);
      assert.equal(await page.locator('#media img').count(),2);
      assert.equal(await page.locator('#xen-site-header').count(),1);
      assert.equal(await page.locator('footer').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(errors,[]);
      await page.locator('#items').screenshot({path:`base-products-qa/published-${width}.png`});
      if(expandedIds.length>expectedIds.length){
        const extras=catalog.filter(row=>!expectedIds.includes(String(row.id)));
        const sample=extras.find(row=>row.id===160058456)||extras[0];
        await card(page,sample.id).locator('.select').click();
        await page.locator('#item[open]').waitFor();
        assert.equal(await page.locator('#buy').evaluate(el=>el.href),sample.url);
        assert.ok((await page.locator('#cost').innerText()).includes(priceText(sample)));
        await page.locator('#item .quit').click();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
        assert.deepEqual(errors,[]);
      }
      results.push({width,cards:firstPageSize,expandedCards:expandedIds.length,columns,imagesLoaded:images.length,namesAndPricesMatch:true,linksMatch:true,designDetails:4,films:3,horizontalOverflow:false,pageErrors:errors});
      await context.close();
    }
    // Confirm every destination and the official shop link respond successfully.
    const request=await browser.newContext();
    for(const url of [shop,...new Set([...expected.items.map(i=>i.url),...staticIds.filter(Number.isInteger).map(id=>shop+'items/'+id)])]){
      const response=await request.request.get(url);
      assert.ok(response.ok(),'Store destination did not respond successfully: '+url);
    }
    await request.close();
    fs.writeFileSync('base-products-qa/published-results.json',JSON.stringify(results,null,2));
    console.log(JSON.stringify(results));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exit(1)});
