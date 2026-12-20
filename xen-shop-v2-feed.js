/* SHOP uses the public, scheduled BASE feed. No account credentials or API
 * requests are made by the browser. The curated design, order and product
 * links are independent of the feed: only exact, matching product IDs may
 * update price and sales availability. */
(function(root){
  'use strict';

  const shop = 'https://xen.official.ec/';
  const statuses = new Set(['item_now_on_sale','item_waiting_for_sale','item_end_of_sale']);
  const isPrice = value => Number.isSafeInteger(value) && value >= 0;
  const validID = value => Number.isSafeInteger(value) && value > 0;
  const priceFormat = new Intl.NumberFormat('ja-JP');

  function validate(data){
    if (!data || data.schema_version !== 1 || data.selection !== 'fixed' ||
        data.source !== 'BASE API v2' || data.shop_url !== shop ||
        typeof data.updated_at !== 'string' || !Number.isFinite(Date.parse(data.updated_at)) ||
        !Array.isArray(data.items) || !data.items.length || data.items.length > 1000 ||
        !Number.isSafeInteger(data.public_count) || data.public_count < data.items.length)
      throw new Error('Invalid BASE catalog');

    const rows = new Map();
    data.items.forEach(item=>{
      if (!item || !validID(item.id) || rows.has(String(item.id)) ||
          typeof item.name !== 'string' || !item.name.trim() ||
          (item.price !== null && !isPrice(item.price)) ||
          item.url !== shop+'items/'+item.id ||
          typeof item.available !== 'boolean' || !statuses.has(item.sales_status) ||
          (item.available && item.sales_status !== 'item_now_on_sale'))
        throw new Error('Invalid BASE product');
      rows.set(String(item.id),item);
    });
    if (data.catalog === undefined) return rows;
    // Verify the entire optional catalog before display, including its pinned subset.
    if (!Array.isArray(data.catalog) || data.catalog.length!==data.public_count || data.catalog.length>1000)
      throw new Error('Incomplete public product list');
    const catalog = validate({...data,items:data.catalog,catalog:undefined});
    for(const [id,row] of rows){
      const full=catalog.get(id);
      if(!full || full.price!==row.price || full.available!==row.available || full.name!==row.name ||
         full.sales_status!==row.sales_status) throw new Error('Mismatched public product');
    }
    return catalog;
  }

  function merge(products,data){
    // Validate the entire response before changing any published card.
    const rows = validate(data);
    let changed = false, matched = 0, unmatched = 0;
    for (const product of products) {
      if (!product.url) continue; // The lapis ring is a design preview only.
      const id = String(product.id);
      const remote = rows.get(id);
      // In particular, 160058456 must never overwrite sweatshirt 160077299.
      // The two logo items and the sweatshirt can remain static.
      if (!remote || product.url !== remote.url) {
        unmatched++;
        if (product.available !== null || product.sales_status !== null) changed = true;
        product.available = null;
        product.sales_status = null;
        continue;
      }
      matched++;
      const next = {
        price: remote.price,
        available: remote.available,
        sales_status: remote.sales_status
      };
      for (const [key,value] of Object.entries(next)) {
        if (product[key] !== value) {
          product[key] = value;
          changed = true;
        }
      }
    }
    return {
      ok: true,
      changed,
      matched,
      unmatched,
      catalog: data.catalog ? [...rows.values()] : [],
      updatedAt: data.updated_at
    };
  }

  async function refresh(products, {url='./base-products.json', timeout=7000}={}){
    let handle;
    try {
      const controller = new AbortController();
      handle = setTimeout(()=>controller.abort(),timeout);
      const response = await fetch(url, {
        cache:'no-cache', credentials:'same-origin',
        headers:{Accept:'application/json'}, signal:controller.signal
      });
      if (!response.ok) throw new Error('BASE catalog unavailable');
      return merge(products,await response.json());
    } catch (_) {
      // Preserve the last displayed prices if the feed is temporarily unavailable.
      // Sales availability is unknown until a successful refresh.
      let changed = false;
      for (const product of products) {
        if (!product.url) continue;
        if (product.available !== null || product.sales_status !== null) changed = true;
        product.available = null;
        product.sales_status = null;
      }
      return {ok:false,changed,matched:0,updatedAt:null};
    } finally {clearTimeout(handle)}
  }

  function amount(item){
    if (isPrice(item.price)) return '¥'+priceFormat.format(item.price);
    return !item.url ? (item.status || '販売準備中') : '価格はストアで確認';
  }

  function statusLabel(item){
    if (!item.url) return ''; // Already shown in the price slot.
    if (item.sales_status === 'item_waiting_for_sale') return '販売準備中';
    if (item.sales_status === 'item_end_of_sale') return '販売終了';
    if (item.available === false) return 'SOLD OUT';
    // The feed is a cached snapshot. Avoid an "in stock" promise on any item.
    return '';
  }

  function actionLabel(item){
    if (!item.url) return 'デザインを見る';
    return item.available === true && item.sales_status === 'item_now_on_sale'
      ? 'オンラインストアで購入'
      : 'オンラインストアで確認';
  }


  root.XENShopFeed = Object.freeze({merge,refresh,amount,statusLabel,actionLabel});
})(window);
