/* Inline SVG icons: Lucide (https://lucide.dev).
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.



The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE. */
/* Shared 70% drawer: native modal focus, keyboard controls and iOS scroll lock. */
(() => {
  const header = document.getElementById('xen-site-header');
  if (!header) return;
  // One shared header: wordmark, cart and menu. The INDEX hero stays untouched.
  header.querySelector('.xen-header-center')?.remove();
  const button = header.querySelector('.xen-header-toggle');
  const menu = header.querySelector('#xen-menu');
  if (!button || !menu) return;
  // Match the main drawer on guides that still use the former DISCOVER label.
  const discoverLabel = menu.querySelector('a[href="./discover"] .xen-menu-ja');
  if (discoverLabel) discoverLabel.textContent = '全作品一覧';
  // Older static headers can still contain NEWS under ABOUT, or omit it entirely.
  const newsLink = menu.querySelector('a[href="./news"], a[href="./news.html"]');
  if (!newsLink?.classList.contains('xen-menu-category-link')) {
    const section = document.createElement('section');
    section.className = 'xen-menu-category';
    section.innerHTML = '<h2 class="xen-menu-heading"><a class="xen-menu-link xen-menu-category-link" href="./news"><span class="xen-menu-en" lang="en">NEWS</span><span class="xen-menu-ja" lang="ja">お知らせ・最新情報</span></a></h2>';
    newsLink?.closest('li')?.remove();
    menu.querySelector('.xen-menu-home').after(section);
  }
  if (document.body.classList.contains('news-page')) {
    menu.querySelector('a[href="./news"], a[href="./news.html"]')?.setAttribute('aria-current', 'page');
  }
  // Reuse the INDEX line-art vocabulary; decorate only labels already in this menu.
  // UI policy: no decorative emoji in navigation. Use existing gold SVG icons only;
  // CONTACT keeps its left icon and plain label, with no trailing symbol or replacement.
  const menuIcons = {
    "NEWS": '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h5v5H6zM14 8h4m-4 4h4M6 16h12"/>',
    "ABOUT XEN": "<circle cx=\"12\" cy=\"12\" r=\"10\" /><path d=\"M12 16v-4\" /><path d=\"M12 8h.01\" />",
    "STUDIO": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\" /><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\" /><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\" />",
    "CREATOR": "<circle cx=\"12\" cy=\"8\" r=\"5\" /><path d=\"M20 21a8 8 0 0 0-16 0\" />",
    "WORKS": "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" /><rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />",
    "STORYBOOKS": "<path d=\"M12 5v16\" /><path d=\"M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z\" />",
    "ANIMATION": "<path d=\"m12.296 3.464 3.02 3.956\" /><path d=\"M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z\" /><path d=\"M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" /><path d=\"m6.18 5.276 3.1 3.899\" />",
    "SOUND": "<path d=\"M2 10v3\" /><path d=\"M6 6v11\" /><path d=\"M10 3v18\" /><path d=\"M14 8v7\" /><path d=\"M18 5v13\" /><path d=\"M22 10v3\" />",
    "CINEMATIC": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" /><path d=\"M7 3v18\" /><path d=\"M3 7.5h4\" /><path d=\"M3 12h18\" /><path d=\"M3 16.5h4\" /><path d=\"M17 3v18\" /><path d=\"M17 7.5h4\" /><path d=\"M17 16.5h4\" />",
    "SNAP": "<path d=\"M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z\" /><circle cx=\"12\" cy=\"13\" r=\"3\" />",
    "DESIGN": "<path d=\"m18 13-.654-4.736a4 4 0 00-2.756-3.266l-9.163-2.9a2 2 0 00-2.017.493l-.82.819a2 2 0 00-.492 2.017l2.9 9.163a4 4 0 003.266 2.756L13 18\" /><path d=\"M18.648 12.352a1.205 1.205 0 011.704 0l1.296 1.296a1.205 1.205 0 010 1.704l-6.296 6.296a1.205 1.205 0 01-1.704 0l-1.296-1.296a1.205 1.205 0 010-1.704z\" /><path d=\"m3 3 6.586 6.586\" /><circle cx=\"11\" cy=\"11\" r=\"2\" />",
    "APPAREL": '<path d="M2 3h3l2.5 12h12L22 6H5.625"/>    <path d="M7.5 15 7 18h13"/>    <circle cx="9" cy="21" r="1"/>    <circle cx="19" cy="21" r="1"/>',
    "ARCHITECTURE": "<path d=\"M12 10h.01\" /><path d=\"M12 14h.01\" /><path d=\"M12 6h.01\" /><path d=\"M16 10h.01\" /><path d=\"M16 14h.01\" /><path d=\"M16 6h.01\" /><path d=\"M8 10h.01\" /><path d=\"M8 14h.01\" /><path d=\"M8 6h.01\" /><path d=\"M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3\" /><rect x=\"4\" y=\"2\" width=\"16\" height=\"20\" rx=\"2\" />",
    "SPACE": "<path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\" /><path d=\"m3.3 7 8.7 5 8.7-5\" /><path d=\"M12 22V12\" />",
    "ARTWORKS": "<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\" /><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />",
    "CONTACT": "<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\" />",
    "INDEX": "<path d=\"M3 10 12 3l9 7v10H3Z\"/><path d=\"M9 20v-7h6v7\"/>",
    "SNS MANAGEMENT": "<path d=\"M3 3v18h18\"/><path d=\"m6 15 5-5 4 3 6-7\"/>",
    "PRICE LIST": "<path d=\"M3 3h8l10 10-8 8L3 11Z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"1\"/>",
  };
  menu.querySelectorAll('.xen-menu-en').forEach(label => {
    const name = label.textContent.replace(/\s*↗\s*$/, '').trim();
    const artwork = menuIcons[({ MUSIC: 'SOUND', PHOTOGRAPHY: 'SNAP', PRICING: 'PRICE LIST', SHOP: 'APPAREL', 'ART GALLERY': 'ARTWORKS' })[name] || name];
    const row = label.parentElement;
    if (!artwork || row.querySelector('.xen-menu-icon')) return;
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('class', 'xen-menu-icon');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('width', '20');
    icon.setAttribute('height', '20');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    icon.innerHTML = artwork;
    row.classList.add('xen-menu-icon-row');
    row.prepend(icon);
  });
  const links = Array.from(menu.querySelectorAll('a'));
  const drawer = document.createElement('dialog');
  drawer.id = 'xen-drawer';
  drawer.className = 'xen-drawer';
  drawer.setAttribute('aria-label', 'サイトメニュー');
  const bar = document.createElement('div');
  bar.className = 'xen-drawer-bar';
  const closeButton = document.createElement('button');
  closeButton.className = 'xen-drawer-close';
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'メニューを閉じる');
  closeButton.setAttribute('autofocus', '');
  closeButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  bar.append(closeButton);
  drawer.append(bar, menu);
  header.append(drawer);
  button.setAttribute('aria-controls', drawer.id);
  button.setAttribute('aria-haspopup', 'dialog');
  menu.hidden = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let saved;
  let animation;
  let closing = false;
  let outsidePointer = false;
  const animate = (frames) => {
    animation?.cancel();
    if (motion.matches || !drawer.animate) return null;
    animation = drawer.animate(frames, { duration: 250, easing: 'cubic-bezier(.22,.68,0,1)' });
    return animation;
  };
  const restore = () => {
    animation?.cancel();
    animation = undefined;
    closing = false;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', 'メニューを開く');
    if (saved) {
      if (saved.body === null) document.body.removeAttribute('style');
      else document.body.setAttribute('style', saved.body);
      document.documentElement.style.overflow = saved.overflow;
      window.scrollTo({ left: saved.x, top: saved.y, behavior: 'instant' });
      saved = undefined;
    }
  };
  const finishClose = (restoreFocus = true) => {
    if (!drawer.open) return;
    drawer.close();
    restore();
    if (restoreFocus) button.focus({ preventScroll: true });
  };
  const close = (immediate = false, restoreFocus = true) => {
    if (!drawer.open || (closing && !immediate)) return;
    closing = true;
    const effect = immediate ? null : animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }]);
    if (effect) effect.onfinish = () => finishClose(restoreFocus);
    else finishClose(restoreFocus);
  };
  const open = () => {
    if (drawer.open) return;
    saved = { x: scrollX, y: scrollY, body: document.body.getAttribute('style'), overflow: document.documentElement.style.overflow };
    const scrollbar = innerWidth - document.documentElement.clientWidth;
    const paddingRight = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
    Object.assign(document.body.style, { position: 'fixed', top: `-${saved.y}px`, left: '0', right: '0', width: '100%', overflow: 'hidden' });
    if (scrollbar > 0 && !getComputedStyle(document.documentElement).scrollbarGutter.includes('stable')) document.body.style.paddingRight = `${paddingRight + scrollbar}px`;
    document.documentElement.style.overflow = 'hidden';
    drawer.showModal();
    menu.scrollTop = 0;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', 'メニューを閉じる');
    closeButton.focus({ preventScroll: true });
    animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }]);
  };
  button.addEventListener('click', open);
  button.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); open(); links[0]?.focus(); }
  });
  closeButton.addEventListener('click', () => close());
  drawer.addEventListener('cancel', event => { event.preventDefault(); close(); });
  drawer.addEventListener('close', () => { if (!drawer.open) restore(); });
  // A press must begin and end outside the panel; dragging out does not close it.
  const isOutside = event => {
    const rect = drawer.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  };
  drawer.addEventListener('pointerdown', event => { outsidePointer = event.target === drawer && isOutside(event); });
  drawer.addEventListener('click', event => {
    if (outsidePointer && event.target === drawer && isOutside(event)) close();
    outsidePointer = false;
  });
  menu.addEventListener('click', event => {
    // Restore scroll synchronously before the browser follows same-page anchors.
    if (event.target.closest('a')) close(true);
  });
  drawer.addEventListener('keydown', event => {
    // Keep Tab inside the drawer, including the close control.
    if (event.key === 'Tab') {
      const controls = [closeButton, ...links];
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === drawer)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
    const index = links.indexOf(document.activeElement);
    if (index < 0) return;
    const next = { ArrowDown: (index + 1) % links.length, ArrowUp: (index - 1 + links.length) % links.length, Home: 0, End: links.length - 1 }[event.key];
    if (next !== undefined) { event.preventDefault(); links[next].focus(); }
  });
  motion.addEventListener('change', () => {
    if (!motion.matches) return;
    animation?.cancel();
    if (closing) finishClose();
  });
  window.addEventListener('pagehide', () => close(true, false));
})();

/* Reading progress and restrained, frame-local depth. One paint per scroll;
   images outside the viewport incur no per-frame layout work. */
;(() => {
  'use strict';
  const header = document.querySelector('#xen-site-header');
  if (!header || header.querySelector('.xen-reading-line')) return;
  const bar = document.createElement('span');
  bar.setAttribute('aria-hidden','true');
  bar.className = 'xen-reading-line';
  header.append(bar);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const media = document.querySelectorAll([
    '.creator-page .profile-portrait .gallery-item > img',
    '.architecture-page :is(.arch-perspectives,.snap-gallery) .gallery-item > img',
    '.architecture-page .arch-project-gallery .arch-figure > .gallery-item > img:not([alt*="ボード"]):not([alt*="シート"]):not([alt*="図面"])',
    '.cinematic-page .cinematic-work .xen-cinema-cover > img',
    '.sound-page .sound-cover-frame > .sound-song-cover',
    '.snap-page .xen-tile-gallery > .gallery-item > img'
  ].join(','));
  const visible = new Set();
  let frame = 0;
  function paint() {
    frame = 0;
    if (document.hidden || document.body.style.position === 'fixed' || document.body.classList.contains('xd-modal-open')) return;
    const root = document.scrollingElement || document.documentElement;
    const height = document.documentElement.clientHeight;
    const span = root.scrollHeight - height;
    const progress = span>0 ? Math.min(1, Math.max(0, root.scrollTop/span)) : 0;
    const changes = [];
    for (const img of visible) {
      if (!img.isConnected) {visible.delete(img);continue}
      const r=img.parentElement.getBoundingClientRect();
      if (!r.height || !r.width) continue;
      const t=Math.max(0,Math.min(1,(height-r.top)/(height+r.height)));
      const jacket=img.classList.contains('sound-song-cover');
      const range=Math.min(16,r.height*.045);
      const offset=jacket?0:(t-.5)*range;
      const zoom=jacket?1+t*.024:1+range/r.height+.002;
      changes.push([img,offset.toFixed(2)+'px',zoom.toFixed(4)]);
    }
    bar.style.transform='scaleX('+progress.toFixed(5)+')';
    for (const [img,y,zoom] of changes) {
      img.style.setProperty('--xen-shift',y);
      img.style.setProperty('--xen-zoom',zoom);
    }
  }
  function schedule() {if (!frame) frame=requestAnimationFrame(paint)}
  const io = media.length && 'IntersectionObserver' in window && new IntersectionObserver(entries=>{
    for(const entry of entries) {
      if (entry.isIntersecting && !reduced.matches) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    schedule();
  },{rootMargin:'70px 0px'});
  function configure() {
    if(!io)return;
    io.disconnect();
    visible.clear();
    for(const img of media) {
      if (reduced.matches) {
        img.removeAttribute('data-xen-depth');
        img.style.removeProperty('--xen-shift');
        img.style.removeProperty('--xen-zoom');
      } else {
        img.setAttribute('data-xen-depth','');
        io.observe(img);
      }
    }
    schedule();
  }
  configure();
  reduced.addEventListener('change',configure);
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',schedule);
  document.addEventListener('visibilitychange',schedule);
  document.addEventListener('close',schedule,true);
  document.addEventListener('toggle',schedule,true);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);
  schedule();
})();

/* Geometry-only enhancement. The site owns navigation, image loading, focus,
   gallery rotation, playback, hash updates and native dialog lifetimes. */
;(() => {
  'use strict';
  function setup() {
    const discover=document.body.matches('.discovery-page');
    if (!discover && !document.body.matches('.artworks-page,.snap-page')) return;
    const dlg=document.querySelector(discover?'.xd-work-dialog':'#image-viewer[data-gallery-enhanced]');
    const preview=dlg?.querySelector(discover?'.xd-work-image':'img');
    if (!preview || dlg.dataset.xgReady || !preview.animate) return;
    dlg.dataset.xgReady='1';
    const reduce=matchMedia('(prefers-reduced-motion: reduce)');
    const enabled=()=>!reduce.matches && !document.hidden && !navigator.connection?.saveData;
    const selector=discover?'.xd-gallery>.xd-mosaic>.xd-tile':'.xen-tile-gallery>.gallery-item';
    const ease='cubic-bezier(.2,.76,.24,1)';
    const observer='IntersectionObserver' in window && new IntersectionObserver(entries=>{
      const shown=entries.filter(e=>e.isIntersecting);
      shown.forEach(e=>observer.unobserve(e.target));
      if (!shown.length || !enabled()) return;
      const centers=shown.map(({boundingClientRect:r})=>r.top+r.height/2);
      const middle=(Math.min(...centers)+Math.max(...centers))/2;
      for (const {target:tile,boundingClientRect:r} of shown) {
        const grid=tile.parentElement.getBoundingClientRect();
        const dx=Math.abs(grid.left+grid.width/2-r.left-r.width/2)/(r.width+1);
        const dy=Math.abs(middle-r.top-r.height/2)/(r.height+1);
        tile.style.setProperty('--xg-delay',Math.min(195,Math.round((dx+dy)*65))+'ms');
        tile.classList.add('xg-enter');
        setTimeout(()=>{tile.classList.remove('xg-enter');tile.style.removeProperty('--xg-delay')},620);
      }
    });
    if (observer && enabled()) document.querySelectorAll(selector).forEach(tile=>observer.observe(tile));

    // Convert object-fit and object-position into projected image bounds. A
    // single scale on both axes reveals the original aspect without warping.
    function bounds(img,ratio) {
      const r=img.getBoundingClientRect(),style=getComputedStyle(img);
      const [x,y]=style.objectPosition.split(' ').map(p=>p.endsWith('%')?parseFloat(p)/100:.5);
      const h=(style.objectFit==='cover'?Math.max:Math.min)(r.width/ratio,r.height);
      return {x:r.left+(r.width-h*ratio)*x,y:r.top+(r.height-h)*y,w:h*ratio,h};
    }
    function snapshot(tile) {
      const img=tile.querySelector('img'),r=tile.getBoundingClientRect();
      if (!img?.naturalWidth || !img.naturalHeight || !r.width || r.bottom<=0 || r.top>=innerHeight) return;
      const ratio=img.naturalWidth/img.naturalHeight;
      const box=bounds(img,ratio);
      if (!box.w || !box.h) return;
      const cut=[(r.top-box.y)/box.h,(box.x+box.w-r.right)/box.w,
        (box.y+box.h-r.bottom)/box.h,(r.left-box.x)/box.w];
      return {tile,img,ratio,box,src:img.currentSrc||img.src,work:tile.dataset.work,
        clipPath:'inset('+cut.map(n=>Math.max(0,n*100)+'%').join(' ')+')'};
    }
    let source,active,task;
    function clear() {
      if (!active) return;
      const {layer,veil,thumb,animation}=active;
      active=null;
      animation.cancel();
      layer.remove();veil?.remove();
      preview.classList.remove('xg-conceal');
      thumb.classList.remove('xg-conceal');
    }
    function destination(ratio) {
      dlg.classList.add('xg-measure');
      const b=bounds(preview,ratio);
      dlg.classList.remove('xg-measure');
      return b;
    }
    const move=(b,s)=>'translate3d('+b.x+'px,'+b.y+'px,0) scale('+s+')';
    function fly(item,full,out) {
      const {box,img,clipPath,src}=item;
      if (!full.h || !box.h || full.y+full.h<0 || full.y>innerHeight) return;
      const small={transform:move(box,box.h/full.h),clipPath};
      let large={transform:move(full,1),clipPath:'inset(0% 0% 0% 0%)'};
      if (out && active && !active.out) {
        const style=getComputedStyle(active.layer);
        large={transform:style.transform,clipPath:style.clipPath};
      }
      clear();
      const layer=document.createElement('span');
      layer.className='xg-copy';layer.setAttribute('aria-hidden','true');layer.inert=true;
      layer.style.width=full.w+'px';layer.style.height=full.h+'px';
      layer.style.backgroundImage='url('+JSON.stringify(src)+')';
      const duration=out?(dlg.open?280:240):340;
      let veil;
      if (!dlg.open) {
        veil=document.createElement('span');veil.className='xg-dim';
        veil.setAttribute('aria-hidden','true');document.body.append(veil);
        veil.animate([{opacity:1},{opacity:0}],{duration:220,easing:ease,fill:'forwards'});
      }
      // A manual, inert visual layer can cross the edges of a native modal.
      // It never handles the click or steals focus from the real close button.
      if (dlg.open && layer.showPopover) {
        layer.setAttribute('popover','manual');document.body.append(layer);
        try {layer.showPopover()} catch {layer.remove();return}
      } else if (dlg.open) {
        return;
      } else document.body.append(layer);
      const animation=layer.animate(out?[large,small]:[small,large],{duration,easing:ease,fill:'both'});
      active={layer,veil,thumb:img,animation,out};
      img.classList.add('xg-conceal');preview.classList.add('xg-conceal');
      animation.onfinish=animation.oncancel=()=>{if(active?.animation===animation)clear()};
    }
    function prepare(e) {
      if (!enabled() || (window.visualViewport?.scale||1)>1) return;
      if (!dlg.open) {
        if (e.type==='cancel'||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button) return;
        const tile=e.target.closest?.(selector);
        if (!tile) return;
        clear();source=null;
        const item=snapshot(tile);
        if (!item) return;
        cancelAnimationFrame(task);
        task=requestAnimationFrame(()=>{
          if (!dlg.open || !enabled() || preview.hidden || !item.img.isConnected ||
              (discover?item.work!==dlg.dataset.work:tile.href!==preview.src)) return;
          source=item;
          fly(item,destination(item.ratio),false);
        });
        return;
      }
      if (!source || active?.out || e.type==='keydown') return;
      const button=e.target.closest?.('.xd-work-close,.viewer-close');
      if (!button && e.type!=='cancel' && (discover || (e.target!==dlg && e.target!==preview))) return;
      const item=source;
      if (preview.hidden || !item.img.isConnected || (discover?item.work!==dlg.dataset.work:item.tile.href!==preview.src)) return;
      const full=destination(item.ratio);
      cancelAnimationFrame(task);
      task=requestAnimationFrame(()=>{
        if (!enabled() || source!==item || !item.img.isConnected) return;
        // A tap in the image can also be a swipe. Only animate actual closes.
        if (dlg.open && !dlg.getAnimations().some(a=>Number(a.effect?.getKeyframes().slice(-1)[0]?.opacity)===0)) return;
        source=null;
        const now=snapshot(item.tile);
        if (!now || now.src!==item.src) {clear();return}
        fly(now,full,true);
      });
    }
    document.addEventListener('click',prepare,true);
    document.addEventListener('keydown',e=>{if(e.key===' ')prepare(e)},true);
    dlg.addEventListener('cancel',prepare,true);
    new MutationObserver(()=>{
      if (active && !active.out && (preview.hidden || (discover?source?.work!==dlg.dataset.work:source?.tile.href!==preview.src))) clear();
    }).observe(preview,{attributes:true,attributeFilter:['src','hidden']});
    function stop(){cancelAnimationFrame(task);clear()}
    addEventListener('resize',stop,{passive:true});
    addEventListener('pagehide',stop);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
    reduce.addEventListener('change',stop);
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',setup,{once:true});
  else setup();
})();

;
/* Soft Fade Up Reveal: one observer, one entrance per card, visible without JS. */
(() => {
  'use strict';
  const start = () => {
    if (window.XENMotion || !document.body) return;
    const body = document.body;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const targets = new Set(), seen = new WeakSet(), active = new Map();
    const selector = [
      'main h1','main h2','main .eyebrow','main .lead','main .series-title','main .pill','main .section-label',
      'main .content > p','main .project-group > p','main .note','main .space-caption',
      'main .rule','.design-project-line','.design-subtitle','.design-index','.contents-grid > li',
      'main .work','.cinematic-work','.sound-release-card','.gallery-description-card','.design-description',
      '.arch-project','.space-feature','.price-card','.price-overview','.price-summary-row',
      '.price-category-nav > a','.price-category-heading','main .gallery-item',
      '.sound-platform-group h3','.sound-service-grid > li','.sound-social-use','.sound-category-nav > a',
      '.cp-facts > div','.cp-personal > li','.cp-field-entry','.cp-career > li','.cp-kicker','.cp-role',
      '.cp-about-layout','.cp-copy','.cp-philosophy blockquote','.creator-connect-links > a','.cp-project-archive',
      '.profile-portrait','.support-shell','.studio-copy > p','.studio-philosophy-copy','.contact-catch',
      '.contact-item','.studio-actions','.studio-service-grid > li','.studio-values-summary > div','.mvv-detail',
      '.sns-body','.sns-service-list > li','.sns-process-list > li','.sns-strength-list > li','.sns-fit-list > li',
      '.sns-metrics','.sns-fit','.base-product','.xen-latest-item','.apparel-editorial-image',
      '#base-products-title','.xen-news-heading','.xen-news-item','.xen-news-card','.news-card',
      '.index-link','.about > *','.xen-footer-actions > a','.xen-footer-top','.xen-footer-copyright',
      // INDEX orbit labels have a dedicated clockwise, opacity-only entrance.
      '[data-soft-reveal-demo]', '[data-soft-reveal]'
    ].join(',');
    let suspended = false;
    const canAnimate = () => !reduced.matches && !document.hidden && !suspended;
    function enter(node, index) {
      if (seen.has(node)) return;
      seen.add(node);
      node.classList.add('ql-seen');
      if (!canAnimate() || !node.animate || node.contains(document.activeElement)) return;
      const animation = node.animate([
        {opacity:0, transform:'translateY(8px)'},
        {opacity:1, transform:'translateY(0px)'}
      ], {duration:420, delay:Math.min(index,5) * 32, easing:'cubic-bezier(0.22, 1, 0.36, 1)', fill:'backwards', iterations:1});
      active.set(animation, node);
      animation.finished.then(() => {active.delete(animation); animation.cancel();}, () => active.delete(animation));
    }
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting && !seen.has(entry.target));
      // Sort from the untransformed layout, before any of this batch starts moving.
      visible.sort((a,b) => Math.abs(a.boundingClientRect.top-b.boundingClientRect.top) > 1
        ? a.boundingClientRect.top-b.boundingClientRect.top
        : a.boundingClientRect.left-b.boundingClientRect.left);
      visible.forEach((entry,index) => {observer.unobserve(entry.target); enter(entry.target,index);});
    }, {threshold:0, rootMargin:'0px'}) : null;
    function refresh() {
      const candidates = new Set(document.querySelectorAll(selector));
      for (const node of candidates) {
        // Keep the existing logo and MVV diagrams intact. Their controls have their own state.
        // The tiled galleries reveal just the image, never the whole link.
        if (node.matches(':is(.artworks-page,.snap-page) .xen-tile-gallery > .gallery-item')) {candidates.delete(node); continue;}
        if (node.closest('#xen-site-header,.studio-fusion,.mvv-pyramid,[data-shop-catalog] .catalog-product,[hidden],dialog')) {candidates.delete(node); continue;}
        for (let parent=node.parentElement; parent; parent=parent.parentElement) {
          if (candidates.has(parent) || targets.has(parent)) {candidates.delete(node); break;}
        }
      }
      for (const node of candidates) {
        if (targets.has(node)) continue;
        targets.add(node);
        node.dataset.qlMotion = 'soft-fade-up';
        if (observer && !reduced.matches) observer.observe(node);
        else {seen.add(node); node.classList.add('ql-seen');}
      }
      for (const node of targets) if (!node.isConnected) {observer?.unobserve(node); targets.delete(node);}
    }
    function settle() {
      active.forEach((node,animation) => animation.cancel());
      active.clear();
      if (reduced.matches) {
        observer?.disconnect();
        targets.forEach(node => {seen.add(node); node.classList.add('ql-seen');});
      }
    }
    window.XENMotion = {refresh};
    body.classList.add('ql-ready');
    refresh();
    // Only asynchronous content containers need mutation observation.
    document.querySelectorAll('[data-base-grid],[data-latest-videos],.xen-latest-grid,[data-design-products]').forEach(grid => {
      new MutationObserver(refresh).observe(grid,{childList:true,subtree:true});
    });
    document.addEventListener('toggle',refresh,true);
    body.addEventListener('focusin',event => {
      for (const [animation,node] of active) if (node.contains(event.target)) {animation.cancel(); active.delete(animation);}
      for (const node of targets) if (node.contains(event.target)) {seen.add(node); observer?.unobserve(node);}
    });
    reduced.addEventListener('change',settle);
    document.addEventListener('visibilitychange',() => {if(document.hidden) settle();});
    addEventListener('pagehide',() => {suspended=true; settle();});
    addEventListener('pageshow',event => {suspended=false; if(event.persisted) settle();});
  };
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();

/* CREATOR keeps its native disclosure, link, gallery and keyboard handlers. */
;(() => {
  'use strict';
  if (!document.body?.classList.contains('creator-page')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const career = document.querySelector('#background .ce-evolution');
  if (career && 'IntersectionObserver' in window) {
    const glyphs = career.querySelectorAll('.career-glyph > *');
    for (const shape of glyphs) shape.setAttribute('pathLength', '1');
    // The photo version has its own entrance observer. Leave its wiring and
    // rotating thumbnails alone and trace just the rim of each photo.
    if (!glyphs.length) {
      const ns = 'http://www.w3.org/2000/svg';
      for (const box of career.querySelectorAll('.ce2-image')) {
        const ring = document.createElementNS(ns, 'svg');
        ring.setAttribute('viewBox', '0 0 100 100');
        ring.setAttribute('aria-hidden', 'true');
        ring.classList.add('xcm-ring');
        const circle = document.createElementNS(ns, 'circle');
        for (const [key, value] of Object.entries({cx:50, cy:50, r:49, pathLength:1})) circle.setAttribute(key, value);
        ring.append(circle);
        box.append(ring);
      }
    } else {
      const draw = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !entry.boundingClientRect.height) continue;
          const stage = entry.target;
          draw.unobserve(stage);
          if (reduce.matches) continue;
          stage.classList.add('xcm-draw');
          // The existing connector layout replaces its SVG paths on resize.
          setTimeout(() => stage.classList.remove('xcm-draw'), 1150);
        }
      }, {threshold: .05});
      career.querySelectorAll('.ce2-stage,.ce2-finale').forEach(el => draw.observe(el));
    }
  }

  // Observe the existing PICK UP state. Never make a closing link focusable.
  const picks = document.querySelector('#cp-pickup .cp-picks');
  if (!picks || !picks.animate || !('inert' in picks)) return;
  let stop = () => {};
  const sync = new MutationObserver(changes => {
    stop();
    if (reduce.matches) return;
    const open = picks.querySelector('.cp-drawer:not([hidden])');
    const panel = open || changes[changes.length - 1].target;
    if (!open) {
      panel.inert = true;
      panel.classList.add('xcm-folding');
    }
    const size = panel.offsetHeight;
    const gap = getComputedStyle(picks).rowGap;
    const folded = {height:'0px', marginBottom:'-' + gap, paddingTop:'0px', paddingBottom:'0px', borderTopWidth:'0px', opacity:0};
    const full = {height:size + 'px', opacity:1};
    const effect = panel.animate(open ? [folded, full] : [full, folded], {
      duration: open ? 260 : 180, easing:'cubic-bezier(.22,.72,.22,1)'
    });
    stop = () => {
      effect.onfinish = null;
      effect.cancel();
      if (!open) {
        panel.classList.remove('xcm-folding');
        panel.inert = false;
      }
      stop = () => {};
    };
    effect.onfinish = stop;
  });
  for (const panel of picks.querySelectorAll('.cp-drawer')) sync.observe(panel, {attributes:true, attributeFilter:['hidden']});
  reduce.addEventListener('change', () => stop());
})();

;
/* Native links remain usable without JavaScript. Reveal once, without hiding content. */
(() => {
  const footer = document.querySelector('footer.xen-unified-footer');
  if (!footer || footer.dataset.footerReady) return;
  footer.dataset.footerReady = 'true';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const top = footer.querySelector('.xen-footer-return');
  top?.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.scrollTo({top: 0, left: 0, behavior: reduced.matches ? 'instant' : 'smooth'});
  });
  const link = footer.querySelector('.xen-footer-symbol');
  const image = link?.querySelector('img');
  const credits = footer.querySelector('.xen-footer-credits');
  if (reduced.matches || !window.IntersectionObserver || !image?.animate) return;
  const animations = [];
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (reduced.matches || document.activeElement === link) return;
    animations.push(image.animate(
      [{opacity: 0, transform: 'translateY(8px)'}, {opacity: 1, transform: 'none'}],
      {duration: 700, easing: 'cubic-bezier(.22,.68,0,1)'}
    ));
    if (credits?.animate) animations.push(credits.animate(
      [{opacity: 0}, {opacity: 1}],
      {duration: 650, delay: 180, fill: 'backwards', easing: 'ease-out'}
    ));
  }, {threshold: .15});
  observer.observe(link);
  const settle = () => {
    observer.disconnect();
    animations.forEach(animation => animation.cancel());
  };
  link.addEventListener('focus', settle, {once: true});
  reduced.addEventListener('change', () => { if (reduced.matches) settle(); });
})();

;
(() => {
  const live = location.origin === "https://xencsj.github.io" && /^\/portfolio\/places(?:-[a-z0-9-]+)?(?:\.html)?$/.test(location.pathname);
  if (live) {
    if (!window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function(){ window.dataLayer.push(arguments); };
      window.gtag("js",new Date());
      window.gtag("config","G-E7KV6PL3GD");
      const a = document.createElement("script");
      a.async = true;
      a.src = "https://www.googletagmanager.com/gtag/js?id=G-E7KV6PL3GD";
      document.head.append(a);
    }
    if (!window.__xenAnalyticsBound) {
      const a = document.createElement("script");
      a.src = "./xen-analytics.js?v=20261227-paths1";
      document.head.append(a);
    }
  }
  if (!document.body.classList.contains("book") && (location.protocol === "https:" || location.protocol === "http:")) {
    document.querySelectorAll("a.movie[data-vid]").forEach(node => {
      node.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        const frame = document.createElement("iframe");
        frame.src = "https://www.youtube-nocookie.com/embed/"+node.dataset.vid+"?autoplay=1&playsinline=1&rel=0";
        frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        frame.allowFullscreen = true;
        frame.referrerPolicy = "strict-origin-when-cross-origin";
        frame.title = node.getAttribute("aria-label");
        const holder = document.createElement("div");
        holder.className = "movie pl-frame";
        holder.append(frame);
        node.replaceWith(holder);
        frame.focus();
      });
    });
  }
  document.querySelectorAll("main article.plwrap").forEach(article => {
    // A published location video replaces the temporary cover and its credit.
    // Keep original photos and guides that merely link to someone else's video.
    const video = article.querySelector(
      '.pl-cover .xen-cinema-cover[data-work-type="places"][data-work-id], .pl-watch a.movie[data-vid]'
    );
    if (video) {
      article.querySelectorAll('figure[data-video-placeholder], .pl-cover > figure.pl-photo, .pl-body > figure.pl-photo')
        .forEach(figure => {
          const credit = figure.querySelector('figcaption')?.textContent.trim();
          if (figure.hasAttribute('data-video-placeholder') || /^写真引用/.test(credit || '')) figure.remove();
        });
    }

    // Keep category names and return links in sync with the PLACES filters.
    const label = article.querySelector(".pl-backrow > span");
    if (label) {
      label.textContent = label.textContent.replace("ロケ体験記", "動画のロケ地").replace("訪問前ガイド", "行きたい場所");
      const section = label.textContent.includes("行きたい場所") ? "guides" : "locations";
      const page = article.closest(".page.article") || article;
      page.querySelectorAll('a[href="./places#winter"], a[href="./places#all"]').forEach(back => {
        back.href = "./places#" + section;
      });
    }
    article.querySelectorAll(":scope > .pl-ref").forEach(ref => {
      ref.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE) node.data = node.data.replace("訪問前ガイド", "行きたい場所");
      });
    });

    // Keep the invitation at the end of the guide, above sources and related links.
    if (article.querySelector('a[href$="profile#meet-xen"]')) return;
    const row = document.createElement("div");
    row.className = "pl-links";
    const link = document.createElement("a");
    link.className = "textlink";
    link.href = "./profile#meet-xen";
    link.textContent = "XENと一緒に行く";
    const arrow = document.createElement("span");
    arrow.className = "pl-arrow";
    arrow.setAttribute("aria-hidden", "true");
    link.append(arrow);
    row.append(link);
    article.insertBefore(row, article.querySelector(":scope > .pl-ref"));
  });
  // Use the first YouTube release for the article, including two-part visits.
  // Each playback link keeps its own publication date and duration.
  const firstRelease = values => values.flatMap(value =>
    (value.match(/\d{4}[.-]\d{2}[.-]\d{2}/g) || []).map(date => date.replaceAll(".", "-"))
  ).sort()[0];
  const datesByArticle = new Map();
  const showRelease = (node, day, prefix = "") => {
    if (!node || !day) return;
    const time = document.createElement("time");
    time.dateTime = day;
    time.textContent = day.replaceAll("-", ".");
    node.replaceChildren(prefix, time);
  };
  document.querySelectorAll(".page.article").forEach(page => {
    const day = firstRelease(Array.from(page.querySelectorAll(".pl-watch .pl-runtime"), n => n.textContent));
    if (!day) return;
    datesByArticle.set(page.id.replace(/^article-/, ""), day);
    showRelease(page.querySelector(".pl-story .pl-dates > span"), day, "YouTube　");
  });
  document.querySelectorAll(".roster > li").forEach(item => {
    const link = item.querySelector("a[data-work-id]");
    const when = item.querySelector(".pl-when");
    if (!link || !when) return;
    const day = datesByArticle.get(link.dataset.workId) || firstRelease(
      Array.from(when.querySelectorAll("time[datetime]"), n => n.dateTime).concat(when.textContent)
    );
    if (!day) return;
    showRelease(when, day);
    item.dataset.num = day.replaceAll("-", "");
    item.style.setProperty("--num", item.dataset.num);
  });
  const choices = document.querySelectorAll('input[name="sort"]');
  function syncSort() {
    const grid = document.querySelector(".roster");
    if (!grid) return;
    const up = document.querySelector("#older").checked;
    Array.from(grid.children).sort((a,b) => (up ? 1 : -1)*(Number(a.dataset.num)-Number(b.dataset.num))).forEach(a => grid.appendChild(a));
  }
  choices.forEach(r => r.addEventListener("change",syncSort));
  if (choices.length) syncSort();
  if (document.body.classList.contains("book")) {
    const display = () => {
      const link = document.getElementById(location.hash.slice(1));
      const page = link && link.closest(".page");
      document.title = (page && page.dataset.title || "おでかけガイド") + "｜PLACES｜XEN CREATIVE INDEX";
      if (link) requestAnimationFrame(()=>link.scrollIntoView({block:"start",behavior:"instant"}));
    };
    window.addEventListener("hashchange",display);
    display();
  }
})();

if(document.body.classList.contains('book')){
  const skip=document.querySelector('.skip-link');
  skip.addEventListener('click', e=>{
    e.preventDefault();
    const shown=[...document.querySelectorAll('main .page')].find(el=>el.offsetWidth);
    if(shown){shown.tabIndex=-1;shown.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"})}
  });
}
if (location.protocol==="file:") {
  document.querySelectorAll('#xen-site-header a[href^="./"],#xen-menu a[href^="./"], footer a[href^="./"]').forEach(a=>{
    const u=a.getAttribute('href');
    if(!u.startsWith('./places'))a.href=new URL(u,"https://xencsj.github.io/portfolio/").href;
  });
}
