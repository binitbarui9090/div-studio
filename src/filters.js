/** Filters the wall of projects; the tiles that stay stretch to fill the gaps. */
export function initFilters() {
  const buttons = [...document.querySelectorAll('[data-filters] button')];
  const tiles = [...document.querySelectorAll('[data-kind]')];
  const status = document.querySelector('[data-filter-status]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  tiles.forEach((tile, i) => {
    tile.style.viewTransitionName = `tile-${i}`;
  });

  function apply(kind) {
    let shown = 0;
    tiles.forEach((tile) => {
      tile.hidden = kind !== 'all' && tile.dataset.kind !== kind;
      if (!tile.hidden) shown += 1;
    });
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.value === kind)));
    status.textContent = `${shown} ${shown === 1 ? 'project' : 'projects'}`;
  }

  buttons.forEach((button) =>
    button.addEventListener('click', () => {
      if (!document.startViewTransition || reducedMotion.matches) apply(button.value);
      else document.startViewTransition(() => apply(button.value));
    }),
  );
}
