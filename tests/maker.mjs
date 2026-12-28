// Character codes: every one that is made can be read back, anything else is refused. node tests/maker.mjs
import { read, write, surprise, looks, made, HAIRS, SKINS } from '../site/maker.js';
let bad = 0; const ok = (n, v) => { console.log((v ? 'ok   ' : 'FAIL ') + n); bad += !v; }; let c = '', hair = {}, skin = {}, same = 0;
for (let i = 0; i < 20000; i++) { const s = write(surprise(Math.random, c)); if (s === c) same++; c = s; const r = read(c); if (!r || write(r) !== c || !made(c) || !looks(r).skin) { ok('read back ' + c, false); break; } hair[r.hair] = 1; skin[r.skin] = 1; }
ok('never the same twice running', !same); ok('every hairstyle turns up', Object.keys(hair).length === HAIRS.length); ok('every skin tone turns up', Object.keys(skin).length === SKINS.length);
for (const x of ['', null, undefined, 'tarn', '@', '@m-9-0-afro-0-none-0', '@x-0-0-afro-0-none-0', '@m-0-0-wig-0-none-0', '@m-0-0-afro-0-none', '@m-0-0-afro-0-none-0-1', '@m-0-0-__proto__-0-none-0', '@m--1-0-afro-0-none-0', '@m-1.5-0-afro-0-none-0', '@m-01-0-afro-0-none-0', '@m-0-0-afro-0-constructor-0', '<b>']) ok('refuses ' + x, !read(x)); process.exitCode = bad ? 1 : 0;
