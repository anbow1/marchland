// Puts the built game (../dist, from `npm run build`) into the shell (desktop/game), to be packed in the exe.
const fs = require('node:fs');
const path = require('node:path');
const { packedVersion } = require('./bundle.cjs');

const from = path.resolve(__dirname, '..', 'dist');
const to = path.join(__dirname, 'game');
if (!fs.existsSync(path.join(from, 'sw.js'))) throw new Error('no built game in dist/: run `npm run build` in the main folder first');
fs.rmSync(to, { recursive: true, force: true });
fs.cpSync(from, to, { recursive: true });
fs.writeFileSync(path.join(to, 'bundle.json'), JSON.stringify({ atMs: Date.now() }));
const packed = packedVersion(to);
if (!packed) throw new Error('dist/sw.js does not list the files of the game (tools/pwa/)');
const missing = Object.keys(packed.files).filter((name) => !fs.existsSync(path.join(to, name)));
if (missing.length > 0) throw new Error(`listed but not built: ${missing.join(', ')}`);
console.log(`packed ${Object.keys(packed.files).length} files of the game`);
