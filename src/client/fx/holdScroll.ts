/* Drag surfaces vs. page scroll on touch.
 *
 * `touch-action: none` is what should stop a drag on the board, the map or a
 * slider from also scrolling the page (the feed inline, the expanded view's
 * webview). Reddit's mobile apps don't reliably honour it: the page scrolls
 * under the finger, and the browser then fires `pointercancel`, which drops
 * the link mid-draw. So a touch that starts on a drag surface cancels its own
 * moves here instead. The listener must be non-passive for `preventDefault`
 * to take, and it runs in the capture phase so nothing below can veto it.
 *
 * A drag surface is anything matching HOLD_SELECTOR. Mark new ones with
 * `data-hold-scroll`; a surface that only sometimes drags (the map once it is
 * focused, or when it fits without panning) leaves the attribute off then, so
 * a swipe there still scrolls the feed. */

export const HOLD_SELECTOR = '[data-juice-board],[data-hold-scroll]';

/** Whether a touch that starts on `target` should keep the page still. */
export const holdsScroll = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(HOLD_SELECTOR) !== null;

let installed = false;

export function installHoldScroll(doc: Document = document): void {
  if (installed) return;
  installed = true;
  let held = false;
  doc.addEventListener(
    'touchstart',
    (e) => {
      // A second finger joining a held drag keeps it held.
      if (e.touches.length === 1) held = holdsScroll(e.target);
    },
    { passive: true, capture: true }
  );
  doc.addEventListener(
    'touchmove',
    (e) => {
      if (held && e.cancelable) e.preventDefault();
    },
    { passive: false, capture: true }
  );
  const release = (e: TouchEvent): void => {
    if (e.touches.length === 0) held = false;
  };
  doc.addEventListener('touchend', release, { capture: true });
  doc.addEventListener('touchcancel', release, { capture: true });
}
