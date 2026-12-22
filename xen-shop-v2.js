(() => {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const all = sel => [...document.querySelectorAll(sel)];
  const grid = $('#cards'), detail = $('#item'), slides = $('#slides'), prefs = matchMedia('(prefers-reduced-motion: reduce)');
  const ids = new Map(products.map(item=>[item.id,item]));
  const storageKey = 'xen.shop.saved.v1';
  const firstPageSize=18;
  const createdAt=item=>Date.parse(item.created_at)||0;
  const types={"Tシャツ":[163232279,162561554,160058456,159175661,72518730,72373034,74215320,74215327,73386660,73206216,73206188,75809158,76469196,74572813,72518715,72436735,72436710,72372613,72372641,72374183,72374071,72372826,72374147,72372803],"パーカー":[167507109,167470220,156945692,156849283,94767782,72373812,72373837,73048575,72542037,72473298,72538855,72617328,72617322,72382610,72374251,72381817,72381851,157787639,157783299,167444111],"スウェット":[167438420,167289456,167236524,167334581,160077299,72404942,72374432,72374440,167270162],"ハット":[73386879,73386875],"ジュエリー":[156850693,156851036,156851056]};
  const kindById=new Map(Object.entries(types).flatMap(([kind,items])=>items.map(id=>[String(id),kind])));
  let expanded=false;
  const requestedSaved=new Set();
  function registerCatalog(rows){
    // Keep the curated photography and copy, but take dates from the catalog.
    for(const row of rows){
      const id=String(row.id);
      if(ids.has(id)){
        if(createdAt(row))ids.get(id).created_at=row.created_at;
        continue;
      }
      const name=row.name.trim();
      const kind=kindById.get(id)||'';
      const key='store-'+id;
      let src='';
      try{
        const url=new URL(row.image_url);
        if(url.protocol==='https:' && !url.username && !url.password &&
           (url.hostname==='baseec-img-mng.akamaized.net' || url.hostname.endsWith('.thebase.in') ||
            url.hostname.endsWith('.thebase.com') || url.hostname==='xen.official.ec'))src=url.href;
      }catch(_){}
      photos[key]=src;
      const category=kind==='ジュエリー'?'jewelry':
        /^(?:しろわし|たこれお|くろうさぎ|シロワシ|タコレオ|クロウサギ|CHRISTMAS IN SUGAR TOWN)/i.test(name)?'character':
        /^(?:XEN|◽︎×-|monogram)$/i.test(name)?'logo':
        id==='160058456'?'graphic':'collection';
      const item={id,name,category,kind,photos:[key],alt:name+(kind?' の'+kind:''),url:row.url,
        price:row.price,available:row.available,sales_status:row.sales_status,created_at:row.created_at,description:'',fromStore:true};
      products.push(item);
      ids.set(id,item);
      if(requestedSaved.has(id))saved.add(id);
    }
    requestedSaved.clear();
  }
  let saved = new Set(), favorites = false, category = 'all', view = 'compact', active = null, photoIndex = 0;
  const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
  const feed = window.XENShopFeed;
  const amount = feed.amount;
  const stock = item => feed.statusLabel(item);
  let pendingRedraw=false;
  const photoClass = name => name.includes('-look-') || name.startsWith('logo-') || name === 'back-hoodie' ? 'fill' : name.includes('-motif') ? 'art' : 'pack';
  const escape = txt => txt.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const image = (name,alt,cl='',lazy=true) => !photos[name]?
    '<span class="photo-label" role="img" aria-label="'+escape(alt)+'">'+escape(alt)+'</span>':'<img class="'+cl+' '+photoClass(name)+'" src="'+escape(photos[name])+'" alt="'+escape(alt)+'" draggable="false" decoding="async"'+(lazy?' loading="lazy"':'')+'>';
  // If a supplier image is unavailable the product and its verified link remain usable.
  document.addEventListener('error',e=>{
    const img=e.target;
    if(!(img instanceof HTMLImageElement)||!img.closest('.frame,.slide,.thumb'))return;
    const label=document.createElement('span');
    label.className='photo-label';
    label.textContent=img.alt;
    img.replaceWith(label);
  },true);
  const motion = () => prefs.matches ? 'instant' : 'smooth';
  function altFor(item,name) {
    if(name.includes('-motif'))return item.name+' のグラフィック';
    if(name.startsWith('sculpted-look-'))return 'K18チョーカーとバングルの着用イメージ';
    if(name==='signet-ring-back.webp')return 'シグネットリングの内側';
    if(name.includes('-back') || name.startsWith('back-'))return item.name+' の背面';
    if(name.includes('-front'))return item.name+' の正面';
    if(name.includes('-detail'))return item.name+' のディテール';
    return item.alt;
  }
  const priceOrder = (one,two,direction) => one.price == null && two.price == null ? 0 : one.price == null ? 1 : two.price == null ? -1 : (one.price - two.price) * direction;
  all('[data-img]').forEach(el=>{ el.src=photos[el.dataset.img] });
  try {
    const list=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(list))for(const id of list){
      if(ids.has(id))saved.add(id);
      else if(typeof id==='string' && /^\d+$/.test(id))requestedSaved.add(id);
    }
  } catch(e) {}
  function animate(node,keys,duration,delay=0) {
    if(!prefs.matches && node?.animate) node.animate(keys,{duration,delay,fill:'backwards',easing:'cubic-bezier(.19,.87,.24,1)'});
  }
  function syncHeart(button,id) {
    const mark = saved.has(id);
    button.setAttribute('aria-pressed',mark);
    button.setAttribute('aria-label',ids.get(id).name+(mark?' をお気に入りから外す':' をお気に入りに追加'));
  }
  function refresh() {
    $('#saved span').hidden = !saved.size;
    $('#saved span').textContent = saved.size;
    $('#saved').setAttribute('aria-pressed',favorites);
    $('#saved').setAttribute('aria-label',(favorites?'商品一覧に戻る':'お気に入りを見る')+'（'+saved.size+'件）');
    all('.favorite').forEach(btn=>syncHeart(btn,btn.dataset.id));
    if(active)syncHeart($('#detailHeart'),active.id);
  }
  function toggleHeart(btn,id) {
    saved.has(id) ? saved.delete(id) : saved.add(id);
    try{localStorage.setItem(storageKey,JSON.stringify([...saved,...requestedSaved]))}catch(e){}
    refresh();
    animate(btn.firstElementChild,[{transform:'scale(.67)'},{transform:'scale(1.23)',offset:.45},{transform:'scale(1)'}],400);
    if (favorites && !detail.open) {
      const focusIndex=all('.favorite').indexOf(btn);
      draw(false);
      (all('.favorite')[Math.min(focusIndex,saved.size-1)]||$('#empty button')).focus({preventScroll:true});
    }
  }
  function setIndicator(){
    const current=$('.filters button[aria-pressed=true]');
    if(!current || favorites)return;
    $('.indicator').style.width=current.offsetWidth+'px';
    $('.indicator').style.transform='translateX('+current.offsetLeft+'px)';
  }
  // Keep these approved product photographs as the cover, including on hover.
  const coverOnly=new Set(['94767782','73386875','156851036']);
  function card(item,index) {
    const second=coverOnly.has(String(item.id))?null:item.photos[1], cover=item.photos[0], name=escape(item.name);
    return '<article class="card '+item.category+'" id="base-product-'+item.id+'" data-product-id="'+item.id+'">' +
      '<button class="select" data-open="'+item.id+'" aria-label="'+name+'、'+item.kind+'、'+amount(item)+' の詳細を表示" aria-haspopup="dialog">' +
      '<span class="frame">'+image(cover,altFor(item,cover),'first',index>3)+(second?image(second,'','second'):'')+'</span>'+
      '<span class="text"><span class="name">'+name+'</span><span class="product-meta"><span class="price">'+amount(item)+'</span><span class="kind">'+item.kind+'</span></span>'+(stock(item)?'<span class="stock">'+stock(item)+'</span>':'')+'</span></button>'+
      '<button class="favorite tool" data-id="'+item.id+'">'+icon('heart')+'</button></article>';
  }
  function sortedItems() {
    const items=products.filter(item=>favorites?saved.has(item.id):category==='all'||item.category===category);
    const ord=$('#order').value;
    if(ord==='new')items.sort((a,b)=>createdAt(b)-createdAt(a));
    if(ord==='low'||ord==='high')items.sort((a,b)=>priceOrder(a,b,ord==='low'?1:-1));
    return items;
  }
  function draw(toStart=true) {
    const items=sortedItems();
    const limited=!favorites && !expanded && category==='all' && items.length>firstPageSize;
    const shown=limited?items.slice(0,firstPageSize):items;
    $('#expand-catalog').hidden=!limited;
    const headerBottom=$('#xen-site-header').getBoundingClientRect().bottom;
    const pastTabs=$('.filterline').getBoundingClientRect().top<=headerBottom+1;
    $('#heading').textContent = favorites ? 'SAVED' : 'SHOP';
    $('.page-title-ja').textContent = favorites ? 'お気に入り' : 'ショップ';
    $('#list-label').textContent = favorites ? '保存した商品' : '商品一覧';
    $('.filters').hidden=favorites;
    $('#backall').hidden=!favorites;
    $('#number').textContent = '('+shown.length+')';
    $('#empty').hidden = shown.length>0;
    grid.hidden=!shown.length;
    grid.classList.toggle('compact',view==='compact');
    all('[data-category]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.category===category));
    all('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.view===view));
    const focus=document.activeElement;
    const focusKey=grid.contains(focus)?[focus.dataset.open?'data-open':'data-id',focus.dataset.open||focus.dataset.id]:null;
    grid.innerHTML = shown.map(card).join('');
    if(focusKey&&focusKey[1])grid.querySelector('['+focusKey[0]+'="'+focusKey[1]+'"]')?.focus({preventScroll:true});
    setIndicator();
    refresh();
    if(toStart && pastTabs) window.scrollTo({top:Math.max(0,grid.getBoundingClientRect().top+window.scrollY-$('.filterline').offsetHeight-headerBottom),behavior:'instant'});
    if(toStart) all('.card').forEach((node,i)=>{
      animate(node,[{opacity:0,transform:'translateY(15px)'},{opacity:1,transform:'none'}],510,Math.min(i,10)*45);
      animate(node.querySelector('.first'),[{transform:'scale(1.065)'},{transform:'scale(1)'}],820,Math.min(i,10)*45);
    });
  }
  $('#load-more').onclick=()=>{
    expanded=true;
    draw(false);
    const next=grid.querySelectorAll('.select')[firstPageSize];
    next?.focus({preventScroll:true});
    next?.scrollIntoView({block:'start',behavior:motion()});
    all('.card').slice(firstPageSize,firstPageSize+8).forEach((node,i)=>
      animate(node,[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],390,i*30));
  };
  function showSaved(value){
    favorites=value;
    if(!value)category='all';
    window.scrollTo({top:0,behavior:'instant'});
    draw();
  }
  $('#saved').onclick=()=>showSaved(!favorites);
  $('#backall').onclick=$('#empty button').onclick=()=>showSaved(false);
  all('[data-category]').forEach(b=>b.onclick=()=>{if(category!==b.dataset.category){category=b.dataset.category;draw()}});
  all('[data-view]').forEach(b=>b.onclick=()=>{if(view!==b.dataset.view){view=b.dataset.view;draw()}});
  $('#order').onchange=e=>{
    $('.order span').textContent={low:'安い順',high:'高い順',pick:'おすすめ',new:'新しい順'}[e.target.value];
    draw();
  };
  grid.addEventListener('click',event=>{
    const btn=event.target.closest('button');
    if(!btn)return;
    if(btn.dataset.id)toggleHeart(btn,btn.dataset.id);
    else if(btn.dataset.open) openItem(ids.get(btn.dataset.open));
  });
  function showPhoto(i) {
    const total=active.photos.length;
    photoIndex=(i+total)%total;
    $('#fraction').textContent=String(photoIndex+1).padStart(2,'0')+' / '+String(total).padStart(2,'0');
    all('.thumb').forEach((el,n)=>el.setAttribute('aria-pressed',n===photoIndex));
    const strip=$('#thumbs'), thumb=strip.children[photoIndex];
    if(thumb) {
      const diff=thumb.getBoundingClientRect().left-strip.getBoundingClientRect().left+(thumb.offsetWidth-strip.clientWidth)/2;
      if (Math.abs(diff)>1) strip.scrollBy({left:diff,behavior:motion()});
    }
  }
  function gotoPhoto(i) {
    if(!active)return;
    showPhoto(i);
    slides.scrollTo({left:slides.clientWidth*photoIndex,behavior:motion()});
  }
  let inFlight=false;
  slides.addEventListener('scroll',()=>{
    if(inFlight)return;
    inFlight=true;
    requestAnimationFrame(()=>{
      inFlight=false;
      if(!active||!slides.clientWidth||!detail.open)return;
      const pos=Math.min(active.photos.length-1,Math.max(0,Math.round(slides.scrollLeft/slides.clientWidth)));
      if(pos!==photoIndex)showPhoto(pos);
    });
  });
  $('#prev').onclick=()=>gotoPhoto(photoIndex-1);
  $('#forward').onclick=()=>gotoPhoto(photoIndex+1);
  detail.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft' || event.key==='ArrowRight'){
      event.preventDefault();
      gotoPhoto(photoIndex+(event.key==='ArrowRight'?1:-1));
    }
  });
  $('#thumbs').onclick=e=>{
    const b=e.target.closest('button');
    if(b)gotoPhoto(Number(b.dataset.index));
  };
  $('#detailHeart').onclick=e=>{if(active)toggleHeart(e.currentTarget,active.id)};
  function addLink(href,copy) {
    const node=document.createElement('a');
    node.href=href;
    node.target='_blank';
    node.rel='noopener noreferrer';
    node.innerHTML=copy+icon('arrow');
    $('#more').append(node);
  }
  function updatePurchase(item){
    $('#cost').innerHTML=amount(item)+(item.price!=null?'<small>税込</small>':'');
    $('#availability').textContent=stock(item);
    $('#availability').hidden=!stock(item);
    $('#buy').href=item.url||item.designUrl;
    $('#buy span').textContent=feed.actionLabel(item);
  }
  function openItem(item,startPhoto=0) {
    if(!item)return;
    active=item;
    photoIndex=0;
    slides.innerHTML=item.photos.map((name,i)=>'<div class="slide">'+image(name,altFor(item,name),'',i!==startPhoto)+'</div>').join('');
    const only=item.photos.length===1;
    $('.thumbs').hidden=$('.pagination').hidden=only;
    $('#thumbs').innerHTML=only?'':item.photos.map((name,i)=>'<button class="thumb" aria-label="写真 '+(i+1)+' を表示" data-index="'+i+'">'+image(name,'')+'</button>').join('');
    $('#type').textContent=[item.category==='collection'?'XEN':item.category.toUpperCase(),item.kind].filter(Boolean).join('　/　');
    $('#productTitle').textContent=item.name;
    updatePurchase(item);
    $('#description').hidden=!item.description;
    $('#description').textContent=item.description;
    $('#more').replaceChildren();
    if(item.designUrl && item.url)addLink(item.designUrl,'デザインを見る');
    item.characterUrls?.forEach(href=>addLink(href,href.includes('shirowashi')?'シロワシを知る':'タコレオを知る'));
    
    refresh();
    detail.showModal();
    $('.detail').scrollTop=0;
    $('.info').scrollTop=0;
    slides.scrollLeft=0;
    $('#thumbs').scrollLeft=0;
    showPhoto(startPhoto);
    slides.scrollTo({left:slides.clientWidth*photoIndex,behavior:'instant'});
    animate($('.info'),[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}],400,120);
  }
  detail.addEventListener('close',()=>{
    if(detail.open)return;
    const needsRedraw=pendingRedraw || (favorites && active && !saved.has(active.id));
    pendingRedraw=false;
    active=null;
    if(needsRedraw){
      const prev=document.activeElement;
      draw(false);
      if(prev===document.body)($('#cards .select')||$('#empty button')).focus({preventScroll:true});
    }
  });
  all('dialog:not(.xen-drawer)').forEach(dialog=>{
    dialog.querySelector('.quit').onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{
      const bounds=dialog.getBoundingClientRect();
      if(e.target===dialog && (e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom))dialog.close();
    });
  });
  all('[data-viewer]').forEach(el=>el.onclick=()=>{
    $('#lightbox img').src=photos[el.dataset.viewer];
    $('#lightbox img').alt=el.querySelector('img').alt;
    $('#lightbox').showModal();
  });
  $('#lightbox img').onclick=()=>$('#lightbox').close();
  window.addEventListener('resize',()=>{
    setIndicator();
    if(detail.open)slides.scrollLeft=slides.clientWidth*photoIndex;
  });
  document.fonts?.ready.then(setIndicator);
  draw();
  document.body.dataset.ready='true';
  const legacy = {
    'graphic-kyakka-shoko':['159175661'],
    'graphic-nichinichi-kore-kojitsu':['160077299'],
    'graphic-zenin-zenka':['162561554'],
    'graphic-state-of-mind':['163232279'],
    'character-shirowashi':['157787639'],
    'character-takoleo':['157783299'],
    'character-kuro-usagi':['156849283'],
    'lapis-lazuli-ring':['lapis-lazuli-ring'],
    'discovery-work-e5442beef419':['94767782','back-hoodie'],
    'discovery-work-4eea912c464d':['94767782','logo-hoodie'],
    'discovery-work-9d58b61e88de':['73386875','logo-hat']
  };
  function followHash(){
    let hash;try{hash=decodeURIComponent(location.hash.slice(1));}catch(_){return}
    // Old DISCOVER links keep opening their original image without a separate SHOP section.
    if($('#lightbox').open)$('#lightbox').close();
    if(!hash)return;
    const archive = {
      'discovery-work-f475cac02654':['brand','壁面にあしらったXENの立体ロゴ'],
      'discovery-work-bff9d975c1af':['logo-t','XEN LOGO T-SHIRT']
    };
    if(Object.hasOwn(archive,hash)){
      if(detail.open)detail.close();
      const [key,alt] = archive[hash];
      $('#lightbox img').src=photos[key];
      $('#lightbox img').alt=alt;
      $('#lightbox').showModal();
      return;
    }
    const entry=legacy[hash] || (hash.startsWith('base-product-')?[hash.slice(13)]:ids.has(hash)?[hash]:null);
    if(entry&&ids.has(entry[0])){
      if(detail.open)detail.close();
      category='all';favorites=false;
      if(sortedItems().indexOf(ids.get(entry[0]))>=firstPageSize)expanded=true;
      draw(false);
      const card=document.getElementById('base-product-'+entry[0]);
      card?.scrollIntoView({block:'center',behavior:'instant'});
      card?.querySelector('.select')?.focus({preventScroll:true});
      if(!hash.startsWith('base-product-')){
        const item=ids.get(entry[0]);
        const photo=typeof entry[1]==='string'?Math.max(0,item.photos.indexOf(entry[1])):0;
        openItem(item,photo);
      }
      return;
    }
    const target=document.getElementById(hash==='base-products-title'?'heading':hash);
    target?.scrollIntoView({block:'start',behavior:'instant'});
  }
  addEventListener('hashchange',followHash);
  if(location.hash)requestAnimationFrame(followHash);
  const player=$('#film-player');
  all('[data-film]').forEach(btn=>btn.onclick=()=>{
    const id=btn.dataset.film;
    const frame=document.createElement('iframe');
    frame.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0';
    frame.title=btn.getAttribute('aria-label');frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    player.querySelector('.film-player-frame').replaceChildren(frame);
    player.querySelector('.film-direct').href='https://youtu.be/'+id;
    player.showModal();
  });
  player.addEventListener('close',()=>player.querySelector('.film-player-frame').replaceChildren());
  feed.refresh(products).then(result=>{
    if(result.ok && result.catalog?.length)registerCatalog(result.catalog);
    document.body.dataset.feedUpdatedAt=result.updatedAt||'';
    document.body.dataset.feed=result.ok?'ready':'fallback';
    if(!result.changed && !result.catalog?.length)return;
    if(detail.open&&active){updatePurchase(active);pendingRedraw=true;}
    else draw(false);
    const target=location.hash.slice(1).replace(/^base-product-/,'');
    if(ids.get(target)?.fromStore)followHash();
  });
})();
