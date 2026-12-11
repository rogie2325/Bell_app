// Connects one of the member's own services: shows Bell's window (ConnectModal) and
// resolves true once connected, false if it was closed first. `provider` goes
// straight to one service. Nango keeps the connection; its own screens are not used.
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';

export async function openConnect(path, provider) {
  const { default: ConnectModal } = await import('./ConnectModal');
  return new Promise((resolve) => {
    const root = createRoot(document.createElement('div'));
    const done = (connected) => { root.unmount(); resolve(connected); };
    root.render(createElement(ConnectModal, { path, provider, onDone: done }));
  });
}
