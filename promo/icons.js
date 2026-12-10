/* Store icon options → promo/out/icons/: sheet.png (comparison) and side3-icon-{a,b,c}-128.png (transparent).
 *   node promo/icons.js */
const { execFileSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const out = path.join(__dirname, 'out', 'icons');
const url = 'file:///' + path.join(__dirname, 'icons.html').replace(/\\/g, '/');
fs.mkdirSync(out, { recursive: true });
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'side3-icons-'));

const shot = (q, w, h, png, extra = []) => execFileSync(CHROME, ['--headless=new', `--user-data-dir=${prof}`, '--hide-scrollbars', '--allow-file-access-from-files',
  '--force-device-scale-factor=1', `--window-size=${w},${h}`, '--virtual-time-budget=2000', ...extra, `--screenshot=${png}`, url + q], { stdio: 'ignore' });

shot('', 1800, 1110, path.join(out, 'sheet.png'));
for (const k of 'abc') {
  const full = path.join(out, `full-${k}.png`);
  shot(`?only=${k}`, 600, 400, full, ['--default-background-color=00000000']);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', full, '-vf', 'crop=128:128:0:0', path.join(out, `side3-icon-${k}-128.png`)]);
  fs.rmSync(full);
}
console.log(fs.readdirSync(out).join('\n'));

// node promo/icons.js --export b → extension/icons/{16,32,48,128}.png (128 keeps the Store padding; smaller sizes fill the square)
const pick = process.argv[process.argv.indexOf('--export') + 1];
if (process.argv.includes('--export')) {
  for (const size of [16, 32, 48, 128]) {
    const full = path.join(out, `full-${size}.png`), dest = path.join(__dirname, '..', 'extension', 'icons', `${size}.png`);
    shot(`?only=${pick}&size=${size}${size < 128 ? '&bleed' : ''}`, 600, 400, full, ['--default-background-color=00000000']);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', full, '-vf', `crop=${size}:${size}:0:0`, dest]);
    fs.rmSync(full);
    console.log('extension/icons/' + size + '.png');
  }
}
