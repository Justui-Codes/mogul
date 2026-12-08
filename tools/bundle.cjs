// Packt die ganze App in EINE Datei (dist/server.js) – praktisch zum Hochladen über die GitHub-Webseite.
// Beim Start entpackt sie sich nach ./app und startet den normalen Server.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const files = {};
const add = (rel) => { files[rel] = fs.readFileSync(path.join(root, rel)).toString('base64'); };
const walk = (rel) => { for (const e of fs.readdirSync(path.join(root, rel), { withFileTypes: true })) { const r = rel + '/' + e.name; e.isDirectory() ? walk(r) : add(r); } };
add('server.js'); add('package.json'); walk('public');
const out = `// Mogul – Ein-Datei-Version (automatisch erzeugt mit tools/bundle.cjs). Start: node server.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'app');
const FILES = ${JSON.stringify(files)};
for (const [rel, b64] of Object.entries(FILES)) {
  const f = path.join(dir, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, Buffer.from(b64, 'base64'));
}
await import(pathToFileURL(path.join(dir, 'server.js')).href);
`;
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/server.js'), out);
fs.writeFileSync(path.join(root, 'dist/package.json'), JSON.stringify({ name: 'mogul', version: '1.0.0', private: true, type: 'module', scripts: { start: 'node server.js' }, engines: { node: '>=18' } }, null, 2) + '\n');
console.log('dist/server.js', (out.length / 1024).toFixed(0) + ' KB,', Object.keys(files).length, 'Dateien');
