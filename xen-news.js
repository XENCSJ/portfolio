/* NEWS-only shuffled crossfades; static HTML remains the no-JavaScript fallback. */
(() => {
  const list = document.querySelector('.news-page #news-list');
  if (!list) return;
  const fallback = image => {
    const frame = image.closest('.news-thumb');
    if (!frame || frame.classList.contains('is-logo') || image.classList.contains('news-slide-next')) return;
    frame.classList.add('is-logo');
    image.style.removeProperty('object-position');
    image.src = './xen-header-logo.png';
  };
  list.addEventListener('error', e => {
    if (e.target instanceof HTMLImageElement) fallback(e.target);
  }, true);
  list.querySelectorAll('img').forEach(image => {
    if (image.complete && !image.naturalWidth) fallback(image);
  });

  const pages = new Map();
  const getPage = url => {
    const key = url.origin + url.pathname;
    if (!pages.has(key)) {
      pages.set(key, fetch(key).then(response => {
        if (!response.ok) throw new Error('NEWS image source unavailable');
        return response.text();
      }).then(html => {
        // Source markup stays inert; slideshow images load individually when needed.
        const template = document.createElement('template');
        template.innerHTML = html;
        return template.content;
      }));
    }
    return pages.get(key);
  };
  const candidatesFor = async item => {
    if (item.slides?.length) {
      return item.slides.map(src => ({ src, portrait: item.category==='SNAP' }));
    }
    const ids = item.contentIds || [];
    if (!ids.some(id => /^(design|sound):/.test(id))) return [];
    const url = new URL(item.url, document.baseURI);
    if (url.origin !== location.origin || !url.pathname.endsWith('.html')) return [];
    const source = await getPage(url);
    const images = [];
    ids.forEach(id => {
      if (/^(design|sound):/.test(id)) {
        const work = source.getElementById(id.slice(id.indexOf(':') + 1));
        if (!work) return;
        const selector = id.startsWith('sound:') ? '.sound-song-cover' : '.gallery-item img, .xg-stage img';
        images.push(...work.querySelectorAll(selector));
      }
    });
    const unique = new Map();
    images.forEach(image => {
      const value = image.getAttribute('src');
      if (!value) return;
      const src = new URL(value, url);
      if (src.origin !== location.origin) return;
      const frame = image.closest('.gallery-item');
      const position = image.style.objectPosition || (frame && frame.style.getPropertyValue('--gallery-position')) || '';
      unique.set(src.href, { src: src.href, position, portrait: item.category === 'SNAP' });
    });
    return [...unique.values()];
  };
  const INTERVAL = 4000;
  const FADE = 800;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const controllers = new Map();
  const shuffle = values => {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  };
  const loadImage = (candidate, first) => {
    const image = new Image();
    image.alt = '';
    image.width = 480;
    image.height = 270;
    image.decoding = 'async';
    image.fetchPriority = first ? 'high' : 'low';
    image.style.objectPosition = candidate.position || 'center';
    return new Promise(resolve => {
      image.onload = async () => {
        try { await image.decode(); } catch (_) { /* onload still provides a usable image. */ }
        if (!candidate.position && candidate.portrait && image.naturalHeight > image.naturalWidth) {
          image.style.objectPosition = 'center 35%';
        }
        resolve(image);
      };
      image.onerror = () => resolve(null);
      image.src = candidate.src;
    });
  };
  const makeSlideshow = (frame, candidates) => {
    // One shuffle per visit. Repeating this permutation also prevents repeats at its boundary.
    const order = shuffle(candidates);
    let current = frame.querySelector('img');
    let index = -1;
    let visible = false;
    let alive = true;
    let busy = false;
    let timer;
    let fading;
    let incoming;
    let pending;
    const failed = new Set();
    const active = () => alive && visible && !document.hidden;
    const playable = () => active() && !motion.matches && order.length - failed.size > 1;
    const nextIndex = () => {
      for (let offset = 1; offset <= order.length; offset++) {
        const candidate = (index + offset) % order.length;
        if (candidate !== index && !failed.has(candidate)) return candidate;
      }
      return -1;
    };
    const prepare = () => {
      if (!pending && active() && (index < 0 || playable())) {
        const target = nextIndex();
        if (target >= 0) pending = { target, image: loadImage(order[target], index < 0) };
      }
      return pending;
    };
    const finishFade = () => {
      clearTimeout(fading);
      if (!incoming) return;
      current.remove();
      current = incoming;
      incoming = null;
      current.classList.remove('news-slide-next', 'is-visible');
      current.style.removeProperty('opacity');
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!playable()) return;
      prepare(); // Only the next slide is fetched, after the initial image has decoded.
      timer = setTimeout(advance, INTERVAL);
    };
    const advance = async () => {
      if (!active() || busy || (index >= 0 && !playable())) return;
      const next = prepare();
      if (!next) return;
      busy = true;
      const image = await next.image;
      busy = false;
      if (!alive) return;
      if (!active() || (index >= 0 && motion.matches)) return;
      pending = null;
      if (!image) {
        failed.add(next.target);
        // Keep the last good image and skip unavailable candidates without a blank frame.
        advance();
        return;
      }
      finishFade();
      frame.classList.remove('is-logo');
      const first = index < 0;
      index = next.target;
      if (first) {
        current.replaceWith(image);
        current = image;
      } else {
        incoming = image;
        image.classList.add('news-slide-next');
        image.setAttribute('aria-hidden', 'true');
        frame.append(image);
        // Commit opacity:0 before fading the next image over the opaque current image.
        void image.offsetWidth;
        image.classList.add('is-visible');
        fading = setTimeout(finishFade, FADE);
      }
      schedule();
    };
    const update = () => {
      clearTimeout(timer);
      if (!active() || motion.matches) finishFade();
      if (!active()) return;
      if (index < 0) advance();
      else schedule();
    };
    return {
      setVisible(value) { visible = value; update(); },
      update,
      destroy() {
        alive = false;
        clearTimeout(timer);
        finishFade();
        pending = null;
      }
    };
  };
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(entry => controllers.get(entry.target)?.setVisible(entry.isIntersecting));
  }, { threshold: 0 }) : null;

  const results = list.querySelector('#news-results');
  const picker = list.querySelector('.news-picker');
  const pager = list.querySelector('.news-pages');
  // Match PAGE_SIZE and MAX_PAGES in news.py. Filter only within the newest 50.
  const pageSize = 10;
  const maxListed = pageSize * 5;
  const originalControls = Array.from(pager.children);
  const initialRows = Array.from(results.children).slice(0, pageSize);
  if (results.childElementCount > pageSize) results.replaceChildren(...initialRows);
  results.style.setProperty('--story-count', String(Math.max(1, initialRows.length - 1)));
  const rows = new Map(initialRows.map(li => [li.dataset.newsId, li]));
  const archive = fetch('./news-archive.json?v=20270101-gallery', { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw new Error('NEWS archive unavailable');
      return response.json();
    }).then(items => items.filter(item => item.listed).slice(0, maxListed))
    .catch(() => []);
  const selection = async () => {
    const byId = new Map((await archive).map(item => [item.id, item]));
    return Promise.all([...results.children].map(async row => {
      const frame = row.querySelector('.news-thumb');
      const item = byId.get(row.dataset.newsId);
      if (!frame || !item) return null;
      try {
        const candidates = await candidatesFor(item);
        return candidates.length > 1 ? { frame, candidates } : null;
      } catch (_) {
        return null;
      }
    }));
  };
  let visit = 0;
  const start = async () => {
    const currentVisit = ++visit;
    observer?.disconnect();
    controllers.forEach(controller => controller.destroy());
    controllers.clear();
    const entries = await selection();
    if (currentVisit !== visit) return;
    entries.forEach(entry => {
      if (!entry) return;
      const { frame, candidates } = entry;
      const controller = makeSlideshow(frame, candidates);
      controllers.set(frame, controller);
      if (observer) observer.observe(frame);
      else controller.setVisible(true);
    });
  };
  const update = () => controllers.forEach(controller => controller.update());
  document.addEventListener('visibilitychange', update);
  if (motion.addEventListener) motion.addEventListener('change', update);
  else motion.addListener(update);
  window.addEventListener('pagehide', () => {
    ++visit;
    observer?.disconnect();
    controllers.forEach(controller => controller.destroy());
    controllers.clear();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) start();
  });
  // Keep the static pages for All, with the same page size in each category.
  const groups = [
    ['all','すべて','すべてのニュース'],
    ['go','＆GO','おでかけ・ロケ動画'],
    ['comedy','＆COMEDY','アニメコント'],
    ['talk','＆TALK','トーク動画'],
    ['music','＆MUSIC','楽曲・ミュージックビデオ'],
    ['clover','＆CLOVER','メンバー限定'],
    ['works','CREATIVE','作品・制作'],
    ['places','PLACES','おでかけガイド']
  ];
  const subsets = {
    works: [['art','アートギャラリー'],['design','デザイン'],['photo','写真'],['animation','アニメ']]
  };
  // Keep the original story labels and links while grouping related items in the filter.
  const topicSets = { design: ['design','shop','website'] };
  const legacyTopics = new Map([['shop','design'], ['website','design'], ['updates','design']]);
  function build(tag, css, text = '') {
    const el = document.createElement(tag);
    el.className = css;
    el.textContent = text;
    return el;
  }
  function article(item) {
    if (rows.has(item.id)) return rows.get(item.id);
    const li = document.createElement('li');
    li.dataset.newsId = item.id;
    const link = build('a','news-card');
    link.href = window.xenPublicHref?.(item.url) ?? item.url;
    if (item.contentIds?.some(id => id.startsWith('youtube:'))) link.dataset.video = 'true';
    const frame = build('span','news-thumb');
    if (item.preview === './xen-header-logo.png') frame.classList.add('is-logo');
    const image = new Image(480,270);
    image.alt = '';
    image.decoding = 'async';
    image.loading = 'lazy';
    image.src = item.preview;
    frame.append(image);
    if (item.topics.includes('clover')) {
      frame.classList.add('news-member');
      frame.append(build('span','news-exclusive','メンバー限定'));
    }
    const copy = build('span','news-copy');
    const meta = build('span','news-meta');
    const time = build('time','',item.date.replaceAll('-','.'));
    time.dateTime = item.date;
    const label = build('span','news-tag',item.label);
    label.lang = item.label.startsWith('＆') || /^[A-Z ]+$/.test(item.label) ? 'en' : 'ja';
    meta.append(time,label);
    copy.append(meta,build('span','news-title',item.title.replace(/^メンバー限定｜/,'')));
    link.append(frame,copy);
    li.append(link);
    rows.set(item.id,li);
    return li;
  }
  function choice([key,label]) {
    const button = build('button','news-choice');
    button.type = 'button';
    button.dataset.topic = key;
    button.setAttribute('aria-controls','news-results');
    button.append(build('span','',label));
    return button;
  }
  archive.then(items => {
    if (!items.length) {
      document.querySelector('.ed-head .ed-filter:disabled')?.remove();
      start();
      return;
    }
    // A visit may still have the previous page shell in the browser cache.
    const titleBar = document.querySelector('.rv-titlebar');
    let head = titleBar.querySelector('.ed-head');
    if (!head) {
      head = build('div', 'ed-head');
      head.append(titleBar.querySelector('h1'));
      titleBar.append(head);
    }
    let trigger = head.querySelector('.ed-filter');
    if (!trigger) {
      trigger = build('button', 'ed-filter');
      trigger.type = 'button';
      trigger.innerHTML = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M2 7h3m6 0h11M2 17h11m6 0h3"/><circle cx="8" cy="7" r="2.8"/><circle cx="16" cy="17" r="2.8"/></svg><span>カテゴリー</span>';
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls', 'ed-choose');
      head.append(trigger);
    }
    trigger.disabled = false;
    const dialog=document.createElement('dialog');
    dialog.className="ed-choose";dialog.id='ed-choose';
    dialog.setAttribute('aria-labelledby','ed-choose-title');
    dialog.innerHTML='<div class="ed-inner"><div class="ed-caption"><h2 id="ed-choose-title">カテゴリー</h2><button aria-label="閉じる" type="button"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M2.5 2.5l15 15m0-15-15 15"/></svg></button></div><div class="ed-list"></div></div>';
    document.body.append(dialog);
    const tabs=dialog.querySelector('.ed-list');
    const dismiss=dialog.querySelector('button');
    const display=trigger.querySelector('span');
    tabs.append(...groups.map(([key, label]) => {
      const button = build('button','',label);
      button.type = 'button';
      button.dataset.topic = key;
      button.setAttribute('aria-controls','news-results');
      return button;
    }));
    trigger.addEventListener('click', () => {
      dialog.showModal();
      tabs.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    });
    dismiss.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    const sub = build('div','news-narrow');
    sub.setAttribute('role','group');
    sub.setAttribute('aria-label','詳しいカテゴリー');
    const total = build('p','ed-count');
    results.after(total);
    const report = build('span','xen-news-sr');
    report.setAttribute('role','status');
    picker.append(sub,report);
    picker.hidden = false;
    function filterUrl(topic, page) {
      const url = new URL(location.href);
      if (topic === 'all') url.searchParams.delete('category');
      else url.searchParams.set('category', topic);
      if (page === 1) url.searchParams.delete('page');
      else url.searchParams.set('page', page);
      return url;
    }
    function showPager(topic, page, count) {
      if (topic === 'all') {
        pager.replaceChildren(...originalControls);
        pager.hidden = false;
        return;
      }
      pager.hidden = count < 2;
      pager.replaceChildren();
      if (pager.hidden) return;
      function control(target, text, name, rel) {
        const disabled = target < 1 || target > count;
        const active = !rel && target === page;
        const el = build(disabled || active ? 'span' : 'a', disabled ? 'disabled' : '', text);
        el.setAttribute('aria-label', name);
        if (disabled) el.setAttribute('aria-disabled', 'true');
        else if (active) el.setAttribute('aria-current', 'page');
        else {
          const url = filterUrl(topic, target);
          url.hash = 'news-list';
          el.href = url.href;
          el.dataset.filterPage = String(target);
          if (rel) el.rel = rel;
        }
        pager.append(el);
      }
      control(page - 1, '〈', '前のページ', 'prev');
      for (let n = 1; n <= count; n++) control(n, String(n), n + 'ページ目');
      control(page + 1, '〉', '次のページ', 'next');
    }
    let current, parent, currentPage;
    const select = (value, save = false, requested = 1) => {
      value = legacyTopics.get(value) || value;
      const group = groups.find(([id]) => id===value || subsets[id]?.some(([key]) => key===value)) || groups[0];
      const [id,label,heading] = group;
      const topic = group===groups[0] ? 'all' : value;
      const children = subsets[id] || [];
      const all = topic==='all';
      const selected = children.length && topic===id ? children.map(entry=>entry[0]) : [topic];
      const keys = selected.flatMap(key => topicSets[key] || [key]);
      const matches = all ? items : items.filter(item=>item.topics?.some(tag=>keys.includes(tag)));
      const pageCount = Math.ceil(matches.length / pageSize);
      const page = !all && Number.isInteger(requested) && requested >= 1 && requested <= pageCount ? requested : 1;
      if (current === topic && currentPage === page) return;
      const focused = children.find(([key])=>key===topic);
      if (save) history.pushState(null, '', filterUrl(topic, page));
      if (parent!==id) {
        display.textContent = all ? 'カテゴリー' : label;
        trigger.classList.toggle('is-active', !all);
        trigger.setAttribute('aria-label','カテゴリーを選ぶ、現在は' + label);
        document.body.toggleAttribute('data-series', !all && label.startsWith('＆'));
        sub.hidden = !children.length;
        sub.replaceChildren(...(children.length ? [[id,'すべて'],...children].map(choice) : []));
        for (const button of tabs.querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.topic===id));
      }
      for (const button of sub.children) button.setAttribute('aria-pressed',String(button.dataset.topic===topic));
      total.textContent = '全'+matches.length+'件';
      report.textContent = (focused?.[1] || heading)+'、'+matches.length+'件'
        + (!all && pageCount > 1 ? '、' + page + 'ページ目' : '');
      if (current || !all) {
        const offset = (page - 1) * pageSize;
        const pageRows = all ? initialRows : matches.slice(offset, offset + pageSize).map(article);
        results.replaceChildren(...pageRows);
        showPager(topic, page, pageCount);
        window.XENMotion?.refresh();
      }
      results.style.setProperty('--story-count', String(Math.max(1, results.childElementCount - 1)));
      parent = id;
      current = topic;
      currentPage = page;
      start();
    };
    const restore = () => {
      const params = new URL(location.href).searchParams;
      select(params.get('category') || 'all', false, Number(params.get('page')));
    };
    pager.addEventListener('click', event => {
      const link = event.target.closest('a[data-filter-page]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
          event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      history.pushState(null, '', link.href);
      restore();
      list.focus({preventScroll:true});
      list.scrollIntoView({block:'start', behavior:'instant'});
    });
    tabs.addEventListener('click', event => {
      const button = event.target.closest('[data-topic]');
      if (!button) return;
      dialog.close();
      select(button.dataset.topic,true);
      window.scrollTo({top:0,behavior:'instant'});
    });
    picker.addEventListener('click',event=>{
      const button = event.target.closest('[data-topic]');
      if (button) select(button.dataset.topic,true);
    });
    window.addEventListener('popstate',restore);
    restore();
  });
})();
