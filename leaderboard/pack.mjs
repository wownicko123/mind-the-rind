// node pack.mjs : joins src/scores.mjs and Netlify's storage library into the one file that gets uploaded,
// so nothing has to be installed when it goes live. Needs: npm install
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const here = new URL('.', import.meta.url), lib = JSON.parse(readFileSync(new URL('node_modules/@netlify/blobs/package.json', here)));
const r = await build({ stdin: { contents: "export { getStore } from '@netlify/blobs'", resolveDir: here.pathname }, bundle: true, write: false, minify: true, platform: 'node', format: 'iife', globalName: 'Blobs', target: 'node20', legalComments: 'none' });
const src = readFileSync(new URL('src/scores.mjs', here), 'utf8').replace(/^import \{ getStore \} from '@netlify\/blobs';\n/m, () => `\n/* @netlify/blobs ${lib.version}, ${lib.license} licence, packed in */\n${r.outputFiles[0].text.trim()}\nconst { getStore } = Blobs;\n\n`);
if (/from '@netlify|require\(/.test(src)) throw new Error('something is still loaded from outside');
mkdirSync(new URL('netlify/functions/', here), { recursive: true });
writeFileSync(new URL('netlify/functions/scores.mjs', here), src);
console.log(`netlify/functions/scores.mjs written, ${(src.length / 1024).toFixed(0)} KB`);
