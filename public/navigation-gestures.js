// Navigation drawer interaction model adapted from Google Chrome Modern Web Guidance.
// Reference: https://developer.chrome.com/docs/modern-web-guidance/guides/ui-components/navigation-drawer
// A requestAnimationFrame controller uses a balanced ease-in-out settle; touch movement remains directly finger-tracked.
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
  let animationFrame = 0;

  function animateTo(target, onComplete = null) {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    const start = scroller.scrollLeft;
    const distance = target - start;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Use the same distance-based velocity and easing in both directions.
    // A full drawer travel takes about 350ms on a 320px drawer; reversals
    // remain responsive without making the opening feel like an instant jump.
    const time = reducedMotion ? 0 : clamp(Math.abs(distance) / 0.9, 120, 380);
    scroller.style.scrollSnapType = "none";
    scroller.style.scrollBehavior = "auto";

    if (!time || Math.abs(distance) < 1) {
      scroller.scrollLeft = target;
      animationFrame = 0;
      onComplete?.();
      requestAnimationFrame(() => {
        scroller.style.removeProperty("scroll-snap-type");
        scroller.style.removeProperty("scroll-behavior");
      });
      return;
    }

    const startedAt = performance.now();
    const tick = now => {
      const progress = clamp((now - startedAt) / time, 0, 1);
      // Smoothstep has zero velocity at both ends and a continuous midpoint,
      // avoiding the abrupt start/stop of a short linear animation.
      const eased = progress * progress * (3 - 2 * progress);
      scroller.scrollLeft = start + distance * eased;
      if (progress < 1) {
        animationFrame = requestAnimationFrame(tick);
      } else {
        scroller.scrollLeft = target;
        animationFrame = 0;
        onComplete?.();
        requestAnimationFrame(() => {
          scroller.style.removeProperty("scroll-snap-type");
          scroller.style.removeProperty("scroll-behavior");
        });
      }
    };
    animationFrame = requestAnimationFrame(tick);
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

  function open() {
    if (!dialog.open) {
      dialog.showModal();
      // scroll-initial-target:nearest may initialize the scroller at the drawer
      // itself in modern Chromium. Explicitly place it at the closed snap point
      // before the first paint so opening always has the same visible travel.
      scroller.style.scrollSnapType = "none";
      scroller.style.scrollBehavior = "auto";
      scroller.scrollLeft = maxScroll();
    }
    drawer.setAttribute("aria-hidden", "false");
    phase = "opening";
    animateTo(0, finishOpenState);
  }

  function close() {
    if (!dialog.open) return;
    phase = "closing";
    animateTo(maxScroll(), finishClosedState);
  }

  function settleTo(opened) {
    phase = opened ? "opening" : "closing";
    animateTo(opened ? 0 : maxScroll(), opened ? finishOpenState : finishClosedState);
  }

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
    scroller.style.removeProperty("scroll-behavior");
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
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      if (!gesture.wasOpen && !dialog.open) {
        dialog.showModal();
        drawer.setAttribute("aria-hidden", "false");
        phase = "dragging-open";
      } else {
        phase = "dragging-close";
      }
      gesture.max = maxScroll();
      gesture.startScroll = clamp(scroller.scrollLeft, 0, gesture.max);
      scroller.style.scrollSnapType = "none";
      scroller.style.scrollBehavior = "auto";
    }

    if (event.cancelable) event.preventDefault();
    scroller.scrollLeft = clamp(gesture.startScroll - dx, 0, gesture.max);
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
      settleTo(progress >= 0.5);
    }
    gesture = null;
  }, { passive: true, capture: true });

  window.addEventListener("resize", () => {
    if (dialog.open && phase === "open") scroller.scrollTo({ left: 0, behavior: "instant" });
  }, { passive: true });

  window.staffHubNavigation = Object.freeze({ open, close, isOpen: () => dialog.open });
})();