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
 * Cancelling the moves is too late inside the feed: the app's own feed list
 * decides to scroll on the first few pixels of a swipe, before a cancelled
 * `touchmove` can reach it. A touch that starts on a battle board therefore
 * cancels its `touchstart` too, which tells the webview's host up front that
 * the page owns the gesture. Only the boards do this, because cancelling
 * `touchstart` also stops the tap's `click`: the boards play through pointer
 * events alone, while the map's pins and stage still need their clicks.
 *
 * A drag surface is anything matching HOLD_SELECTOR. Mark new ones with
 * `data-hold-scroll`; a surface that only sometimes drags (the map once it is
 * focused, or when it fits without panning) leaves the attribute off then, so
 * a swipe there still scrolls the feed. */

export const HOLD_SELECTOR = '[data-juice-board],[data-hold-scroll]';
const BOARD_SELECTOR = '[data-juice-board]';

/** Whether a touch that starts on `target` should keep the page still. */
export const holdsScroll = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(HOLD_SELECTOR) !== null;

/** Whether a touch that starts on `target` is on a battle board. */
const onBoard = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(BOARD_SELECTOR) !== null;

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
      if (held && e.cancelable && onBoard(e.target)) e.preventDefault();
    },
    { passive: false, capture: true }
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
