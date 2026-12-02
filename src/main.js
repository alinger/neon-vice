import { Game } from './core/Game.js';
import { initI18n, setLang, t } from './ui/i18n.js';
import { gamepixLang, isGamePix } from './platform/gamepix.js';

const boot = async () => {
  initI18n();
  // Prefer GamePix Player language when hosted there (we only ship en/zh).
  const gp = gamepixLang();
  if (gp === 'zh') setLang('zh');
  else if (gp) setLang('en');

  const game = new Game();
  window.game = game;
  try {
    await game.init();
    console.log(`[NEON VICE] ready${isGamePix() ? ' · GamePix SDK' : ''}`);
  } catch (err) {
    console.error('[NEON VICE] boot failed', err);
    window.__error = String(err && err.stack ? err.stack : err);
    const el = document.getElementById('loading');
    if (el) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div style="max-width:640px;padding:0 32px;text-align:center">
          <div style="font-family:Bahnschrift,Arial,sans-serif;font-size:28px;letter-spacing:.2em;color:#ff3f9e">${t('boot.failTitle')}</div>
          <p style="margin-top:16px;font-size:13px;line-height:1.8;color:#cfc6ee">
            ${t('boot.failBody')}
          </p>
          <pre style="margin-top:18px;padding:14px;text-align:left;white-space:pre-wrap;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);font-size:11px;color:#ff9fbc">${String(err)}</pre>
        </div>`;
    }
  }
};

boot();
