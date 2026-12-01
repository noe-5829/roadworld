// STUB v0 — remplacé par la mission 2. L'API (noms et signatures) ne change pas : voir docs/CONTRACT.md §5.
export function createUI(ctx) {
  let pauseEl = null, loadEl = null;
  const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html || ''; document.body.appendChild(d); return d; };
  return {
    hud: { mount(layout) {}, set(key, value) {}, unmount() {} },
    pause: {
      open() {
        if (!pauseEl) {
          pauseEl = el('rw-overlay', '<div class="rw-card"><h1>Pause</h1><button data-a="resume">Reprendre</button><button data-a="menu">Menu principal</button></div>');
          pauseEl.addEventListener('click', (e) => { const a = e.target.dataset && e.target.dataset.a; if (a === 'resume') ctx.resume(); if (a === 'menu') ctx.quitToMenu(); });
        }
        pauseEl.style.display = 'flex';
      },
      close() { if (pauseEl) pauseEl.style.display = 'none'; },
    },
    loading: {
      show(title) { if (!loadEl) loadEl = el('rw-overlay', '<div class="rw-card"><h1></h1><p class="rw-progress">0 %</p></div>'); loadEl.querySelector('h1').textContent = title || ''; loadEl.style.display = 'flex'; },
      progress(p) { if (loadEl) loadEl.querySelector('.rw-progress').textContent = Math.round(p * 100) + ' %'; },
      hide() { if (loadEl) loadEl.style.display = 'none'; },
    },
    toast(text, opts) {},
    banknote(from, amount) {},
    modal(opts) {},
    gameOver(opts) {},
  };
}
