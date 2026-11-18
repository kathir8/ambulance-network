// Recovery for the supplied generator's Ionic 9 / Angular 22 template incompatibilities.
// Refuses to replace any existing backend or Android project.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { scaffoldService, scaffoldWorker, finish } from '../ambulance-network-scaffold.mjs';
for (const dir of ['backend/accounts-api', 'backend/registry-api', 'backend/coordination-api', 'backend/operations-api', 'backend/coordination-worker', 'apps/public-mobile/android', 'apps/provider-mobile/android']) {
  if (fs.existsSync(dir)) throw new Error(`Refusing to overwrite ${dir}`);
}
function run(command, args, cwd = process.cwd()) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' && ['npm', 'npx'].includes(command) });
  if (result.error || result.status !== 0) throw result.error ?? new Error(`${command} failed`);
}
run('npm', ['run', 'verify:frontend']);
for (const service of [{slug:'accounts-api',name:'Accounts'}, {slug:'registry-api',name:'Registry'}, {slug:'coordination-api',name:'Coordination'}, {slug:'operations-api',name:'Operations'}]) scaffoldService(service);
scaffoldWorker();
run('node', ['tools/verify-backend.mjs']);
for (const name of ['public-mobile', 'provider-mobile']) {
  run('npx', ['cap', 'add', 'android'], `apps/${name}`);
  run('npx', ['cap', 'sync', 'android'], `apps/${name}`);
}
finish();
