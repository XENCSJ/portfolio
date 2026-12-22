/* Size and space the two rows on the INDEX ring without touching its spin. */
(() => {
  'use strict';
  const orbit = document.querySelector('.home-page .orbit');
  if (!orbit) return;
  const links = [...orbit.querySelectorAll('a')];
  const n = links.length;
  if (!n) return;
  const en = links.map(a => a.querySelector('.orbit-en'));
  const ja = links.map(a => a.querySelector('.orbit-ja'));
  const labels = [...en, ...ja];
  const top = links.findIndex(a => a.dataset.orbitAnchor === 'top');
  const anchors = links.flatMap((a, i) => a.hasAttribute('data-orbit-anchor') ? [i] : []);
  // Older pages use a single continuous run of equally spaced labels.
  const starts = top >= 0 && anchors.length === 4 ? anchors : [0];
  const sections = starts.map((first, k) => {
    const end = starts[k + 1] ?? starts[0] + n;
    return Array.from({length: end - first}, (_, j) => (first + j) % n);
  });
  const span = 1 / sections.length;
  // Give both text rows a shared tap area. End each arc midway through
  // the adjacent gap, keeping the four cardinal labels and the logo free.
  const tapArcs = links.map(link => {
    const path = document.createElementNS(orbit.namespaceURI, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'transparent');
    path.setAttribute('stroke-width', '88');
    path.setAttribute('pointer-events', 'stroke');
    path.setAttribute('aria-hidden', 'true');
    link.prepend(path);
    return path;
  });
  const point = turn => {
    const angle = (turn + .5) * Math.PI * 2;
    return [300 + 253 * Math.cos(angle), 300 + 253 * Math.sin(angle)].join(' ');
  };

  function arrange() {
    const outer = orbit.querySelector('#circle').getTotalLength();
    const inner = orbit.querySelector('#circle-ja').getTotalLength();
    labels.forEach(t => t.style.removeProperty('font-size'));
    const measure = () => en.map((t, i) => Math.max(t.getComputedTextLength() / outer, ja[i].getComputedTextLength() / inner));
    let widths = measure();
    // Each section spans two anchor centres and includes half of each endpoint.
    const occupied = section => section.reduce((total, i) => total + (widths[i] + widths[(i + 1) % n]) / 2, 0);
    const scale = Math.min(1, .82 / widths.reduce((a, b) => a + b, 0),
      ...sections.map(s => (span - .008 * s.length) / occupied(s)));
    if (scale < 1) {
      const sizes = labels.map(t => parseFloat(getComputedStyle(t).fontSize));
      labels.forEach((t, i) => { t.style.fontSize = sizes[i] * scale + 'px'; });
      widths = measure();
    }
    const gaps = [];
    for (const section of sections) {
      const gap = (span - occupied(section)) / section.length;
      for (const i of section) gaps[i] = gap;
    }
    // Put the path seam between labels so neither end is clipped.
    let offset = gaps[n - 1] / 2;
    widths.forEach((width, i) => {
      const centre = offset + width / 2;
      const start = offset - gaps[(i + n - 1) % n] / 2;
      const end = offset + width + gaps[i] / 2;
      tapArcs[i].setAttribute('d', `M ${point(start)} A 253 253 0 0 1 ${point(end)}`);
      links[i].querySelectorAll('textPath').forEach(p => p.setAttribute('startOffset', (centre * 100).toFixed(6) + '%'));
      if (i === top && sections.length === 4) orbit.style.rotate = (1.25 - centre) * 360 + 'deg';
      offset += width + gaps[i];
    });
  }
  arrange();
  document.fonts?.ready.then(arrange);
  window.addEventListener('resize', arrange, {passive: true});
})();
