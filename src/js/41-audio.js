// ================= audio moteur =================
let actx = null, osc = null, engGain = null;
function startAudio() {
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    osc = actx.createOscillator(); osc.type = 'sawtooth';
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const gain = actx.createGain(); gain.gain.value = onFoot ? 0 : 0.035; engGain = gain;
    osc.connect(lp); lp.connect(gain); gain.connect(actx.destination);
    osc.start();
  } catch (e) { osc = null; }
}

// clé à cliquet : trois petits claquements métalliques
function wrench() {
  if (!actx || actx.state !== 'running') return;
  try {
    const t = actx.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = actx.createOscillator(), g = actx.createGain(), hp = actx.createBiquadFilter();
      o.type = 'square'; o.frequency.value = 1500 + Math.random() * 700 + i * 120; hp.type = 'highpass'; hp.frequency.value = 900;
      const t0 = t + i * 0.07;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      o.connect(hp); hp.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.06);
    }
  } catch (e) {}
}

// choc : un souffle de bruit filtré + un coup sourd ; plus c'est violent, plus c'est fort
function crunch(v) {
  if (!actx || actx.state !== 'running') return;
  try {
    const t = actx.currentTime, n = Math.floor(actx.sampleRate * 0.3);
    const buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.4);
    const src = actx.createBufferSource(); src.buffer = buf;
    const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260 + Math.random() * 520; bp.Q.value = 0.8;
    const g = actx.createGain(); g.gain.value = Math.min(0.55, 0.07 + v * 0.013);
    src.connect(bp); bp.connect(g); g.connect(actx.destination); src.start(t);
    const o = actx.createOscillator(), og = actx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    og.gain.setValueAtTime(Math.min(0.45, 0.06 + v * 0.011), t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(og); og.connect(actx.destination); o.start(t); o.stop(t + 0.27);
  } catch (e) {}
}

// sirène de police : deux notes qui alternent (le « pin-pon » français) ; le volume suit la voiture la plus proche
let sirenOsc = null, sirenGain = null;
function sirenSet(level, t) {
  if (!actx || actx.state !== 'running') return;
  try {
    if (!sirenOsc) {
      if (level <= 0) return;
      sirenOsc = actx.createOscillator(); sirenOsc.type = 'square'; sirenOsc.frequency.value = 435;
      const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
      sirenGain = actx.createGain(); sirenGain.gain.value = 0;
      sirenOsc.connect(lp); lp.connect(sirenGain); sirenGain.connect(actx.destination); sirenOsc.start();
    }
    sirenOsc.frequency.setTargetAtTime((Math.floor(t * 1.9) & 1) ? 580 : 435, actx.currentTime, 0.012);
    sirenGain.gain.setTargetAtTime(level * 0.028, actx.currentTime, 0.15);
  } catch (e) {}
}
// coup de feu : un claquement de bruit filtré (buffer partagé) ; vol = 0..1 selon la distance
let shotBuf = null, lastShotT = 0;
function gunshot(vol, deep) {
  if (!actx || actx.state !== 'running' || vol < 0.04) return;
  const now = actx.currentTime; if (now - lastShotT < 0.045) return; lastShotT = now;
  try {
    if (!shotBuf) {
      const n = Math.floor(actx.sampleRate * 0.16); shotBuf = actx.createBuffer(1, n, actx.sampleRate);
      const d = shotBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
    }
    const src = actx.createBufferSource(); src.buffer = shotBuf;
    const f = actx.createBiquadFilter(); f.type = deep ? 'lowpass' : 'highpass'; f.frequency.value = deep ? 1600 : 650;
    const g = actx.createGain(); g.gain.value = Math.min(0.32, 0.3 * vol);
    src.connect(f); f.connect(g); g.connect(actx.destination); src.start(now);
    if (deep) { const o = actx.createOscillator(), og = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(220, now); o.frequency.exponentialRampToValueAtTime(60, now + 0.1); og.gain.setValueAtTime(0.18 * vol, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.12); o.connect(og); og.connect(actx.destination); o.start(now); o.stop(now + 0.13); }
  } catch (e) {}
}
