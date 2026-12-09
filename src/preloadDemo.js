// Starts loading the /demo app chunk. Safe to call many times (the import is cached).
export const preloadDemo = () => import('./DemoApp');
