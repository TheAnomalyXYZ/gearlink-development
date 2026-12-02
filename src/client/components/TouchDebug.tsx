import { useEffect, useState } from 'react';

/** How many event lines the readout keeps. */
const MAX_LINES = 10;

/**
 * TEMPORARY moderator-only readout for the in-feed drag problem: lists the
 * touch and pointer events the page receives, whether each could be
 * cancelled, and whether the game's capture-phase handler (`holdScroll.ts`)
 * did cancel it. Listens in the bubble phase so it reads the result of those
 * handlers. Remove once the feed drag is settled.
 */
export const TouchDebug = ({ show }: { show: boolean }) => {
  const [lines, setLines] = useState<string[]>([]);

  useEffect(() => {
    if (!show) return;
    let moves = 0;
    let movesPrevented = 0;
    const add = (line: string) =>
      setLines((prev) => [...prev.slice(-(MAX_LINES - 1)), line]);
    const where = (t: EventTarget | null) =>
      t instanceof Element && t.closest('[data-juice-board]')
        ? 'board'
        : 'off-board';

    const onStart = (e: TouchEvent) => {
      moves = 0;
      movesPrevented = 0;
      add(
        `start ${where(e.target)} cancelable=${e.cancelable} prevented=${e.defaultPrevented}`
      );
    };
    const onMove = (e: TouchEvent) => {
      moves += 1;
      if (e.defaultPrevented) movesPrevented += 1;
      if (moves === 1)
        add(
          `move#1 cancelable=${e.cancelable} prevented=${e.defaultPrevented}`
        );
    };
    const onEnd = (e: TouchEvent) =>
      add(`${e.type} moves=${moves} prevented=${movesPrevented}`);
    const onPointerCancel = () => add('pointercancel (browser took the touch)');
    const onScroll = () => add(`page scroll y=${Math.round(window.scrollY)}`);

    const opts = { passive: true } as const;
    document.addEventListener('touchstart', onStart, opts);
    document.addEventListener('touchmove', onMove, opts);
    document.addEventListener('touchend', onEnd, opts);
    document.addEventListener('touchcancel', onEnd, opts);
    document.addEventListener('pointercancel', onPointerCancel, opts);
    window.addEventListener('scroll', onScroll, opts);
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
      document.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('scroll', onScroll);
    };
  }, [show]);

  if (!show) return null;
  return (
    <div
      style={{
        position: 'fixed',
        top: 4,
        left: 4,
        right: 4,
        zIndex: 1001,
        pointerEvents: 'none',
        padding: '4px 6px',
        borderRadius: 4,
        background: 'rgba(0,0,0,.75)',
        color: '#f5c044',
        font: '10px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace',
        whiteSpace: 'pre-wrap',
      }}
    >
      {lines.length ? lines.join('\n') : 'touch debug: drag on the board'}
    </div>
  );
};
