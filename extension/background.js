// Le dice a la app Foco que web tienes en la pestana activa (no bloquea nada)
const API = 'http://127.0.0.1:47615/activa';

// Id del video de YouTube que estas viendo (los Shorts no cuentan)
function videoDe(url) {
  return /(^|\.)youtube\.com$/.test(url.hostname) && url.pathname === '/watch' ? url.searchParams.get('v') : null;
}

async function informar() {
  let host = null;
  let video = null;
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const ventana = tab && (await chrome.windows.get(tab.windowId));
    // Solo cuenta si el navegador es la ventana que estas usando
    if (ventana && ventana.focused && tab.url && tab.url.startsWith('http')) {
      const url = new URL(tab.url);
      host = url.hostname;
      video = videoDe(url);
    }
  } catch {}
  fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ host, video }),
  }).catch(() => {}); // la app no esta abierta
}

chrome.tabs.onActivated.addListener(informar);
// Tambien dentro de YouTube, que cambia de pagina sin recargar
chrome.tabs.onUpdated.addListener((id, cambio) => {
  if (cambio.url) informar();
});
chrome.windows.onFocusChanged.addListener(informar);

// Cada 30 s, para que la app sepa que sigues ahi
chrome.alarms.create('informar', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(informar);
chrome.runtime.onStartup.addListener(informar);
chrome.runtime.onInstalled.addListener(informar);
