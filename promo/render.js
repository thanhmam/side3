/* Render the Side3 landscape promo.
 *   node promo/render.js                 → promo/out/side3-promo-16x9.mp4 (1920x1080, 60 fps, with sound)
 *   node promo/render.js --still 4.6,16  → promo/out/still-4.6.png … (quick checks)
 *   node promo/render.js --fps 30        → faster draft
 *   node promo/render.js --vertical      → promo/out/side3-promo-9x16.mp4 (1080x1920, TikTok safe zone, opens with a 3 s hook)
 *   node promo/render.js --vertical --lang vi → promo/out/side3-promo-9x16-vi.mp4 (Vietnamese)
 * Needs Google Chrome and ffmpeg. The panel uses the real extension/sidepanel.css. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const HERE = __dirname;
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'out');
const CHROME = process.env.CHROME || (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const arg = (name, def) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : def; };
const FPS = +arg('--fps', 60);
const STILLS = arg('--still', null);
const PORT = 9333;
const VERT = process.argv.includes('--vertical'); // 1080x1920, TikTok safe zone
const W = VERT ? 1080 : 1920, H = VERT ? 1920 : 1080;
const LANG = arg('--lang', ''); // 'vi' = Vietnamese overlays and panel
const NAME = (VERT ? 'side3-promo-9x16' : 'side3-promo-16x9') + (LANG ? '-' + LANG : '') + '.mp4';

function buildStage() {
  const css = fs.readFileSync(path.join(ROOT, 'extension/sidepanel.css'), 'utf8');
  const html = fs.readFileSync(path.join(HERE, 'stage.html'), 'utf8').replace('/*__PANEL_CSS__*/', () => css);
  const file = path.join(HERE, 'stage.built.html');
  fs.writeFileSync(file, html);
  return require('url').pathToFileURL(file).href;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function launch(url) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'side3-promo-'));
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, `--window-size=${W},${H}`,
    '--hide-scrollbars', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--force-color-profile=srgb', '--mute-audio', url], { stdio: 'ignore' });
  for (let i = 0; i < 100; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const page = list.find((p) => p.type === 'page'); if (page) return { proc, page }; } catch {}
    await sleep(150);
  }
  throw new Error('Chrome did not start');
}
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); const p = pending.get(d.id); if (!p) return; pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  return { send, evaluate, close: () => ws.close() };
}

/* ---------- sound: a calm synth bed + UI clicks, rendered to WAV in JS ---------- */
function synth(sfx, seconds, file) {
  const SR = 48000, N = Math.ceil(seconds * SR);
  const L = new Float32Array(N), R = new Float32Array(N);
  const add = (i, l, r = l) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } };
  const hz = (semi) => 261.63 * Math.pow(2, semi / 12); // semitones from C4
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

  // 96 bpm, one chord per bar (2.5 s): Cmaj7 · Am7 · Fmaj7 · G6. The music starts at sfx.music (after the TikTok hook).
  const OFF = sfx.music || 0;
  const BAR = 2.5, EIGHTH = BAR / 8;
  const CHORDS = [[0, 4, 7, 11, 12, 16], [-3, 0, 4, 7, 9, 12], [-7, -3, 0, 4, 5, 9], [-5, -1, 2, 4, 7, 11]];
  const ARP = [0, 2, 4, 3, 5, 3, 4, 2];
  const bars = Math.ceil((seconds - OFF) / BAR);
  // arpeggio pluck (with a ping-pong echo added below)
  const arpL = new Float32Array(N), arpR = new Float32Array(N);
  for (let b = 0; b < bars; b++) {
    const ch = CHORDS[b % 4];
    for (let s = 0; s < 8; s++) {
      const t0 = OFF + b * BAR + s * EIGHTH; if (t0 - OFF < 0.15 || t0 > seconds - 1.2) continue;
      const f = hz(ch[ARP[s]]), vel = (s % 2 ? .75 : 1) * .11, pan = s % 2 ? .35 : -.35;
      const i0 = Math.round(t0 * SR), len = Math.round(1.3 * SR);
      for (let k = 0; k < len; k++) {
        const t = k / SR, env = (1 - Math.exp(-t * 300)) * Math.exp(-t * 4.2);
        const v = vel * env * (Math.sin(2 * Math.PI * f * t) + .25 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 9));
        if (i0 + k < N) { arpL[i0 + k] += v * (1 - pan) / 2 * 2; arpR[i0 + k] += v * (1 + pan) / 2 * 2; }
      }
    }
  }
  const D = Math.round(EIGHTH * 3 * SR);
  for (let i = 0; i < N; i++) {
    const el = i >= D ? arpR[i - D] * .38 : 0, er = i >= D ? arpL[i - D] * .38 : 0;
    arpL[i] += el; arpR[i] += er;
    L[i] += arpL[i]; R[i] += arpR[i];
  }
  // soft pad: four chord tones an octave down, slow swell per bar, slightly detuned left/right
  for (let b = 0; b < bars; b++) {
    const ch = CHORDS[b % 4].slice(0, 4), a = OFF + b * BAR, i0 =Math.round(Math.max(0, a - .3) * SR), i1 = Math.min(N, Math.round((a + BAR + .6) * SR));
    for (let i = i0; i < i1; i++) {
      const t = i / SR, u = t - a;
      const env = Math.min(1, Math.max(0, (u + .3) / .9)) * Math.min(1, Math.max(0, (BAR + .6 - u) / .9));
      let l = 0, r = 0;
      for (const n of ch) { const f = hz(n - 12); l += Math.sin(2 * Math.PI * f * 0.9985 * t); r += Math.sin(2 * Math.PI * f * 1.0015 * t); }
      L[i] += l * .022 * env; R[i] += r * .022 * env;
    }
  }
  // bass on beats 1 and 3, soft kick + hat once the features start, quiet again for the outro
  const beat = BAR / 4;
  for (let b = 0; OFF + b * beat < seconds - 1; b++) {
    const t0 = OFF + b * beat, ch = CHORDS[Math.floor(b * beat / BAR) % 4], i0 = Math.round(t0 * SR);
    const groove = t0 - OFF >= 2.5 && t0 - OFF < 35;
    if (b % 2 === 0) {
      const f = hz(ch[0] - 24 + (ch[0] < -4 ? 12 : 0));
      for (let k = 0; k < .9 * SR; k++) { const t = k / SR, env = (1 - Math.exp(-t * 200)) * Math.exp(-t * 2.4); add(i0 + k, .16 * env * (Math.sin(2 * Math.PI * f * t) + .3 * Math.sin(4 * Math.PI * f * t))); }
    }
    if (groove && b % 2 === 0) for (let k = 0; k < .3 * SR; k++) { const t = k / SR, f = 50 + 90 * Math.exp(-t * 30); add(i0 + k, .22 * Math.exp(-t * 14) * Math.sin(2 * Math.PI * f * t)); }
    if (groove) { let hp = 0, prev = 0; const j0 = Math.round((t0 + beat / 2) * SR); for (let k = 0; k < .05 * SR; k++) { const x = rnd(); hp = .92 * (hp + x - prev); prev = x; add(j0 + k, .028 * Math.exp(-k / SR * 90) * hp, .02 * Math.exp(-k / SR * 90) * hp); } }
  }
  // UI sounds
  const tick = (t0, freq, vol, decay) => { let hp = 0, prev = 0; const i0 = Math.round(t0 * SR); for (let k = 0; k < .06 * SR; k++) { const t = k / SR, x = rnd(); hp = .7 * (hp + x - prev); prev = x; add(i0 + k, vol * (Math.exp(-t * decay) * (.55 * hp + .45 * Math.sin(2 * Math.PI * freq * t)))); } };
  for (const t of sfx.click) tick(t, 2400, .32, 260);
  for (const t of sfx.rclick) tick(t, 1900, .3, 240);
  for (const t of sfx.key) { tick(t, 1500, .26, 170); tick(t + .045, 900, .1, 300); }
  for (const t of sfx.pop) { const i0 = Math.round(t * SR); for (let k = 0; k < .18 * SR; k++) { const u = k / SR, f = 520 + 700 * (1 - Math.exp(-u * 30)); add(i0 + k, .14 * Math.exp(-u * 22) * Math.sin(2 * Math.PI * f * u)); } }
  for (const t of sfx.whoosh) { let lp = 0; const i0 = Math.round((t - .3) * SR), len = Math.round(.6 * SR); for (let k = 0; k < len; k++) { const u = k / len, a = .02 + .2 * Math.sin(Math.PI * u); lp += a * (rnd() - lp); add(i0 + k, .22 * Math.pow(Math.sin(Math.PI * u), 2) * lp * (1 - u * .3), .22 * Math.pow(Math.sin(Math.PI * u), 2) * lp * (.7 + u * .3)); } }

  // TikTok hook: bookmarks clattering down, error blips, a riser, and the impact as the Side3 icon lands
  (sfx.drop || []).forEach((t, n) => {
    tick(t, 600 + (n * 197) % 700, .2, 150);
    const i0 = Math.round(t * SR); for (let k = 0; k < .08 * SR; k++) { const u = k / SR; add(i0 + k, .12 * Math.exp(-u * 40) * Math.sin(2 * Math.PI * 160 * u)); }
  });
  for (const t of sfx.err || []) for (const [d, f] of [[0, 784], [.12, 554]]) {
    const i0 = Math.round((t + d) * SR); for (let k = 0; k < .14 * SR; k++) { const u = k / SR, env = Math.min(1, u / .004) * Math.exp(-u * 14); add(i0 + k, .09 * env * (Math.sin(2 * Math.PI * f * u) + .3 * Math.sin(6 * Math.PI * f * u))); }
  }
  if (sfx.riser) {
    const [a, b] = sfx.riser, i0 = Math.round(a * SR), len = Math.round((b - a) * SR);
    let lp = 0, ph = 0;
    for (let k = 0; k < len; k++) {
      const u = k / len, f = 180 * Math.pow(2, 2.5 * u), g = u * u * Math.min(1, (len - k) / (.02 * SR));
      lp += (.02 + .35 * u * u) * (rnd() - lp); ph += 2 * Math.PI * f / SR;
      add(i0 + k, g * (.22 * lp + .07 * Math.sin(ph)), g * (.22 * lp + .07 * Math.sin(ph * 1.01)));
    }
  }
  for (const t of sfx.impact || []) {
    const i0 = Math.round(t * SR); let lp = 0;
    for (let k = 0; k < 1.4 * SR; k++) { const u = k / SR, f = 42 + 90 * Math.exp(-u * 16); lp += .08 * (rnd() - lp); add(i0 + k, .32 * Math.exp(-u * 3.2) * Math.sin(2 * Math.PI * f * u) + .2 * Math.exp(-u * 9) * lp); }
  }

  // master: fades, gentle saturation, normalise to -1 dBFS (no fade-in when a hook opens the video)
  let peak = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR, g = Math.min(1, t / (OFF ? .02 : .4)) * Math.min(1, (seconds - t) / 1.2);
    L[i] = Math.tanh(L[i] * 1.1) * g; R[i] = Math.tanh(R[i] * 1.1) * g;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const norm = .89 / (peak || 1);
  const buf = Buffer.alloc(44 + N * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] * norm * 32767), 46 + i * 4); }
  fs.writeFileSync(file, buf);
}

function run(cmd, args) {
  return new Promise((res, rej) => { const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; p.stderr.on('data', (d) => (err += d)); p.on('close', (c) => (c ? rej(new Error(err.slice(-2000))) : res())); });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const query = [VERT && 'v', LANG && 'lang=' + LANG].filter(Boolean).join('&');
  const url = buildStage() + (query ? '?' + query : '');
  const { proc, page } = await launch(url);
  const cdp = await connect(page.webSocketDebuggerUrl);
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await cdp.evaluate(`new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r))).then(() => document.fonts.ready).then(() => Promise.all([...document.images].map((i) => i.decode().catch(() => 0))))`);
    const sfx = await cdp.evaluate('window.SFX');
    const total = Math.round(sfx.end * FPS);

    if (STILLS) {
      const want = STILLS.split(',').map(Number).sort((a, b) => a - b);
      let f = 0;
      for (const ts of want) {
        const upto = Math.round(ts * FPS);
        await cdp.evaluate(`for (let i = ${f}; i <= ${upto}; i++) renderAt(i / ${FPS}); true`); f = upto + 1;
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(path.join(OUT, `still-${VERT ? 'v-' : ''}${LANG ? LANG + '-' : ''}${ts}.png`), Buffer.from(data, 'base64'));
        console.log('still', ts);
      }
      return;
    }

    const silent = path.join(OUT, 'video-silent.mp4');
    const ff = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(FPS), silent], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((res, rej) => ff.on('close', (c) => (c ? rej(new Error('ffmpeg failed')) : res())));
    const t0 = Date.now();
    for (let i = 0; i < total; i++) {
      await cdp.evaluate(`renderAt(${i / FPS}); true`);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 });
      if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
      if (i % (FPS * 5) === 0) console.log(`frame ${i}/${total}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
    ff.stdin.end(); await done;

    const wav = path.join(OUT, 'sound.wav');
    synth(sfx, sfx.end, wav);
    const final = path.join(OUT, NAME);
    await run(FFMPEG, ['-y', '-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', final]);
    console.log('wrote', final, `in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  } finally {
    cdp.close(); proc.kill();
  }
})().catch((e) => { console.error(e); process.exit(1); });
