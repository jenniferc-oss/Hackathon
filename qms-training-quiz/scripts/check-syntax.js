// Parses every Apps Script file (and the inline script in Index.html) and checks
// that all files together define no duplicate top-level functions.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const dir = path.join(__dirname, '..', 'src');
const seen = {};
let ok = true;
for (const f of fs.readdirSync(dir)) {
  const full = path.join(dir, f);
  let code;
  if (f.endsWith('.js')) code = fs.readFileSync(full, 'utf8');
  else if (f.endsWith('.html')) code = (fs.readFileSync(full, 'utf8').match(/<script>([\s\S]*?)<\/script>/) || [, ''])[1];
  else continue;
  try { new vm.Script(code, { filename: f }); } catch (e) { ok = false; console.error(f + ': ' + e.message); }
  if (f.endsWith('.js')) {
    for (const m of code.matchAll(/^function\s+([A-Za-z0-9_]+)/gm)) {
      if (seen[m[1]]) { ok = false; console.error('Duplicate function ' + m[1] + ' in ' + f + ' and ' + seen[m[1]]); }
      seen[m[1]] = f;
    }
  }
}
console.log(ok ? 'Syntax OK (' + Object.keys(seen).length + ' functions)' : 'Problems found');
process.exit(ok ? 0 : 1);
