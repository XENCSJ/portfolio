/* Fixed HTML selections or a prevalidated public feed. No API credentials or initial player requests. */
(() => {
  'use strict';
  const section = document.getElementById('latest-videos');
  if (!section) return;
  const grid = section.querySelector('.xen-latest-grid');
  let dialog, playerSlot, fallback, lastTrigger;
  function openVideo(video, trigger) {
    if (dialog?.open) return;
    // YouTube requires a player viewport >=200x200. Keep 16:9 on small devices.
    if (!('HTMLDialogElement' in window) || window.innerWidth < 374 || video.embeddable === false || video.madeForKids === true) {
      window.location.assign(video.url);
      return;
    }
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'xen-latest-dialog';
      dialog.setAttribute('aria-label', 'YouTube 動画プレーヤー');
      const bar = document.createElement('div');
      bar.className = 'xen-latest-dialog-bar';
      const close = document.createElement('button');
      close.type = 'button'; close.className = 'xen-latest-close';
      close.textContent = '閉じる ×'; close.addEventListener('click', () => dialog.close());
      bar.append(close);
      playerSlot = document.createElement('div'); playerSlot.className = 'xen-latest-player';
      fallback = document.createElement('a'); fallback.className = 'xen-latest-fallback';
      fallback.textContent = '再生できない場合は YouTube で見る ↗';
      fallback.target = '_blank'; fallback.rel = 'noopener';
      dialog.append(bar, playerSlot, fallback);
      dialog.addEventListener('close', () => { playerSlot.replaceChildren(); lastTrigger?.focus(); });
      document.body.append(dialog);
    }
    lastTrigger = trigger;
    fallback.href = video.url;
    const frame = window.XENCinema.createFrame(
      `https://www.youtube-nocookie.com/embed/${video.id}?rel=0`, video.title,
      null, failedFrame => {
        failedFrame.remove();
        fallback.textContent = '動画を読み込めませんでした。YouTube で見る ↗';
        fallback.focus({preventScroll:true});
      });
    fallback.textContent = '再生できない場合は YouTube で見る ↗';
    playerSlot.replaceChildren(frame);
    dialog.showModal();
  }
  // Editorial selections live in the HTML and never depend on the latest feed.
  if (section.hasAttribute('data-fixed-videos')) {
    if (!window.XENCinema) return;
    for (const cover of grid.querySelectorAll('a.xen-latest-play')) {
      const id = new URL(cover.href).searchParams.get('v');
      const title = cover.closest('li').querySelector('.xen-latest-title').textContent.trim();
      const video = {id, title, url:cover.href};
      window.XENCinema.decorate(cover);
      window.XENCinema.thumbnail(cover.querySelector('img'), id);
      cover.addEventListener('click', event => {
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
            event.shiftKey || event.altKey) return;
        event.preventDefault();
        openVideo(video, cover);
      });
    }
    return;
  }
  const limit = 6;
  function valid(video) {
    return video && typeof video.id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(video.id) &&
      typeof video.title === 'string' && video.title.trim() && typeof video.membersOnly === 'boolean' &&
      Number.isFinite(Date.parse(video.publishedAt)) &&
      video.url === `https://www.youtube.com/watch?v=${video.id}` &&
      video.thumbnail === `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;
  }
  async function loadVideos(cache) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('./youtube-latest.json', {cache, signal:controller.signal});
      if (!response.ok) throw new Error('Video data unavailable');
      const data = await response.json();
      if (data.schemaVersion !== 1 || data.source !== 'youtube_playlists' ||
          data.channelId !== 'UCYuIs5YtItcCox9GrriivLA' || !Array.isArray(data.items) ||
          data.items.length !== limit || !data.items.every(valid) ||
          new Set(data.items.map(v => v.id)).size !== limit) throw new Error('Invalid video list');
      return data.items.sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    } finally { clearTimeout(timeout); }
  }
  async function init() {
    try {
      const videos = await loadVideos('no-cache').catch(() => loadVideos('force-cache'));
      const fragment = document.createDocumentFragment();
      // Keep the full six-item feed validation independent of the page layout.
      const count = Number(section.dataset.videoCount);
      const shown = Number.isInteger(count) && count > 0 ? videos.slice(0, count) : videos;
      for (const video of shown) {
        const li = document.createElement('li'); li.className = 'xen-latest-item';
        const membersOnly = video.membersOnly;
        const label = membersOnly ? `【メンバー限定】${video.title}` : video.title;
        const cover = document.createElement(membersOnly ? 'a' : 'button');
        cover.className = 'xen-latest-play';
        if (membersOnly) {
          cover.href = video.url;
          cover.target = '_blank';
          cover.rel = 'noopener';
          cover.setAttribute('aria-label', `${label} をYouTubeで見る（新しいタブで開く）`);
        } else {
          cover.type = 'button';
          cover.setAttribute('aria-label', `${label} を再生`);
          cover.addEventListener('click', () => openVideo(video, cover));
        }
        const img = document.createElement('img'); img.src = video.thumbnail; img.alt = ''; img.width = 640; img.height = 360; img.loading = 'lazy'; img.decoding = 'async';
        cover.append(img);
        window.XENCinema.decorate(cover);
        window.XENCinema.thumbnail(img,video.id);
        const title = document.createElement('h3'); title.className = 'xen-latest-title';
        const link = document.createElement('a'); link.href = video.url; link.textContent = label; link.title = label; link.target = '_blank'; link.rel = 'noopener';
        title.append(link); li.append(cover, title); fragment.append(li);
      }
      grid.replaceChildren(fragment); section.hidden = false;
    } catch { /* Isolate load failures; never disturb the existing page. */ }
  }
  init();
})();
