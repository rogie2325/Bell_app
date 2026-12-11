// Opens a service's own sign-in in Nango's window. Resolves true once connected,
// false if the window was closed first. `provider` goes straight to one service.
import { postJson } from './api';

export async function openConnect(path, provider) {
  const { token } = await postJson(path, { action: 'session', ...(provider ? { provider } : {}) });
  const { default: Nango } = await import('@nangohq/frontend');
  return new Promise((resolve, reject) => {
    let connected = false;
    const ui = new Nango().openConnectUI({
      sessionToken: token,
      onEvent: (event) => {
        if (event.type === 'connect') { connected = true; ui?.close?.(); resolve(true); }
        if (event.type === 'error') reject(new Error(event.payload?.errorMessage || 'That did not connect. Try again.'));
        if (event.type === 'close') resolve(connected);
      },
    });
  });
}
