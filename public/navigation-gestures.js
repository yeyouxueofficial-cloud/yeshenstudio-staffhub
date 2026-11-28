(() => {
  const opener = document.getElementById("nav-open");
  const closer = document.getElementById("nav-close");
  const drawer = document.getElementById("navigation-drawer");
  if (!opener || !closer || !drawer) return;

  let start = null;
  const mobile = () => window.matchMedia("(max-width: 768px)").matches;
  const ignored = target => !!target?.closest?.("input, textarea, select, [contenteditable='true'], [data-no-nav-swipe]");
  document.addEventListener("touchstart", event => {
    if (!mobile() || event.touches.length !== 1 || ignored(event.target)) {
      start = null;
      return;
    }
    const touch = event.touches[0];
    start = { x: touch.clientX, y: touch.clientY, drawerOpen: !drawer.hidden };
  }, { passive: true });

  document.addEventListener("touchend", event => {
    if (!start || !mobile() || event.changedTouches.length !== 1) {
      start = null;
      return;
    }
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const threshold = Math.max(64, Math.min(88, window.innerWidth * 0.18));
    const horizontal = Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.35;
    if (horizontal) {
      if (start.drawerOpen && !drawer.hidden && dx <= -threshold) closer.click();
      else if (!start.drawerOpen && drawer.hidden && dx >= threshold && start.x <= 36) opener.click();
    }
    start = null;
  }, { passive: true });

  document.addEventListener("touchcancel", () => { start = null; }, { passive: true });
})();
