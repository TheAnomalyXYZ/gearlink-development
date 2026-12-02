declare module '*.css';

/** Short commit and build date, stamped by `vite.config.ts`; a trailing "+"
 *  on the commit means the build had uncommitted changes. Undefined under
 *  the node test runner, so read it behind a `typeof` check. */
declare const __BUILD_ID__: string | undefined;
