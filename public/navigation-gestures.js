// Navigation drawer interaction model adapted from Google Chrome Modern Web Guidance.
// Reference: https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/navigation-drawer
// Native smooth scrolling and CSS scroll snap own the animation; touch input stays finger-tracked.
(() => {
  const opener = document.getElementById("nav-open");
  const closer = document.getElementById("nav-close");
  const dialog = document.getElementById("navigation-backdrop");
  const scroller = dialog?.querySelector(".navigation-scroller");
  const drawer = document.getElementById("navigation-drawer");
  if (!opener || !closer || !dialog || !scroller || !drawer) return;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const maxScroll = () => Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  const mobile = () => window.matchMedia("(max-width: 768px)").matches;
  const isIgnored = target => {
    if (!target?.closest) return true;
    if (target.closest("input, textarea, select, [contenteditable='true'], [data-no-nav-swipe], [data-nav-swipe-ignore]")) return true;
    let node = target.nodeType === 1 ? target : target.parentElement;
    while (node && node !== document.body) {
      if (node !== scroller) {
        const style = getComputedStyle(node);
        if ((style.overflowX === "auto" || style.overflowX === "scroll") && node.scrollWidth > node.clientWidth + 2) return true;
      }
      node = node.parentElement;
    }
    return false;
  };

  let phase = "closed";
  let gesture = null;
  function scrollToStop(target) {
    // Let Chromium own timing, easing, momentum and interruption. A new
    // scrollTo smoothly reverses an in-flight native scroll without a JS RAF loop.
    scroller.scrollTo({ left: target, behavior: "auto" });
  }

  function updateBackdropFallback() {
    if (CSS.supports("animation-timeline: scroll()")) return;
    const max = maxScroll();
    const progress = max ? 1 - scroller.scrollLeft / max : 0;
    dialog.style.setProperty("--drawer-backdrop", String(clamp(progress, 0, 1)));
  }

  function finishOpenState() {
    phase = "open";
    opener.setAttribute("aria-expanded", "true");
    drawer.setAttribute("aria-hidden", "false");
    closer.focus({ preventScroll: true });
  }

  function finishClosedState() {
    if (dialog.open) dialog.close();
  }

  async function open() {
    if (!dialog.open) {
      dialog.showModal();
      // Modern Chromium initializes at the closed snap point through
      // scroll-initial-target. Older browsers need the documented jump fallback.
      if (!CSS.supports("scroll-initial-target: nearest")) {
        scroller.scrollTo({ left: maxScroll(), behavior: "instant" });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
    }
    drawer.setAttribute("aria-hidden", "false");
    phase = "opening";
    scrollToStop(0);
  }

  function close() {
    if (!dialog.open) return;
    phase = "closing";
    scrollToStop(maxScroll());
  }

  function settleTo(opened) {
    phase = opened ? "opening" : "closing";
    scrollToStop(opened ? 0 : maxScroll());
  }

  // A gesture temporarily disables snapping so every finger movement maps
  // one-to-one to scrollLeft. Restore mandatory snap only after native settling.
  scroller.addEventListener("scrollend", () => {
    if (gesture?.horizontal) return;
    scroller.style.removeProperty("scroll-snap-type");
    if (!dialog.open) return;
    if (phase === "opening" && scroller.scrollLeft <= 1) finishOpenState();
    if (phase === "closing" && scroller.scrollLeft >= maxScroll() - 1) finishClosedState();
  });

  dialog.addEventListener("click", event => {
    if (!drawer.contains(event.target)) close();
  });
  dialog.addEventListener("cancel", event => {
    if (event.cancelable) event.preventDefault();
    close();
  });
  dialog.addEventListener("close", () => {
    phase = "closed";
    opener.setAttribute("aria-expanded", "false");
    drawer.setAttribute("aria-hidden", "true");
    dialog.style.setProperty("--drawer-backdrop", "0");
    scroller.style.removeProperty("scroll-snap-type");
  });

  const visibleThreshold = 1 / Math.max(1, window.innerWidth);
  const observer = new IntersectionObserver(entries => {
    if (!dialog.open) return;
    const entry = entries.at(-1);
    if (entry.intersectionRatio === 1 && (phase === "opening" || phase === "dragging-open")) {
      finishOpenState();
    } else if (entry.intersectionRatio < visibleThreshold && phase === "closing" && scroller.scrollLeft >= maxScroll() - 1) {
      finishClosedState();
    }
  }, { root: dialog, threshold: [visibleThreshold, 1] });
  observer.observe(drawer);

  if (!CSS.supports("animation-timeline: scroll()")) {
    scroller.addEventListener("scroll", updateBackdropFallback, { passive: true });
  }

  // The browser's scroll-snap container owns the visible movement. This bridge
  // lets a deliberate horizontal swipe begin anywhere on the page, not only at
  // the drawer edge, and maps the finger directly to the native scroll position.
  document.addEventListener("touchstart", event => {
    const wasOpen = dialog.open;
    if (!mobile() || opener.hidden || event.touches.length !== 1 || isIgnored(event.target)) {
      gesture = null;
      return;
    }
    const touch = event.touches[0];
    gesture = {
      startX: touch.clientX,
      startY: touch.clientY,
      startScroll: scroller.scrollLeft,
      wasOpen,
      horizontal: false,
      startedAt: performance.now(),
      max: 0
    };
  }, { passive: true, capture: true });

  document.addEventListener("touchmove", event => {
    if (!gesture || event.touches.length !== 1 || !mobile()) return;
    const touch = event.touches[0];
    const dx = touch.clientX - gesture.startX;
    const dy = touch.clientY - gesture.startY;

    if (!gesture.horizontal) {
      if (Math.abs(dy) >= 14 && Math.abs(dy) > Math.abs(dx) * 1.2) {
        gesture = null;
        return;
      }
      if (Math.abs(dx) < 24 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      gesture.horizontal = true;
      if (!gesture.wasOpen && !dialog.open) {
        dialog.showModal();
        drawer.setAttribute("aria-hidden", "false");
        phase = "dragging-open";
      } else {
        phase = "dragging-close";
      }
      gesture.max = maxScroll();
      // Stop any in-flight smooth scroll before switching to direct manipulation.
      // While the finger is down, CSSOM scrollLeft writes must be instantaneous;
      // otherwise the CSS smooth-scroll rule makes every move chase the finger.
      scroller.style.scrollBehavior = "auto";
      scroller.scrollTo({ left: scroller.scrollLeft, behavior: "instant" });
      scroller.style.scrollSnapType = "none";
      gesture.startScroll = clamp(scroller.scrollLeft, 0, gesture.max);
      gesture.startX = touch.clientX;
      gesture.startY = touch.clientY;
      gesture.startedAt = performance.now();
    }

    if (event.cancelable) event.preventDefault();
    const dragDelta = touch.clientX - gesture.startX;
    scroller.scrollLeft = clamp(gesture.startScroll - dragDelta, 0, gesture.max);
  }, { passive: false, capture: true });

  function finishGesture(event) {
    if (!gesture) return;
    const current = gesture;
    gesture = null;
    if (!current.horizontal || !dialog.open) return;
    const touch = event.changedTouches?.[0];
    const endX = touch ? touch.clientX : current.startX;
    const dx = endX - current.startX;
    const elapsed = Math.max(1, performance.now() - current.startedAt);
    const velocity = dx / elapsed;
    const progress = current.max ? 1 - scroller.scrollLeft / current.max : 0;
    const distance = Math.abs(dx);
    // Restore native easing only after releasing the finger. The next scroll
    // request then glides to the nearest endpoint instead of lagging during drag.
    scroller.style.removeProperty("scroll-snap-type");
    scroller.style.removeProperty("scroll-behavior");
    // Resolve from the actual current position, not the state at touchstart.
    // This allows a swipe to reverse an in-flight opening/closing animation.
    const decisiveFlick = distance >= 36 && Math.abs(velocity) >= 0.45;
    const opened = decisiveFlick ? velocity > 0 : progress >= 0.5;
    settleTo(opened);
  }

  document.addEventListener("touchend", finishGesture, { passive: true, capture: true });
  document.addEventListener("touchcancel", () => {
    if (gesture?.horizontal && dialog.open) {
      const progress = maxScroll() ? 1 - scroller.scrollLeft / maxScroll() : 0;
      scroller.style.removeProperty("scroll-snap-type");
      scroller.style.removeProperty("scroll-behavior");
      settleTo(progress >= 0.5);
    }
    gesture = null;
  }, { passive: true, capture: true });

  window.addEventListener("resize", () => {
    if (dialog.open && phase === "open") scroller.scrollTo({ left: 0, behavior: "instant" });
  }, { passive: true });

  window.staffHubNavigation = Object.freeze({ open, close, isOpen: () => dialog.open });
})();