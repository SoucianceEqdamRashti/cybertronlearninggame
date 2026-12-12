export type OfflineState = 'disabled' | 'preparing' | 'ready' | 'unavailable';

export function connectOffline(onStatus: (state: OfflineState, updateAvailable: boolean) => void) {
  let registration: ServiceWorkerRegistration | undefined;
  let state: OfflineState = 'disabled';
  let updating = false;
  const publish = () => onStatus(state, Boolean(registration?.waiting));

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const service = navigator.serviceWorker;
    state = 'preparing';
    const verify = () => service.controller?.postMessage('verify-offline');
    service.addEventListener('message', event => {
      if (event.source !== service.controller || typeof event.data?.offlineReady !== 'boolean') return;
      state = event.data.offlineReady ? 'ready' : 'unavailable';
      publish();
    });
    service.addEventListener('controllerchange', () => {
      if (updating) window.location.reload();
      else verify();
    });
    void service.register(`${import.meta.env.BASE_URL}sw.js`).then(created => {
      registration = created;
      const watch = () => {
        const worker = created.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'redundant' && !service.controller) state = 'unavailable';
          publish();
        });
      };
      created.addEventListener('updatefound', watch);
      watch();
      verify();
      publish();
    }).catch(() => {
      state = 'unavailable';
      publish();
    });
  }
  publish();

  return () => {
    if (!registration?.waiting) return;
    updating = true;
    registration.waiting.postMessage('apply-update');
  };
}
