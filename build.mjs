// Glues src/ into one standalone index.html: node build.mjs
import fs from 'node:fs';
const u = f => new URL('src/' + f, import.meta.url), r = f => fs.readFileSync(u(f), 'utf8');
const sfx = Object.fromEntries(fs.readdirSync(u('sfx/')).filter(f => f.endsWith('.mp3')).map(f => [f.slice(0, -4), fs.readFileSync(u('sfx/' + f)).toString('base64')]));
const js = ['data.js', 'sim.js', 'art.js', 'pixels.js', 'render.js'].map(r).join('\n') + '\n// ---------- SOUNDS: CC0 recordings, base64 MP3 ----------\nconst SFX = ' + JSON.stringify(sfx) + ';\n' + r('ui.js');
const html = r('page.html').replace('/*CSS*/', () => r('style.css')).replace('/*JS*/', () => js);
if (/[\u2013\u2014]/.test(html)) throw new Error('long dash found');
fs.writeFileSync(new URL('index.html', import.meta.url), html); console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
