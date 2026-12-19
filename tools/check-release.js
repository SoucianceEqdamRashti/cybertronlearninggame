// Inline so this check still runs if a cached homepage refers to a retired bundle.
async function checkRelease() {
  const marker = 'meta[name="cybertron-release"]';
  const current = document.querySelector(marker)?.content;
  if (!current) return;
  const index = new URL('index.html', location.href);
  const refresh = new URL(location.href);
  const parameter = '__cybertron_refresh';
  try {
    const response = await fetch(index, { cache: 'no-store', redirect: 'error' });
    if (!response.ok) return;
    const html = new DOMParser().parseFromString(await response.text(), 'text/html');
    const release = html.querySelector(marker)?.content;
    if (!/^[a-f0-9]{20}$/.test(release ?? '')) return;
    if (release === current) {
      if (refresh.searchParams.get(parameter) === release) {
        refresh.searchParams.delete(parameter);
        history.replaceState(history.state, '', refresh);
      }
      return;
    }
    // Let a player finish if they have already moved past the language picker.
    const step = document.querySelector('#welcome')?.dataset.step;
    if ((step && step !== 'language') || refresh.searchParams.has(parameter)) return;
    refresh.pathname = index.pathname;
    refresh.searchParams.set(parameter, release);
    location.replace(refresh);
  } catch {
    // Offline visits stay on their cached release.
  }
}

void checkRelease();
