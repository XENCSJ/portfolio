(() => {
  'use strict';
  const main = document.getElementById('main-content');
  const filters = main.querySelector('.p-filters');
  const tabs = [...filters.querySelectorAll('[data-p-filter]')];
  const feature = main.querySelector('.p-front');
  const locations = main.querySelector('#locations');
  const guides = main.querySelector('#guides');
  const firstRow = locations.querySelector('[data-p-place="0"]');

  const sorter = locations.querySelector('#p-sort');
  // Guides with no published video stay above the YouTube date controls.
  const rows = [...locations.querySelectorAll('.p-spot')].filter(row => row.querySelector('time'));
  const published = row => row.querySelector('time').dateTime;
  function sortRows() {
    const asc = sorter.value === 'old' && !sorter.parentElement.hidden;
    locations.append(...rows.slice().sort((a,b) => (asc ? 1 : -1) * published(a).localeCompare(published(b))));
  }
  sorter.addEventListener('change', sortRows);

  function select(index) {
    tabs.forEach(tab => tab.setAttribute('aria-pressed', String(index === Number(tab.dataset.pFilter))));
    if (feature) feature.hidden = index !== 0;
    locations.hidden = index === 2;
    firstRow.hidden = index !== 1;
    sorter.parentElement.hidden = index !== 1;
    rows.forEach(row => row.querySelector('time').hidden = index !== 1);
    sortRows();
    guides.hidden = index === 1;
  }

  function matchSection() {
    const hash = location.hash;
    select(hash === '#guides' ? 2 : hash === '#locations' || hash === '#winter' ? 1 : Number(tabs[0].dataset.pFilter));
  }
  tabs.forEach(tab => tab.addEventListener('click', () => {
    const index = Number(tab.dataset.pFilter);
    select(index);
    const hash = index === 2 ? '#guides' : index === 1 ? '#locations' : '';
    history.replaceState(history.state, '', location.pathname + location.search + hash);
  }));
  filters.hidden = false;
  matchSection();
  window.addEventListener('hashchange', matchSection);

  // With no dialog support, the article anchors still open their full pages.
  const sheet = main.querySelector('#p-sheet');
  if (typeof sheet.showModal !== 'function') return;
  const content = sheet.querySelector('#p-content');
  const title = sheet.querySelector('#p-title');
  const closeButton = sheet.querySelector('button');
  let previousOverflow = '';
  main.querySelector('#p-list').addEventListener('click', event => {
    const link = event.target.closest('a[data-p-place]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const template = document.getElementById('p-view-' + link.dataset.pPlace);
    if (!template) return;
    event.preventDefault();
    title.textContent = template.dataset.title;
    content.replaceChildren(template.content.cloneNode(true));
    previousOverflow = document.documentElement.style.overflow;
    sheet.showModal();
    sheet.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
  });
  closeButton.addEventListener('click', () => sheet.close());
  sheet.addEventListener('click', event => {
    if (event.target === sheet) sheet.close();
  });
  sheet.addEventListener('close', () => {
    document.documentElement.style.overflow = previousOverflow;
    content.replaceChildren();
  });
})();
