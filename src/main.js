import { Game } from './core/Game.js';

const boot = async () => {
  const game = new Game();
  window.game = game;
  try {
    await game.init();
    console.log('[NEON VICE] ready');
  } catch (err) {
    console.error('[NEON VICE] boot failed', err);
    window.__error = String(err && err.stack ? err.stack : err);
    const el = document.getElementById('loading');
    if (el) {
      el.classList.remove('hidden');
      el.innerHTML = `
        <div style="max-width:640px;padding:0 32px;text-align:center">
          <div style="font-family:Bahnschrift,Arial,sans-serif;font-size:28px;letter-spacing:.2em;color:#ff3f9e">BOOT FAILED</div>
          <p style="margin-top:16px;font-size:13px;line-height:1.8;color:#cfc6ee">
            浏览器没能启动 WebGL 场景。请确认显卡加速已开启，并使用最新版 Chrome / Edge 打开。
          </p>
          <pre style="margin-top:18px;padding:14px;text-align:left;white-space:pre-wrap;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);font-size:11px;color:#ff9fbc">${String(err)}</pre>
        </div>`;
    }
  }
};

boot();
