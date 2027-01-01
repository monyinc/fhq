// The chapters on the left: shown once the reader is past the contents, with the chapter and
// section in view marked. The button to the sandbox comes with them, and goes at the end of the
// article. Without this script they are always shown, as plain links.
(() => {
  'use strict';
  const aside = document.querySelector('.chapters');
  if (!aside) return;
  document.documentElement.classList.add('chapters-js');
  const toc = document.querySelector('.toc');
  const article = document.querySelector('.guide');
  const demo = document.querySelector('.to-demo');
  const links = Array.from(aside.querySelectorAll('a[href^="#"]'));
  const targets = links.map((a) => document.getElementById(a.getAttribute('href').slice(1)));
  let current = null;
  let queued = false;

  function update() {
    queued = false;
    const reading = !toc || toc.getBoundingClientRect().bottom < 0;
    aside.classList.toggle('shown', reading);
    if (demo) demo.classList.toggle('shown', reading && article.getBoundingClientRect().bottom > window.innerHeight);
    const line = window.innerHeight * 0.3;
    let at = -1;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= line) at = i; });
    const link = at >= 0 ? links[at] : null;
    if (link === current) return;
    if (current) current.removeAttribute('aria-current');
    aside.querySelectorAll('li.open').forEach((li) => li.classList.remove('open'));
    current = link;
    if (!link) return;
    link.setAttribute('aria-current', 'true');
    const chapter = link.closest('.chapters > ol > li');
    if (chapter) chapter.classList.add('open');
    const box = aside.getBoundingClientRect();
    const r = link.getBoundingClientRect();
    if (r.top < box.top || r.bottom > box.bottom) link.scrollIntoView({ block: 'nearest' });
  }

  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
})();
