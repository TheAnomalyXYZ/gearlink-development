/**
 * Stands in for `@devvit/web/client` in the storybook (swapped in by
 * `vite.storybook.config.ts`). There is no Reddit host here: toasts are drawn
 * as a plain bar at the bottom of the frame and logged, and every host call
 * that would leave the page only logs.
 */

/** What the game reads off the host context. */
export const context: {
  appVersion: string;
  userId: string | undefined;
  postId: string;
  postData: Record<string, unknown> | undefined;
} = {
  appVersion: 'storybook',
  userId: 't2_storybook',
  postId: 't3_storybook',
  postData: undefined,
};

export const showToast = (msg: string | { text: string }): void => {
  const text = typeof msg === 'string' ? msg : msg.text;
  console.info('[storybook toast]', text);
  const bar = document.createElement('div');
  bar.textContent = text;
  bar.style.cssText =
    'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:99999;' +
    'background:#222;color:#fff;font:13px system-ui;padding:8px 12px;border-radius:6px;' +
    'max-width:90%;pointer-events:none';
  document.body.appendChild(bar);
  setTimeout(() => bar.remove(), 2500);
};

export const navigateTo = (url: string): void => {
  console.info('[storybook] navigateTo', url);
};

export const requestExpandedMode = (_e: unknown, entry: string): void => {
  console.info('[storybook] requestExpandedMode', entry);
};

export const getShareData = (): string | undefined => undefined;

export const showShareSheet = (opts: unknown): Promise<void> => {
  console.info('[storybook] showShareSheet', opts);
  return Promise.resolve();
};
