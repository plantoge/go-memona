export function observeScrollChrome() {
  const root = document.documentElement;
  let frame = 0;
  function update() { frame = 0; root.classList.toggle('sudah-gulir', window.scrollY > 8); }
  function queue() { if (!frame) frame = requestAnimationFrame(update); }
  update();
  window.addEventListener('scroll', queue, { passive: true });
  return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', queue); };
}
