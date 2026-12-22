/* Each existing section ID is still a valid destination from other pages. */
(() => {
  const groups = [...document.querySelectorAll('.fee-group')];
  const choices = [...document.querySelectorAll('.fee-choice')];
  if (!choices.length || groups.length !== choices.length) return;
  const active = id => groups.find(g => g.contains(document.getElementById(id)));
  for (const plan of document.querySelectorAll('.fee-plan')) {
    const name = plan.querySelector('.fee-name').firstChild.textContent.trim();
    const title = plan.querySelector('h3');
    if (title?.textContent.trim() === name) title.classList.add('fee-same-name');
  }
  function show(group) {
    groups.forEach(g => {g.hidden = g !== group;});
    choices.forEach(a => {
      if (a.getAttribute('aria-controls') === group.id) a.setAttribute('aria-current','true');
      else a.removeAttribute('aria-current');
    });
  }
  function follow(enter) {
    const id = location.hash.slice(1), group = active(id);
    if (!group) {
      if (enter || !id) show(active('price-section-5'));
      return;
    }
    show(group);
    const elem = document.getElementById(id);
    const plan = elem.closest('details');
    if (plan) plan.open = true;
    if (!enter || performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') {
      requestAnimationFrame(() => (plan || group).scrollIntoView({block:'start',behavior:'instant'}));
    }
  }
  choices.forEach(a => a.addEventListener('click',e => {
    if (e.metaKey || e.shiftKey || e.altKey || e.ctrlKey || e.button !== 0) return;
    e.preventDefault();
    const group = active(a.hash.slice(1));
    show(group);
    history.replaceState(history.state,'',a.hash);
    if (group.getBoundingClientRect().top > innerHeight - 138) group.scrollIntoView({block:'start'});
  }));
  addEventListener('hashchange',() => follow(false));
  follow(true);
})();
