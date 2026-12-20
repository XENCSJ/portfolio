/* ART GALLERY: open work introductions, preserving the original image viewer
   as the full-resolution zoom action and preserving original image URLs. */
(() => {
  'use strict';
  const gallery = document.querySelector('.artwork-gallery');
  const dialog = document.getElementById('artwork-work-dialog');
  const legacy = document.getElementById('image-viewer');
  if (!gallery || !dialog || typeof dialog.showModal !== 'function') return;

  // Snapshot the original order before the gallery shuffle runs.
  const works = [...gallery.querySelectorAll('a.gallery-item')].flatMap(card => {
    const img = card.querySelector('img');
    if (!img || !card.href || !img.alt.trim()) return [];
    return [{
      card,
      key: card.id || img.id || ('file:' + decodeURIComponent(new URL(card.href).pathname.split('/').pop())),
      title: img.alt.trim(),
      description: card.dataset.artworkDescription || '',
      origin: card.dataset.artworkOrigin || '',
      image: card.href,
      preview: img.getAttribute('src'),
      srcset: img.getAttribute('srcset'),
      batch: (card.id.match(/^artwork-(\d{8})-/) || [])[1] || '',
      regenerated: card.classList.contains('artwork-regenerated')
    }];
  });
  if (!works.length) return;
  const byCard = new Map(works.map(work => [work.card, work]));
  const close = dialog.querySelector('.artwork-work-close');
  const surface = dialog.querySelector('.artwork-work-scroll');
  const media = dialog.querySelector('.artwork-work-media');
  const image = dialog.querySelector('.artwork-work-image');
  const title = dialog.querySelector('#artwork-work-title');
  const description = dialog.querySelector('.artwork-work-description');
  const full = dialog.querySelector('.artwork-full-size');
  const origin = dialog.querySelector('.artwork-origin');
  const related = dialog.querySelector('.artwork-work-related');
  const relatedGrid = dialog.querySelector('.artwork-related-grid');
  const status = dialog.querySelector('.artwork-work-status');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  let current, opener, savedScroll;
  let allowLegacy = false;
  let previewFailed = false;
  // Independently persist artwork favorites. Never touch the SHOP storage key.
  const favoriteKey = 'xen.artworks.saved.v1';
  const headerHeart = document.getElementById('artwork-saved');
  const detailHeart = dialog.querySelector('.artwork-detail-heart');
  const toolbar = document.querySelector('.artwork-saved-toolbar');
  const allButton = toolbar?.querySelector('.artwork-show-all');
  const countLabel = toolbar?.querySelector('.artwork-saved-count');
  const emptyMessage = document.querySelector('.artwork-saved-empty');
  const pill = gallery.parentElement.querySelector('.pill');
  const heading = document.querySelector('.xen-page-title .title-en');
  const headingJa = document.querySelector('.xen-page-title .page-title-ja');
  const byKey = new Map(works.map(work => [work.key, work]));
  const favoriteButtons = new Map();
  let favorites = readFavorites();
  let savedView = false;
  let orderedWorks = [];
  let pendingFilter = false;
  function readFavorites() {
    try {
      const list = JSON.parse(localStorage.getItem(favoriteKey));
      return new Set(Array.isArray(list) ? list.filter(id => typeof id === 'string') : []);
    } catch { return new Set(); }
  }
  function syncFavorite(button, work) {
    if (!button || !work) return;
    const saved = favorites.has(work.key);
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', work.title + (saved ? ' をお気に入りから外す' : ' をお気に入りに追加'));
  }
  function refreshFavorites() {
    const count = [...favorites].filter(id => byKey.has(id)).length;
    if (headerHeart) {
      const badge = headerHeart.querySelector('span');
      badge.textContent = String(count);
      badge.hidden = count === 0;
      headerHeart.setAttribute('aria-pressed', String(savedView));
      headerHeart.setAttribute('aria-label', (savedView ? '作品一覧に戻る' : 'お気に入りを見る') + '（' + count + '件）');
    }
    if (countLabel) countLabel.textContent = '保存した作品（' + count + '件）';
    for (const [work, button] of favoriteButtons) syncFavorite(button, work);
    if (current) syncFavorite(detailHeart, current);
    return count;
  }
  // Keep anchors as direct grid children; absolutely placed sibling buttons
  // occupy the corresponding cells without changing the three-column layout.
  function placeButtons(shown) {
    const columns = getComputedStyle(gallery).gridTemplateColumns.split(' ').length || 3;
    shown.forEach((work, i) => {
      const button = favoriteButtons.get(work);
      if (!button) return;
      button.style.gridColumn = (i % columns + 1) + ' / span 1';
      button.style.gridRow = (Math.floor(i / columns) + 1) + ' / span 1';
    });
  }
  function renderSaved(restoreFocus = false, oldIndex = 0) {
    if (!orderedWorks.length) return;
    const shown = savedView ? orderedWorks.filter(work => favorites.has(work.key)) : orderedWorks;
    const nodes = document.createDocumentFragment();
    const oldNodes = document.createDocumentFragment();
    // Move DOM nodes rather than clones, retaining stable anchor IDs, exact
    // images, the original viewer's click bindings and the shuffled order.
    for (const work of orderedWorks) {
      const button = favoriteButtons.get(work);
      if (work.card.parentNode === gallery) oldNodes.append(work.card);
      if (button?.parentNode === gallery) oldNodes.append(button);
    }
    for (const work of shown) nodes.append(work.card, favoriteButtons.get(work));
    gallery.append(nodes);
    gallery.hidden = shown.length === 0;
    gallery.setAttribute('aria-label', savedView ? 'お気に入りのアート作品一覧' : 'XENのアート作品一覧');
    placeButtons(shown);
    toolbar.hidden = !savedView;
    emptyMessage.hidden = !savedView || shown.length !== 0;
    pill.hidden = savedView;
    heading.textContent = savedView ? 'SAVED' : 'ART GALLERY';
    headingJa.textContent = savedView ? 'お気に入り' : 'アートギャラリー';
    refreshFavorites();
    if (restoreFocus) {
      const next = shown[Math.min(Math.max(0, oldIndex), shown.length - 1)];
      (next ? favoriteButtons.get(next) : allButton)?.focus({preventScroll:true});
    }
    // Related tiles may point to any artwork even in the saved-only view;
    // the original-size action remains available for those works too.
  }
  function showSaved(value) {
    savedView = value;
    renderSaved();
    window.scrollTo({top:0, behavior:'instant'});
  }
  function toggleFavorite(work, button) {
    if (!work) return;
    const before = savedView ? orderedWorks.filter(item => favorites.has(item.key)) : orderedWorks;
    const index = before.indexOf(work);
    if (favorites.has(work.key)) favorites.delete(work.key);
    else favorites.add(work.key);
    try { localStorage.setItem(favoriteKey, JSON.stringify([...favorites])); } catch {}
    refreshFavorites();
    if (!motion.matches && button.firstElementChild?.animate)
      button.firstElementChild.animate([{transform:'scale(.78)'},{transform:'scale(1.16)',offset:.45},{transform:'scale(1)'}],{duration:340,easing:'cubic-bezier(.19,.87,.24,1)'});
    if (savedView) {
      if (dialog.open) pendingFilter = true;
      else renderSaved(true, index);
    }
  }
  function initFavorites() {
    if (!headerHeart || !detailHeart || !toolbar || !emptyMessage || !pill || !heading || !headingJa || !allButton) return;
    // The existing deferred shuffle and legacy viewer have already run.
    orderedWorks = [...gallery.querySelectorAll('a.gallery-item')].map(card => byCard.get(card)).filter(Boolean);
    for (const work of orderedWorks) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'artwork-favorite';
      button.innerHTML = detailHeart.innerHTML;
      syncFavorite(button, work);
      button.addEventListener('click', () => toggleFavorite(work, button));
      favoriteButtons.set(work, button);
      work.card.after(button);
    }
    placeButtons(orderedWorks);
    headerHeart.hidden = detailHeart.hidden = false;
    headerHeart.addEventListener('click', () => showSaved(!savedView));
    allButton.addEventListener('click', () => { showSaved(false); headerHeart.focus({preventScroll:true}); });
    detailHeart.addEventListener('click', () => toggleFavorite(current, detailHeart));
    dialog.addEventListener('close', () => {
      if (savedView && pendingFilter) {
        pendingFilter = false;
        requestAnimationFrame(() => renderSaved(true));
      }
    });
    addEventListener('storage', event => {
      if (event.key !== favoriteKey && event.key !== null) return;
      favorites = readFavorites();
      refreshFavorites();
      if (savedView) {
        if (dialog.open) pendingFilter = true;
        else renderSaved(gallery.contains(document.activeElement));
      }
    });
    // Reconcile cached history restores and cross-tab updates.
    addEventListener('pageshow', event => {
      if (!event.persisted) return;
      favorites = readFavorites();
      refreshFavorites();
      if (savedView) renderSaved();
    });
    addEventListener('resize', () => placeButtons(savedView ? orderedWorks.filter(work => favorites.has(work.key)) : orderedWorks), {passive:true});
    refreshFavorites();
  }
  if (document.readyState === 'complete') initFavorites();
  else document.addEventListener('DOMContentLoaded', initFavorites, {once:true});

  const keywords = [
    'からっぽバス', 'シロワシ', 'タコレオ', 'アカグマ', 'キントラ', 'アオウシ',
    'タイポグラフィ', 'スケッチ', 'ミース', 'モザイク', 'クリスマス',
    'ドーナツ', 'クローバー', 'フラミンゴ', '大聖堂', '建築', 'サーカス',
    'ハート', '犬', '猫', 'ペンギン'
  ];

  function relatedWorks(work) {
    const position = works.indexOf(work);
    return works.map((item, index) => {
      let score = 0;
      for (const word of keywords) {
        if (work.title.includes(word) && item.title.includes(word)) {
          score += word === 'からっぽバス' ? 100 : 20;
        }
      }
      if (work.batch && work.batch === item.batch) score += 2;
      return {item, score, distance: Math.abs(index - position), index};
    }).filter(({item}) => item !== work && item.image !== work.image)
      .sort((a,b) => b.score - a.score || a.distance - b.distance || a.index - b.index)
      .slice(0,6).map(({item}) => item);
  }

  function tile(work) {
    const a = document.createElement('a');
    a.href = work.image;
    a.className = 'artwork-related-tile' + (work.regenerated ? ' artwork-regenerated' : '');
    a.setAttribute('aria-label', work.title + 'の詳細を表示');
    a.setAttribute('aria-haspopup', 'dialog');
    const img = new Image();
    img.alt = work.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = img.height = 432;
    if (work.srcset) {
      img.srcset = work.srcset;
      img.sizes = '(max-width: 767px) 30vw, 220px';
    }
    img.src = work.preview || work.image;
    img.addEventListener('error', () => {
      img.removeAttribute('srcset');
      img.removeAttribute('sizes');
      if (img.src !== work.image) img.src = work.image;
    }, {once:true});
    a.append(img);
    const open = event => {
      if (event.type === 'keydown' ? event.key !== ' ' :
          event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(work);
    };
    a.addEventListener('click',open);
    a.addEventListener('keydown',open);
    return a;
  }

  function reveal(first) {
    if (motion.matches || typeof dialog.animate !== 'function') return;
    const timing = {duration:420, easing:'cubic-bezier(.22,.72,.16,1)', fill:'backwards'};
    if (first) dialog.animate([{opacity:0, transform:'scale(.965)'},{opacity:1, transform:'none'}],timing);
    media.animate([{opacity:.35, clipPath:'inset(4% 8% 4% 8%)'},{opacity:1, clipPath:'inset(0)'}], timing);
    dialog.querySelector('.artwork-work-copy').animate(
      [{opacity:0, transform:'translateY(10px)'},{opacity:1, transform:'none'}], {...timing, delay:65});
  }

  function render(work) {
    current = work;
    syncFavorite(detailHeart, work);
    previewFailed = false;
    status.hidden = true;
    status.textContent = '';
    image.src = work.image;
    image.alt = work.title;
    title.textContent = work.title;
    description.textContent = work.description;
    description.hidden = !work.description;
    full.href = work.image;
    origin.hidden = !work.origin;
    if (work.origin) origin.href = work.origin;
    else origin.removeAttribute('href');
    const recommendations = relatedWorks(work);
    relatedGrid.replaceChildren(...recommendations.map(tile));
    related.hidden = !recommendations.length;
    surface.scrollTop = 0;
  }

  image.addEventListener('error', () => {
    if (current && !previewFailed && current.preview && new URL(current.preview, document.baseURI).href !== current.image) {
      previewFailed = true;
      image.src = current.preview;
    }
    status.textContent = '元の画像を読み込めませんでした。元の画像のリンクからご確認ください。';
    status.hidden = false;
  });

  function unlock() {
    if (savedScroll === undefined) return;
    const y = savedScroll;
    savedScroll = undefined;
    root.classList.remove('artwork-work-open');
    root.style.removeProperty('--artwork-lock-top');
    scrollTo({top:y, behavior:'instant'});
    opener?.focus({preventScroll:true});
    opener = null;
    current = null;
  }

  function show(work) {
    const first = !dialog.open;
    render(work);
    if (first) {
      opener = work.card;
      savedScroll = scrollY;
      root.style.setProperty('--artwork-lock-top', -savedScroll + 'px');
      root.classList.add('artwork-work-open');
      try { dialog.showModal(); }
      catch (error) { unlock(); throw error; }
      // Keep historical #artwork-… anchors and browser history unchanged.
      // They still resolve to their original shuffled gallery tile.
    }
    close.focus({preventScroll:true});
    reveal(first);
  }

  function intercept(event) {
    if (allowLegacy || event.defaultPrevented) return;
    if (event.type === 'keydown' ? event.key !== ' ' :
        event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const card = event.target.closest('a.gallery-item');
    const work = byCard.get(card);
    if (!work) return;
    try { show(work); }
    catch { return; } // The original link and old viewer are still available.
    event.preventDefault();
    event.stopImmediatePropagation(); // Stop only the legacy viewer's click handler.
  }
  for (const work of works) {
    work.card.setAttribute('aria-haspopup', 'dialog');
    work.card.setAttribute('aria-label', work.title + 'の詳細を表示');
  }
  gallery.addEventListener('click', intercept, true);
  gallery.addEventListener('keydown', intercept, true);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dialog.close();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
  dialog.addEventListener('close', unlock);
  // A second modal retains the site's existing image zoom, arrows, swipe
  // navigation and "元の画像を開く" link. Modified clicks open the raw file.
  full.addEventListener('click', event => {
    if (!current || !legacy || typeof legacy.showModal !== 'function' ||
        event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    allowLegacy = true;
    try { current.card.click(); }
    finally { allowLegacy = false; }
    if (legacy.open) event.preventDefault();
  });
  legacy?.addEventListener('close', () => {
    if (dialog.open) requestAnimationFrame(() => full.focus({preventScroll:true}));
  });
  addEventListener('pagehide', () => { if (dialog.open) dialog.close(); unlock(); });
  addEventListener('pageshow', () => { if (!dialog.open) unlock(); });
})();
