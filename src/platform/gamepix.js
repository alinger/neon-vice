/* Thin GamePix SDK wrapper. Safe no-op outside the GamePix Player
   (GitHub Pages, localhost, Poki, file://). */

const hasApi = () => typeof window !== 'undefined' && !!window.GamePix;

export function isGamePix() {
  return hasApi();
}

export function gamepixLang() {
  try {
    const code = window.GamePix?.lang?.();
    return typeof code === 'string' ? code.toLowerCase() : null;
  } catch {
    return null;
  }
}

let lastLoadingPct = -1;
let loadedSent = false;

export function loading(percentage) {
  if (!hasApi() || loadedSent) return;
  try {
    if (typeof window !== 'undefined') {
      window.__gpBootLoading = true;
      if (window.__gpEarlyLoad) {
        clearInterval(window.__gpEarlyLoad);
        window.__gpEarlyLoad = null;
      }
    }
    const n = Math.max(0, Math.min(100, Math.round(Number(percentage) || 0)));
    // GamePix expects monotonically increasing progress; ignore duplicates/regressions.
    if (n <= lastLoadingPct) return;
    lastLoadingPct = n;
    window.GamePix.lifecycle?.loading?.(n);
  } catch {
    /* ignore */
  }
}

export async function loaded() {
  if (!hasApi()) return;
  try {
    if (typeof window !== 'undefined') {
      window.__gpBootLoading = true;
      if (window.__gpEarlyLoad) {
        clearInterval(window.__gpEarlyLoad);
        window.__gpEarlyLoad = null;
      }
    }
    if (lastLoadingPct < 100) {
      lastLoadingPct = 100;
      try { window.GamePix.lifecycle?.loading?.(100); } catch { /* ignore */ }
    }
    loadedSent = true;
    await window.GamePix.lifecycle?.loaded?.();
  } catch {
    /* ignore — never block boot */
  }
}

export function gameStart() {
  if (!hasApi()) return false;
  try {
    return !!window.GamePix.lifecycle?.gameStart?.();
  } catch {
    return false;
  }
}

export function onPause(fn) {
  if (!hasApi() || typeof fn !== 'function') return () => {};
  try {
    return window.GamePix.events?.on?.('pause', fn) || (() => {});
  } catch {
    return () => {};
  }
}

export function onResume(fn) {
  if (!hasApi() || typeof fn !== 'function') return () => {};
  try {
    return window.GamePix.events?.on?.('resume', fn) || (() => {});
  } catch {
    return () => {};
  }
}

function bindLegacy(name, fn) {
  try {
    window.GamePix[name] = fn;
    if (window.GamePix.on) window.GamePix.on[name] = fn;
  } catch {
    /* ignore */
  }
}

/** Required by Testing Toolkit — mute for ads/tab blur without flipping user mute. */
export function onSoundOff(fn) {
  if (!hasApi() || typeof fn !== 'function') return () => {};
  try {
    bindLegacy('soundOff', fn);
    return window.GamePix.events?.on?.('soundOff', fn) || (() => {});
  } catch {
    return () => {};
  }
}

/** Restore audio after soundOff, respecting the player's own mute setting. */
export function onSoundOn(fn) {
  if (!hasApi() || typeof fn !== 'function') return () => {};
  try {
    bindLegacy('soundOn', fn);
    return window.GamePix.events?.on?.('soundOn', fn) || (() => {});
  } catch {
    return () => {};
  }
}

export async function interstitial() {
  if (!hasApi()) return { success: false, message: 'GamePix Player not found' };
  try {
    return await window.GamePix.ads?.interstitial?.()
      ?? { success: false, message: 'ads.interstitial unavailable' };
  } catch (err) {
    return { success: false, message: String(err?.message || err) };
  }
}

export async function reward() {
  if (!hasApi()) return { success: false, message: 'GamePix Player not found' };
  try {
    return await window.GamePix.ads?.reward?.()
      ?? { success: false, message: 'ads.reward unavailable' };
  } catch (err) {
    return { success: false, message: String(err?.message || err) };
  }
}

export function happyMoment(type) {
  if (!hasApi()) return;
  try {
    window.GamePix.happyMoment?.(type);
  } catch {
    /* ignore */
  }
}

export function sadMoment(type) {
  if (!hasApi()) return;
  try {
    window.GamePix.sadMoment?.(type);
  } catch {
    /* ignore */
  }
}
