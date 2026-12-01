// Moves one shared pill behind the active child of a segmented control or nav.
// Geometry is written as CSS custom properties through CSSOM (CSP-safe); CSS
// slides the pill with transform only.
const activeSelectors = [':scope > [aria-expanded="true"]', ':scope > [aria-pressed="true"]', ':scope > [aria-current]', ':scope > .current'];

export function slidingPill(node: HTMLElement) {
  let frame = 0;
  const resize = new ResizeObserver(() => schedule());
  const update = () => {
    frame = 0;
    const active = activeSelectors.map(selector => node.querySelector<HTMLElement>(selector)).find(Boolean);
    if (!active || !active.offsetWidth) { node.classList.remove('pill-on'); return; }
    node.style.setProperty('--pill-x', `${active.offsetLeft}px`);
    node.style.setProperty('--pill-y', `${active.offsetTop}px`);
    node.style.setProperty('--pill-w', `${active.offsetWidth}px`);
    node.style.setProperty('--pill-h', `${active.offsetHeight}px`);
    const first = !node.classList.contains('pill-on');
    node.classList.add('pill-on');
    // Enable the slide only after the first placement so the pill never flies in from the corner.
    if (first) requestAnimationFrame(() => node.classList.add('pill-animate'));
  };
  function schedule() { if (!frame) frame = requestAnimationFrame(update); }
  const observeChildren = () => { resize.disconnect(); resize.observe(node); for (const child of node.children) resize.observe(child); };
  const mutations = new MutationObserver(records => {
    if (records.some(record => record.type === 'childList')) observeChildren();
    // Ignore the pill classes this action toggles on the container itself.
    if (records.some(record => record.type === 'childList' || record.target !== node)) schedule();
  });
  mutations.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-current', 'aria-expanded', 'class'] });
  observeChildren();
  update();
  return {
    destroy() { if (frame) cancelAnimationFrame(frame); resize.disconnect(); mutations.disconnect(); },
  };
}
