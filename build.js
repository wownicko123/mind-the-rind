// Joins src/page.html and src/*.js into one self-contained index.html. No dependencies.
//   node build.js          write index.html
//   node build.js --check  fail if index.html is out of date
const fs = require('fs'), path = require('path');
const at = (...p) => path.join(__dirname, ...p);

const scripts = fs.readdirSync(at('src')).filter(f => /^\d+_.*\.js$/.test(f)).sort()
  .map(f => fs.readFileSync(at('src', f), 'utf8').replace(/\nif \(typeof module !== 'undefined'\)[^\n]*/, '').trim());
const code = "if (window.THREE) {\n'use strict';\n\n" + scripts.join('\n\n') + '\n\n}';
if (code.includes('</script')) throw new Error('A source file contains a closing script tag');
const html = fs.readFileSync(at('src', 'page.html'), 'utf8').replace('/*__GAME__*/', () => code);

const out = at('index.html');
if (process.argv.includes('--check')) {
  const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === html;
  console.log(same ? 'index.html is up to date' : 'index.html is out of date: run "npm run build"');
  process.exit(same ? 0 : 1);
}
fs.writeFileSync(out, html);
console.log(`index.html written, ${Math.round(html.length / 1024)} KB`);
