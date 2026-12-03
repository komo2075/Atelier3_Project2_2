const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
for (const file of fs.readdirSync(path.join(root,'src')).filter(name=>name.endsWith('.js')).map(name=>'src/'+name)) {
  const filename=path.join(root,file);
  execFileSync(process.execPath, ['--check',filename]);
}
const out = path.join(root, 'dist');
fs.mkdirSync(out, {recursive:true});
for (const name of ['index.html','src','public']) fs.cpSync(path.join(root,name),path.join(out,name),{recursive:true});
console.log('Built dist/ for static hosting. Three.js is served from the local public directory.');
