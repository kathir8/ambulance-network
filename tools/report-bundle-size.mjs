import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
for (const app of ['public-mobile','provider-mobile','admin-web']) {
  const dir=path.join(root,'dist',app,'browser');
  if(!fs.existsSync(dir)) { console.log(`${app}: build missing`); continue; }
  let js=0, css=0, assets=0;
  const walk=(folder)=>{ for(const entry of fs.readdirSync(folder,{withFileTypes:true})) {
    const f=path.join(folder,entry.name);
    if(entry.isDirectory()) walk(f);
    else { const size=fs.statSync(f).size;
      if(entry.name.endsWith('.js')) js+=size;
      else if(entry.name.endsWith('.css')) css+=size;
      else assets+=size;
    }
  }};
  walk(dir);
  console.log(`${app}: JS ${(js/1024).toFixed(1)} KiB + CSS ${(css/1024).toFixed(1)} KiB + other ${(assets/1024).toFixed(1)} KiB (raw build files; NOT mobile transfer/APK size)`);
}
