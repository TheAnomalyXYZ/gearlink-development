import { useState, type MouseEvent } from 'react';
import { showToast } from '@devvit/web/client';

/** The yellow moderator-only controls are drawn in. */
const MOD_COLOR = '#f5c044';

/**
 * A small moderator-only chip in the bottom-left corner showing the build's
 * commit; a tap copies the whole build line (commit and build time in UTC and
 * JST), so a moderator
 * can grab it without opening settings. A trailing `+` on the commit means the
 * build was made with uncommitted changes (see `buildId` in `vite.config.ts`).
 */
export const ModBuildChip = ({ show }: { show: boolean }) => {
  const [copied, setCopied] = useState(false);
  const line = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : '';
  if (!show || !line) return null;
  const copy = (e: MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard
      .writeText(line)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => showToast('Could not copy the build'));
  };
  return (
    <button
      type="button"
      onClick={copy}
      style={{
        position: 'fixed',
        left: 8,
        bottom: 8,
        zIndex: 1000,
        padding: '3px 8px',
        borderRadius: 6,
        border: `1px solid ${MOD_COLOR}`,
        background: 'rgba(0,0,0,.65)',
        color: MOD_COLOR,
        font: '600 11px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace',
        cursor: 'pointer',
      }}
    >
      {copied ? 'Copied!' : 'build ' + line.split(' ')[0]}
    </button>
  );
};
