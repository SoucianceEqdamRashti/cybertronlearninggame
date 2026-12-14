export type OfflineState = 'disabled' | 'preparing' | 'ready' | 'unavailable';

export function connectOffline(onStatus: (state: OfflineState) => void) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    onStatus('disabled');
    return;
  }

  const service = navigator.serviceWorker;
  onStatus('preparing');
  // Vite bundles this module into the fingerprinted game entry.
  const verify = () => service.controller?.postMessage({ type: 'verify-offline', entry: import.meta.url });
  service.addEventListener('message', event => {
    if (event.source !== service.controller || typeof event.data?.offlineReady !== 'boolean') return;
    onStatus(event.data.offlineReady ? 'ready' : 'unavailable');
  });
  service.addEventListener('controllerchange', verify);
  void service.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).then(registration => {
    const watch = () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state !== 'redundant') return;
        if (service.controller) verify();
        else onStatus('unavailable');
      });
    };
    registration.addEventListener('updatefound', watch);
    watch();
    verify();
  }).catch(() => onStatus('unavailable'));
}
