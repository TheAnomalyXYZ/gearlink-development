/**
 * Stands in for `@devvit/payments/client` in the storybook (swapped in by
 * `vite.storybook.config.ts`). Every purchase comes back cancelled, so no
 * gems are ever granted.
 */
export enum OrderResultStatus {
  STATUS_UNSPECIFIED = 0,
  STATUS_SUCCESS = 1,
  STATUS_CANCELLED = 2,
  STATUS_ERROR = 3,
}

export const purchase = (
  sku: string
): Promise<{ status: OrderResultStatus; errorMessage?: string }> => {
  console.info('[storybook] purchase', sku, '(cancelled)');
  return Promise.resolve({ status: OrderResultStatus.STATUS_CANCELLED });
};
