/* GA4 sends page_view and enhanced outbound click. Report CTA events below
   separately from click. They measure navigation intent, not plays or sales. */
(() => {
  'use strict';
  if (window.__xenAnalyticsBound) return;
  window.__xenAnalyticsBound = true;

  const measurementId = 'G-E7KV6PL3GD';
  const basePath = new URL('./', window.location.href).pathname;
  const works = new Set([
    'storybooks.html', 'animation.html', 'sound.html', 'cinematic.html',
    'snap.html', 'design.html', 'apparel.html', 'architecture.html',
    'space.html', 'artworks.html', 'sns-management.html'
  ]);
  const characters = new Map([
    ['shirowashi.html', 'シロワシ'],
    ['takoleo.html', 'タコレオ']
  ]);
  const code = value => /^[a-zA-Z0-9_-]{1,64}$/.test(value || '') ? value : '';

  const placement = (link) => {
    const label = code(link.closest('[data-placement]')?.dataset.placement);
    if (label) return label;
    if (link.closest('.xen-menu')) return 'menu';
    if (link.closest('.xen-header')) return 'header';
    if (link.closest('.xen-footer, footer')) return 'footer';
    if (link.closest('.orbit, .wheel')) return 'orbit';
    if (link.closest('#creative-index')) return 'index';
    return 'content';
  };

  const classify = (link, url) => {
    // Restrict external destinations to the shop and direct video CTAs.
    if (url.origin === 'https://xen.official.ec') {
      if (url.pathname === '/') return ['shop_click', {destination_type: 'store_top'}];
      const product = url.pathname.match(/^\/items\/(\d+)\/?$/);
      if (product) return ['shop_click', {destination_type: 'product', product_id: product[1]}];
      return;
    }
    if (url.origin !== window.location.origin) {
      if (!link.matches('[data-work-id], .video-source') ||
          link.matches('.video-launch, .xen-cinema-cover')) return;
      let id;
      if (url.origin === 'https://youtu.be') {
        id = url.pathname.slice(1);
      } else if (['https://www.youtube.com', 'https://youtube.com'].includes(url.origin) &&
                 url.pathname === '/watch') {
        id = url.searchParams.get('v');
      }
      if (!/^[\w-]{11}$/.test(id || '')) return;
      const category = window.location.pathname.endsWith('/animation.html') ? 'animation' : 'video';
      return ['xen_work_click', {
        destination_type: 'youtube_watch', work_id: id,
        work_type: code(link.dataset.workType) || category,
        link_url: 'https://www.youtube.com/watch?v=' + id
      }];
    }
    if (!url.pathname.startsWith(basePath)) return;
    const file = url.pathname.slice(basePath.length);
    if (file === 'studio.html' && ['#contact', '#studio-contact'].includes(url.hash)) {
      return ['xen_contact_click', {destination_type: 'contact'}];
    }
    if (url.pathname === window.location.pathname) return;
    if (characters.has(file)) {
      return ['character_click', {
        character_name: characters.get(file),
        destination_type: url.hash === '#items' ? 'character_items' : 'character'
      }];
    }
    if (works.has(file)) {
      const category = file === 'sound.html' ? 'music' : file.replace(/\.html$/, '');
      const id = code(link.dataset.workId) || code(url.hash.slice(1));
      return ['xen_work_click', {
        destination_type: id ? 'work_detail' : 'work_list',
        work_type: code(link.dataset.workType) || category,
        ...(id ? {work_id: id} : {})
      }];
    }
  };

  const track = (event) => {
    if (event.type === 'auxclick' && event.button !== 1) return;
    if (event.type === 'click' && event.button !== 0) return;
    const target = event.target;
    const link = target && target.closest ? target.closest('a[href]') : null;
    if (!link || link.hasAttribute('download')) return;
    let destination;
    try { destination = new URL(link.getAttribute('href'), window.location.href); }
    catch (_) { return; }
    if (destination.username || destination.password) return;
    const action = classify(link, destination);
    if (!action) return;
    const [eventName, params] = action;
    // Never forward raw query strings, arbitrary fragments or link text.
    const fragment = destination.origin === window.location.origin &&
      code(destination.hash.slice(1)) ? destination.hash : '';
    // Do not cancel, delay, redirect, or otherwise change navigation.
    if (typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', eventName, {
        send_to: measurementId,
        destination_page: destination.pathname,
        link_placement: placement(link),
        link_url: destination.origin + destination.pathname + fragment,
        ...params,
        transport_type: 'beacon'
      });
    } catch (_) { /* Analytics must never interrupt the site's controls. */ }
  };

  // Delegation also covers links added by existing site scripts.
  document.addEventListener('click', track, {capture: true, passive: true});
  document.addEventListener('auxclick', track, {capture: true, passive: true});
})();
