/* ==========================================================
   interactions.js  –  Reusable input helpers (mouse + touch + keyboard)
   Uses Pointer Events so one code path works for every device.
   ========================================================== */
const Interactions = (() => {
  let activeDrags = 0;

  /** Convert a pointer event to SVG user-space coordinates. */
  function svgPoint(svg, e) {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  /** Click + Enter/Space activation for any element. */
  function onActivate(el, handler) {
    el.addEventListener('click', handler);
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(e); }
    });
  }

  /**
   * Make an SVG element draggable.
   * opts: onStart(pt), onMove(pt), onDrop(pt), onTap(), onKey()
   * A pointer movement under ~6px counts as a TAP (easier for small fingers).
   */
  function makeDraggable(el, svg, opts) {
    let drag = null;

    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { id: e.pointerId, cx: e.clientX, cy: e.clientY, moved: false };
      activeDrags++;
      // onStart may re-parent the element (bring it to the front), which would
      // drop pointer capture – so capture the pointer AFTER onStart has run.
      opts.onStart && opts.onStart(svgPoint(svg, e));
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });

    el.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) > 6) drag.moved = true;
      if (drag.moved) opts.onMove && opts.onMove(svgPoint(svg, e));
    });

    function finish(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null; activeDrags = Math.max(0, activeDrags - 1);
      try { el.releasePointerCapture(e.pointerId); } catch (err) {}
      if (cancelled) { opts.onCancel && opts.onCancel(); return; }
      if (d.moved) opts.onDrop && opts.onDrop(svgPoint(svg, e));
      else opts.onTap && opts.onTap();
    }
    el.addEventListener('pointerup', e => finish(e, false));
    el.addEventListener('pointercancel', e => finish(e, true));

    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opts.onKey ? opts.onKey() : opts.onTap && opts.onTap(); }
    });
  }

  // Stop the page from scrolling while a finger drags an item.
  document.addEventListener('touchmove', e => { if (activeDrags > 0) e.preventDefault(); }, { passive: false });

  return { svgPoint, onActivate, makeDraggable, isDragging: () => activeDrags > 0 };
})();
