/* Chrome Web Store images → docs/: screenshot-1..5.jpg (1280x800) and promo-440x280.jpg.
 *   node promo/shots.js
 * Renders promo/shots.html (real extension/sidepanel.css) in headless Chrome at 1.25x. */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const HERE = __dirname, ROOT = path.resolve(HERE, '..'), DOCS = path.join(ROOT, 'docs');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

const css = fs.readFileSync(path.join(ROOT, 'extension/sidepanel.css'), 'utf8');
const built = path.join(HERE, 'shots.built.html');
fs.writeFileSync(built, fs.readFileSync(path.join(HERE, 'shots.html'), 'utf8').replace('/*__PANEL_CSS__*/', () => css));
const url = 'file:///' + built.replace(/\\/g, '/');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'side3-shots-'));

function shoot(query, png) {
  execFileSync(CHROME, ['--headless=new', `--user-data-dir=${path.join(tmp, 'p')}`, '--window-size=1024,640', '--force-device-scale-factor=1.25',
    '--hide-scrollbars', '--allow-file-access-from-files', '--force-color-profile=srgb', '--virtual-time-budget=2000', `--screenshot=${png}`, `${url}?${query}`], { stdio: 'ignore' });
}
for (let s = 1; s <= 5; s++) {
  const png = path.join(tmp, `s${s}.png`);
  shoot(`s=${s}`, png);
  execFileSync(FFMPEG, ['-v', 'error', '-y', '-i', png, '-vf', 'scale=1280:800', '-q:v', '2', path.join(DOCS, `screenshot-${s}.jpg`)]);
  console.log(`docs/screenshot-${s}.jpg`);
}
const tile = path.join(tmp, 'tile.png');
shoot('tile', tile);
execFileSync(FFMPEG, ['-v', 'error', '-y', '-i', tile, '-vf', 'crop=440:280:0:0', '-q:v', '2', path.join(DOCS, 'promo-440x280.jpg')]);
console.log('docs/promo-440x280.jpg');
fs.rmSync(built);
