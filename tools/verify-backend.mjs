import path from 'node:path';
import { spawnSync } from 'node:child_process';
const services = ['accounts-api', 'registry-api', 'coordination-api', 'operations-api', 'coordination-worker'];
for (const slug of services) {
  const name = slug.split('-').slice(0,-1).map(s=>s[0].toUpperCase()+s.slice(1)).join('');
  const solution = `Ambulance.${name === 'Coordination' && slug === 'coordination-worker' ? 'Coordination.Worker' : name}.sln`;
  const full=path.join(process.cwd(), 'backend', slug, solution);
  for (const args of [['restore',full], ['build',full,'--no-restore','--configuration','Release'],
    ['test',full,'--no-build','--configuration','Release']]) {
    process.stdout.write(`\n> dotnet ${args.join(' ')}\n`);
    const proc=spawnSync('dotnet',args,{stdio:'inherit',shell:process.platform==='win32'});
    if(proc.status!==0) process.exit(proc.status || 1);
  }
}
console.log('\nBackend compile/unit-test command pipeline completed. No business tests implied.');
