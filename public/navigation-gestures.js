(() => {
  const opener = document.getElementById("nav-open");
  const closer = document.getElementById("nav-close");
  const drawer = document.getElementById("navigation-drawer");
  const backdrop = document.getElementById("navigation-backdrop");
  if (!opener || !closer || !drawer || !backdrop) return;

  const mobile = () => window.matchMedia("(max-width: 768px)").matches;
  const ignored = target => !!target?.closest?.("input, textarea, select, [contenteditable='true'], [data-no-nav-swipe]");
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const shell = drawer.closest(".shell");
  const movingContent = shell ? [...shell.children].filter(node =>
    node !== drawer && node !== backdrop && /^(HEADER|MAIN|FOOTER)$/.test(node.tagName)
  ) : [];
  movingContent.forEach(node => node.classList.add("nav-swipe-content"));

  const style = document.createElement("style");
  style.textContent = `
    @media (max-width: 768px) {
      .navigation-drawer { animation: none !important; transform: translateX(-100%); transition: transform 420ms cubic-bezier(.22,.72,.18,1); will-change: transform; }
      .navigation-backdrop { opacity: 0; transition: opacity 420ms ease; }
      .nav-swipe-content { transform: translateX(0); transition: transform 420ms cubic-bezier(.22,.72,.18,1); will-change: transform; }
      body.nav-drawer-open .navigation-drawer { transform: translateX(0); }
      body.nav-drawer-open .navigation-backdrop { opacity: 1; }
      body.nav-drawer-open .nav-swipe-content { transform: translateX(min(320px, 88vw)); border-radius: 12px; }
      body.nav-drawer-dragging .navigation-drawer,
      body.nav-drawer-dragging .navigation-backdrop,
      body.nav-drawer-dragging .nav-swipe-content { transition: none !important; }
    }
    @media (prefers-reduced-motion: reduce) {
      .navigation-drawer, .navigation-backdrop, .nav-swipe-content { transition-duration: 1ms !important; }
    }`;
  document.head.append(style);

  // Ignore short, opposite-direction, and predominantly vertical touches before claiming the gesture.\n  let gesture = null;
  let finishTimer = 0;
  const drawerWidth = () => drawer.getBoundingClientRect().width || Math.min(320, window.innerWidth * .88);
  const setProgress = progress => {
    const width = drawerWidth(), p = clamp(progress, 0, 1);
    drawer.style.transform = `translate3d(${-width * (1 - p)}px,0,0)`;
    backdrop.style.opacity = String(p * .58);
    movingContent.forEach(node => { node.style.transform = `translate3d(${width * p}px,0,0)`; });
  };
  const clearDragStyles = () => {
    drawer.style.removeProperty("transform");
    backdrop.style.removeProperty("opacity");
    movingContent.forEach(node => node.style.removeProperty("transform"));
    document.body.classList.remove("nav-drawer-dragging");
  };
  const revealForDrag = () => {
    clearTimeout(finishTimer);
    drawer.hidden = false;
    backdrop.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("nav-drawer-dragging");
  };
  const completeOpen = () => {
    drawer.hidden = false; backdrop.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    opener.setAttribute("aria-expanded", "true");
    clearDragStyles();
    document.body.classList.add("nav-drawer-open");
    finishTimer = window.setTimeout(() => closer.focus({ preventScroll: true }), 245);
  };
  const completeClose = () => {
    opener.setAttribute("aria-expanded", "false");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("nav-drawer-open");
    clearDragStyles();
    finishTimer = window.setTimeout(() => {
      drawer.hidden = true; backdrop.hidden = true;
      opener.focus({ preventScroll: true });
    }, 430);
  };
  const restoreStart = () => {
    clearDragStyles();
    if (gesture?.wasOpen) {
      document.body.classList.add("nav-drawer-open");
      drawer.style.removeProperty("transform");
      backdrop.style.removeProperty("opacity");
      movingContent.forEach(node => node.style.removeProperty("transform"));
    } else {
      document.body.classList.remove("nav-drawer-open");
      drawer.hidden = true; backdrop.hidden = true;
      drawer.setAttribute("aria-hidden", "true");
    }
  };

  const observer = new MutationObserver(() => {
    if (gesture) return;
    if (drawer.hidden) document.body.classList.remove("nav-drawer-open");
    else {
      document.body.classList.add("nav-drawer-open");
      backdrop.hidden = false;
    }
  });
  observer.observe(drawer, { attributes: true, attributeFilter: ["hidden"] });

  document.addEventListener("touchstart", event => {
    if (!mobile() || event.touches.length !== 1 || ignored(event.target)) { gesture = null; return; }
    const touch = event.touches[0], wasOpen = !drawer.hidden, width = drawerWidth();
    gesture = { startX: touch.clientX, startY: touch.clientY, lastX: touch.clientX,
      lastTime: performance.now(), wasOpen, width, progress: wasOpen ? 1 : 0, horizontal: false };
  }, { passive: true, capture: true });

  document.addEventListener("touchmove", event => {
    if (!gesture || event.touches.length !== 1 || !mobile()) return;
    const touch = event.touches[0], dx = touch.clientX - gesture.startX, dy = touch.clientY - gesture.startY;
    if (!gesture.horizontal) {
      if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 1.25) { restoreStart(); gesture = null; return; }
      const intendedDirection = gesture.wasOpen ? dx < 0 : dx > 0;
      if (!intendedDirection || Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      gesture.horizontal = true;
      document.body.classList.add("nav-drawer-dragging");
      if (!gesture.wasOpen) { revealForDrag(); setProgress(0); }
    }
    if (event.cancelable) event.preventDefault();
    const travel = Math.max(180, gesture.width * .72);
    const progress = gesture.wasOpen ? clamp(1 + dx / travel, 0, 1) : clamp(dx / travel, 0, 1);
    gesture.progress = progress; gesture.lastX = touch.clientX; gesture.lastTime = performance.now();
    setProgress(progress);
  }, { passive: false, capture: true });

  document.addEventListener("touchend", event => {
    if (!gesture || event.changedTouches.length !== 1) { gesture = null; return; }
    const touch = event.changedTouches[0], dx = touch.clientX - gesture.startX;
    const elapsed = Math.max(1, performance.now() - gesture.lastTime);
    const velocity = (touch.clientX - gesture.lastX) / elapsed;
    const distance = Math.abs(dx), moved = gesture.horizontal && distance >= 72, progress = gesture.progress;
    const fastEnough = distance >= 58;
    const open = !gesture.wasOpen && moved && (progress >= .48 || (fastEnough && velocity > .85));
    const close = gesture.wasOpen && moved && (progress <= .52 || (fastEnough && velocity < -.85));
    if (open) completeOpen(); else if (close) completeClose(); else restoreStart();
    gesture = null;
  }, { passive: true, capture: true });

  document.addEventListener("touchcancel", () => { if (gesture) restoreStart(); gesture = null; }, { passive: true, capture: true });
  window.addEventListener("resize", () => {
    if (!mobile()) { document.body.classList.remove("nav-drawer-open", "nav-drawer-dragging"); clearDragStyles(); gesture = null; }
  }, { passive: true });
})();
