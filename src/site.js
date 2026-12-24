import { initInspect } from './inspect.js';
import { initNav } from './nav.js';

initNav();
initInspect();

// Page-specific code loads only where its markup exists.
if (document.querySelector('[data-hero]')) {
  import('./hero.js').then(({ initHero }) => initHero());
}
if (document.querySelector('[data-formats]')) {
  import('./formats.js').then(({ initFormats }) => initFormats());
}
if (document.querySelector('[data-filters]')) {
  import('./filters.js').then(({ initFilters }) => initFilters());
}
if (document.querySelector('[data-brief]')) {
  import('./brief.js').then(({ initBrief }) => initBrief());
}
if (document.querySelector('[data-liquid]')) {
  import('./liquid.js').then(({ initLiquid }) => initLiquid());
}
if (document.querySelector('.mat') && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  import('./lens.js').then(({ initLens }) => initLens());
}

// Pictures wait for the page, then all load at once, so scrolling never meets an
// empty coloured box.
const loadPictures = () => {
  if (navigator.connection?.saveData) return;
  document.querySelectorAll('img[loading="lazy"]').forEach((image) => {
    image.loading = 'eager';
  });
};
if (document.readyState === 'complete') loadPictures();
else window.addEventListener('load', loadPictures, { once: true });
