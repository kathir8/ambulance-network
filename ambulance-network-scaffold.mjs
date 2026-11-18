#!/usr/bin/env node
/**
 * Ambulance Network P0 scaffold generator, 11 November 2026.
 * Usage: cd <repo-root-containing-docs>; node scaffold.mjs [--dry-run] [--skip-android]
 * Requires compatible Node/npm, .NET 10 SDK and internet for npm/NuGet package installation.
 * Preserves docs/ and refuses to overwrite an existing code scaffold.
 * Project sources: docs/TECHNICAL_IMPLEMENTATION_PLAN.md §3 / PRD.md / Workflow.md.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const dryRun = process.argv.includes('--dry-run');
const skipAndroid = process.argv.includes('--skip-android');
const argsAllowed = new Set(['--dry-run','--skip-android']);
for (const arg of process.argv.slice(2)) if (!argsAllowed.has(arg)) throw new Error(`Unknown flag: ${arg}`);

function assert(condition, message) { if (!condition) throw new Error(message); }
function exists(rel) { return fs.existsSync(path.join(root, rel)); }
function write(rel, text) {
  const target = path.join(root, rel);
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(target, text.replaceAll('\r\n','\n'), 'utf8');
}
function run(bin, args, cwd=root) {
  process.stdout.write(`\n> ${bin} ${args.join(' ')}\n`);
  if (dryRun) return;
  const useShell = process.platform === 'win32' && (bin === 'npm' || bin === 'npx');
  const proc = spawnSync(bin, args, {cwd, env:process.env, stdio:'inherit', shell:useShell});
  if (proc.error) throw new Error(`Cannot run ${bin}: ${proc.error.message}`);
  if (proc.status !== 0) throw new Error(`${bin} exited with code ${proc.status} (scaffold incomplete; do not rerun over generated files).`);
}
function capture(bin,args) {
  const p=spawnSync(bin,args,{cwd:root, encoding:'utf8',shell:process.platform==='win32' && (bin==='npm' || bin==='npx')});
  if(p.error || p.status!==0) throw new Error(`Install/verify ${bin} and retry. ${p.error?.message ?? p.stderr ?? ''}`);
  return p.stdout.trim();
}
function validNode(s) {
  const [major,minor,patch]=s.replace(/^v/,'').split('.').map(Number);
  return (major===22 && (minor>22 || (minor===22 && patch>=3))) ||
    (major===24 && (minor>15 || (minor===15 && patch>=0))) || major===26;
}
function sdk10() {
  const versions = capture('dotnet',['--list-sdks']).split(/\r?\n/)
    .map(s => s.match(/^(10\.0\.\d+)\s/)).filter(Boolean).map(m => m[1]);
  assert(versions.length>0, 'Install a .NET 10 SDK. Only .NET 11 installed is insufficient for this scaffold.');
  return versions.sort((a,b)=>Number(a.split('.')[2])-Number(b.split('.')[2])).at(-1);
}
function addToGitignore() {
  const target=path.join(root,'.gitignore');
  fs.appendFileSync(target, `\n# Ambulance Network generated / secrets\n**/.env\n**/.env.*\n!**/.env.example\n**/bin/\n**/obj/\n**/TestResults/\n**/.vs/\n*.user\n*.suo\n**/local.properties\n**/*.keystore\n**/*.jks\n**/signing-config.json\n`, 'utf8');
}
function configureWorkspace() {
  const angular=JSON.parse(fs.readFileSync(path.join(root,'angular.json'),'utf8'));
  for(const app of ['public-mobile','provider-mobile','admin-web']) {
    write(`apps/${app}/src/main.ts`, `import { bootstrapApplication } from '@angular/platform-browser';\nimport { appConfig } from './app/app.config';\nimport { AppComponent } from './app/app.component';\nbootstrapApplication(AppComponent, appConfig).catch(console.error);\n`);
    const project=angular.projects[app];
    assert(project, `Missing Angular application ${app}`);
    const target=(project.architect ?? project.targets).build;
    target.options.outputPath={base:`dist/${app}`,browser:'browser'};
    if(app==='admin-web') {
      target.options.styles=[`apps/${app}/src/styles.scss`];
    } else {
      target.options.styles=[
        'node_modules/@ionic/angular/css/core.css',
        'node_modules/@ionic/angular/css/normalize.css',
        'node_modules/@ionic/angular/css/structure.css',
        'node_modules/@ionic/angular/css/typography.css',
        `apps/${app}/src/styles.scss`,
      ];
    }
  }
  write('angular.json', JSON.stringify(angular,null,2)+'\n');
  const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
  pkg.private=true;
  pkg.workspaces=['apps/public-mobile','apps/provider-mobile'];
  pkg.scripts={...pkg.scripts,
    'build:ui':'ng build ui-core && ng build ui-mobile && ng build ui-web',
    'build:public':'ng build public-mobile --configuration production',
    'build:provider':'ng build provider-mobile --configuration production',
    'build:admin':'ng build admin-web --configuration production',
    'verify:frontend':'npm run build:ui && npm run build:public && npm run build:provider && npm run build:admin',
    'verify:backend':'node tools/verify-backend.mjs',
    'report:bundle-size':'node tools/report-bundle-size.mjs',
    'start:public':'ng serve public-mobile --port 4200',
    'start:provider':'ng serve provider-mobile --port 4201',
    'start:admin':'ng serve admin-web --port 4202',
  };
  write('package.json', JSON.stringify(pkg,null,2)+'\n');
}
function dotnetProject(service, layer) {
  return `src/Ambulance.${service}.${layer}/Ambulance.${service}.${layer}.csproj`;
}
function scaffoldService({slug, name}) {
  const base=path.join(root,'backend',slug);
  const solution=`Ambulance.${name}.sln`;
  fs.mkdirSync(base,{recursive:true});
  run('dotnet',['new','sln','--name',`Ambulance.${name}`,'--format','sln'],base);
  for(const layer of ['Api','Application','Domain','Infrastructure']) {
    const dir=`src/Ambulance.${name}.${layer}`;
    run('dotnet',['new',layer==='Api'?'webapi':'classlib','--name',`Ambulance.${name}.${layer}`,'--output',dir,'--framework','net10.0','--no-restore'],base);
  }
  run('dotnet',['new','xunit','--name',`Ambulance.${name}.UnitTests`,'--output',`tests/Ambulance.${name}.UnitTests`,'--framework','net10.0','--no-restore'],base);
  for (const layer of ['Api','Application','Domain','Infrastructure']) {
    run('dotnet',['sln',solution,'add',dotnetProject(name,layer)],base);
  }
  const testPath=`tests/Ambulance.${name}.UnitTests/Ambulance.${name}.UnitTests.csproj`;
  run('dotnet',['sln',solution,'add',testPath],base);
  function ref(target,dep) {run('dotnet',['add',dotnetProject(name,target),'reference',dotnetProject(name,dep)],base);}
  ref('Application','Domain'); ref('Infrastructure','Application'); ref('Infrastructure','Domain');
  ref('Api','Application'); ref('Api','Infrastructure');
  run('dotnet',['add',testPath,'reference',dotnetProject(name,'Domain')],base);
  const apiDir=path.join(base,`src/Ambulance.${name}.Api`);
  fs.writeFileSync(path.join(apiDir,'Program.cs'), `var builder = WebApplication.CreateBuilder(args);\n`+
    `builder.Services.AddProblemDetails();\n`+
    `var app = builder.Build();\n`+
    `app.UseExceptionHandler();\n`+
    `app.MapGet("/health/live", () => Results.Ok(new { status = "alive", service = "${name}" }));\n`+
    `// No booking/auth/GPS/verification endpoints are implemented by this scaffold.\n`+
    `app.Run();\npublic partial class Program { }\n`);
  const appPorts = {Accounts:5101,Registry:5102,Coordination:5103,Operations:5104};
  const launch = {profiles:{http:{commandName:'Project',dotnetRunMessages:true,launchBrowser:false,
    applicationUrl:`http://localhost:${appPorts[name]}`,
    environmentVariables:{ASPNETCORE_ENVIRONMENT:'Development'}}}};
  const propsDir=path.join(apiDir,'Properties');
  fs.mkdirSync(propsDir,{recursive:true});
  fs.writeFileSync(path.join(propsDir,'launchSettings.json'),JSON.stringify(launch,null,2)+'\n');
  for(const layer of ['Domain','Application','Infrastructure']) {
    const layerDir=path.join(base,`src/Ambulance.${name}.${layer}`);
    const defaultClass=path.join(layerDir,'Class1.cs');
    if(fs.existsSync(defaultClass)) fs.rmSync(defaultClass);
    fs.writeFileSync(path.join(layerDir,'AssemblyMarker.cs'),
      `namespace Ambulance.${name}.${layer};\npublic static class AssemblyMarker { }\n`);
  }
  if(name==='Registry'||name==='Coordination') {
    run('dotnet',['add',dotnetProject(name,'Infrastructure'),'package','Npgsql.EntityFrameworkCore.PostgreSQL','--version','10.0.3','--no-restore'],base);
    run('dotnet',['add',dotnetProject(name,'Infrastructure'),'package','Npgsql.EntityFrameworkCore.PostgreSQL.NetTopologySuite','--version','10.0.3','--no-restore'],base);
  } else {
    run('dotnet',['add',dotnetProject(name,'Infrastructure'),'package','Npgsql.EntityFrameworkCore.PostgreSQL','--version','10.0.3','--no-restore'],base);
  }
}
function scaffoldWorker() {
  const base=path.join(root,'backend','coordination-worker');
  fs.mkdirSync(base,{recursive:true});
  run('dotnet',['new','sln','--name','Ambulance.Coordination.Worker','--format','sln'],base);
  run('dotnet',['new','worker','--name','Ambulance.Coordination.Worker','--output','src/Ambulance.Coordination.Worker','--framework','net10.0','--no-restore'],base);
  const worker='src/Ambulance.Coordination.Worker/Ambulance.Coordination.Worker.csproj';
  run('dotnet',['sln','Ambulance.Coordination.Worker.sln','add',worker],base);
  const dependency=path.join(root,'backend','coordination-api','src','Ambulance.Coordination.Application','Ambulance.Coordination.Application.csproj');
  run('dotnet',['add',worker,'reference',dependency],base);
  const file=path.join(base,'src','Ambulance.Coordination.Worker','Worker.cs');
  fs.writeFileSync(file, `namespace Ambulance.Coordination.Worker;\n`+
    `public sealed class Worker(ILogger<Worker> logger) : BackgroundService\n{\n`+
    `  protected override async Task ExecuteAsync(CancellationToken stoppingToken)\n  {\n`+
    `    logger.LogInformation("Worker scaffold started; outbox processing NOT implemented.");\n`+
    `    try { await Task.Delay(Timeout.InfiniteTimeSpan, stoppingToken); }\n`+
    `    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }\n`+
    `  }\n}\n`);
}
function cleanupGeneratedWelcome() {
  for (const app of ['public-mobile','provider-mobile','admin-web']) {
    for(const f of ['app.component.html','app.component.scss']) {
      const target=path.join(root,`apps/${app}/src/app/${f}`);
      if (fs.existsSync(target)) fs.rmSync(target);
    }
  }
}
function writeTemplates() {
  for (const [file,content] of Object.entries(TEMPLATE_FILES)) write(file,content);
}
function finish() {
  const git=spawnSync('git',['--version'],{encoding:'utf8',shell:false});
  if(git.status===0 && !exists('.git')) run('git',['init','-b','main']);
  console.log('\nSCAFFOLD GENERATED (not application feature-complete).');
  console.log('Docs were preserved. Review README.md and run only synthetic/test data.');
  console.log('Native Android needs Android Studio build and physical-device verification.');
  console.log('No EF migrations, price engine, booking matching, OTP, or GPS implementation exists yet.');
}

const TEMPLATE_FILES = {
  ".editorconfig": "root = true\n[*]\ncharset = utf-8\nend_of_line = lf\ninsert_final_newline = true\nindent_style = space\nindent_size = 2\ntrim_trailing_whitespace = true\n[*.{cs,csproj,props,targets}]\nindent_size = 4\n[*.md]\ntrim_trailing_whitespace = false\n",
  ".gitattributes": "* text=auto\n*.sh text eol=lf\n*.mjs text eol=lf\n*.ts text eol=lf\n*.scss text eol=lf\n*.cs text eol=lf\n*.json text eol=lf\n*.yml text eol=lf\n*.yaml text eol=lf\n",
  "README.md": "# Ambulance Network — P0 Engineering Scaffold (native local development)\n\n**This is an engineering scaffold, not an operating ambulance marketplace.**\nThree Angular applications, four ASP.NET Core API shells, one idle S3 worker,\nshared UI foundation, and build checks are generated. No booking, fare,\nverification, dispatch, GPS, or real EF migrations exist yet.\n\n## Existing docs and business rules\n\n`docs/` is the authoritative documentation source. The generator does not overwrite it.\nThe pricing policy is in `docs/PRD.md` §10.2A. Tracker statuses are not changed.\n\n## Requirements\n\n- Node 24.15+ or a documented compatible release; npm and Git\n- .NET SDK 10.x\n- Installed native PostgreSQL server; verify/install compatible PostGIS separately\n- Android Studio and JDK/SDK for Android testing\n\n## From project root\n\n```powershell\nnpm ci\nnpm run verify:frontend\nnpm run verify:backend\nnpm run start:public\nnpm run start:provider\nnpm run start:admin\n```\n\nFrontends serve on ports 4200/4201/4202 (separate terminals).\nFor debugging APIs and worker, run each command in a separate terminal:\n\n```powershell\ndotnet run --project backend/accounts-api/src/Ambulance.Accounts.Api\ndotnet run --project backend/registry-api/src/Ambulance.Registry.Api\ndotnet run --project backend/coordination-api/src/Ambulance.Coordination.Api\ndotnet run --project backend/operations-api/src/Ambulance.Operations.Api\ndotnet run --project backend/coordination-worker/src/Ambulance.Coordination.Worker\n```\n\n**Native database setup is opt-in and manual.** See `infrastructure/database/README.md`\nfor a collision check, password prompts, and a safe initialization script.\nNo generator command creates, drops or modifies any database.\n\n## Native mobile\n\nEach mobile application has a separate Capacitor Android project. Use Android Studio\nfor actual builds/device validation. Keep signing secrets/keystores outside Git.\n\n## Status and release\n\n`/health/live` checks process liveness only. OpenAPI schema implementations,\nEF migrations, pricing, booking, OTP, real GPS and regulatory verification remain pending.\nRun synthetic test data only; no production/private emergency dispatch is authorised.\nFor eventual staging/production, publish each .NET service independently and use an\nOS process manager, secure TLS entry, separate DB credentials, backups and privacy safeguards.\n",
  "Directory.Build.props": "<Project>\n  <PropertyGroup>\n    <Nullable>enable</Nullable>\n    <ImplicitUsings>enable</ImplicitUsings>\n    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>\n    <EnforceCodeStyleInBuild>true</EnforceCodeStyleInBuild>\n  </PropertyGroup>\n</Project>\n",
  "contracts/README.md": "# Machine-readable API contracts (future implementation)\n\n`docs/API_CONTRACTS.md` is the current proposal and remains the single source for the\nhuman-readable contract. This folder will contain validated OpenAPI 3.1 service schemas and\nversioned events once contract implementation is reviewed. **No placeholder schema is to be\nmistaken for an implemented endpoint.**\n",
  "tests/README.md": "Shared contract, concurrency, security, performance, E2E and weak-network test suites\nwill be added in their owning feature tasks. Initial scaffold builds are NOT system tests.\n",
  "tools/report-bundle-size.mjs": "import fs from 'node:fs';\nimport path from 'node:path';\nconst root=process.cwd();\nfor (const app of ['public-mobile','provider-mobile','admin-web']) {\n  const dir=path.join(root,'dist',app,'browser');\n  if(!fs.existsSync(dir)) { console.log(`${app}: build missing`); continue; }\n  let js=0, css=0, assets=0;\n  const walk=(folder)=>{ for(const entry of fs.readdirSync(folder,{withFileTypes:true})) {\n    const f=path.join(folder,entry.name);\n    if(entry.isDirectory()) walk(f);\n    else { const size=fs.statSync(f).size;\n      if(entry.name.endsWith('.js')) js+=size;\n      else if(entry.name.endsWith('.css')) css+=size;\n      else assets+=size;\n    }\n  }};\n  walk(dir);\n  console.log(`${app}: JS ${(js/1024).toFixed(1)} KiB + CSS ${(css/1024).toFixed(1)} KiB + other ${(assets/1024).toFixed(1)} KiB (raw build files; NOT mobile transfer/APK size)`);\n}\n",
  "tools/verify-backend.mjs": "import path from 'node:path';\nimport { spawnSync } from 'node:child_process';\nconst services = ['accounts-api', 'registry-api', 'coordination-api', 'operations-api', 'coordination-worker'];\nfor (const slug of services) {\n  const name = slug.split('-').slice(0,-1).map(s=>s[0].toUpperCase()+s.slice(1)).join('');\n  const solution = `Ambulance.${name === 'Coordination' && slug === 'coordination-worker' ? 'Coordination.Worker' : name}.sln`;\n  const full=path.join(process.cwd(), 'backend', slug, solution);\n  for (const args of [['restore',full], ['build',full,'--no-restore','--configuration','Release'],\n    ['test',full,'--no-build','--configuration','Release']]) {\n    process.stdout.write(`\\n> dotnet ${args.join(' ')}\\n`);\n    const proc=spawnSync('dotnet',args,{stdio:'inherit',shell:process.platform==='win32'});\n    if(proc.status!==0) process.exit(proc.status || 1);\n  }\n}\nconsole.log('\\nBackend compile/unit-test command pipeline completed. No business tests implied.');\n",
  "infrastructure/database/README.md": "# Native PostgreSQL + PostGIS (local development)\n\nUse your **existing PostgreSQL installation** on Windows. Keep your other projects'\ndatabases intact. The new Ambulance Network project needs four separate logical DBs:\n`accounts_db`, `registry_db`, `coordination_db`, and `operations_db`.\n\n## Safe setup\n\n1. Back up your current unrelated project database before making administrator changes.\n2. Make sure your PostgreSQL server is running. Confirm `psql --version`,\n   `psql -h localhost -U postgres -d postgres -c \"SELECT version();\"`.\n   If `psql` is not on PATH, use the `bin/psql.exe` in your PostgreSQL installation.\n3. Inspect existing database/role names using the read-only SQL queries below.\n4. Verify the native PostGIS extension is **installed on the server**. If not,\n   install a version compatible with your existing PostgreSQL version before proceeding.\n5. After confirming no name conflicts, invoke `psql` interactively as an authorised\n   local admin to execute `infrastructure/database/setup-local.sql`.\n   This script **refuses to proceed** if any of its four DB names or role names exist.\n   It requests each new application role password interactively; no passwords are\n   committed to your repository. Keep credentials in a local secret store/user-secrets.\n6. Verify access and extensions, then implement service-owned EF Core migrations later.\n   No schema, test data, application credentials or migrations are created automatically\n   by the scaffold generator.\n\n```powershell\n# Read-only checks: inspect before initialising\npsql -h localhost -U postgres -d postgres -c \"SELECT datname FROM pg_database WHERE datname IN ('accounts_db','registry_db','coordination_db','operations_db');\"\npsql -h localhost -U postgres -d postgres -c \"SELECT name, default_version FROM pg_available_extensions WHERE name IN ('postgis','btree_gist');\"\n\n# Only after review; asks for new passwords, never drops any database\npsql -h localhost -U postgres -d postgres -f infrastructure/database/setup-local.sql\n\n# Verify extensions (when setup succeeds)\npsql -h localhost -U postgres -d registry_db -c \"SELECT extname FROM pg_extension WHERE extname = 'postgis';\"\npsql -h localhost -U postgres -d coordination_db -c \"SELECT extname FROM pg_extension WHERE extname IN ('postgis','btree_gist');\"\n```\n\n**No destructive commands** belong in this setup. If an expected database or role\nalready exists, stop and review manually. Do not rename/remove another project's database.\nLocal development and production require separately reviewed credentials, DB access,\nbackup and migration permissions. The simple dev owner roles below are not production grants.\n",
  "infrastructure/database/setup-local.sql": "-- Opt-in native Windows PostgreSQL bootstrap. Must run as PostgreSQL administrator.\n-- Does NOT modify pre-existing databases. This is NOT an EF Core migration.\n\\set ON_ERROR_STOP on\nDO $safe_check$\nBEGIN\n  IF EXISTS (SELECT 1 FROM pg_database\n       WHERE datname IN ('accounts_db','registry_db','coordination_db','operations_db'))\n     OR EXISTS (SELECT 1 FROM pg_roles\n       WHERE rolname IN ('an_accounts_app','an_registry_app','an_coordination_app','an_operations_app'))\n  THEN\n    RAISE EXCEPTION 'Project DB/role name already exists. Refusing to modify existing resources.';\n  END IF;\nEND\n$safe_check$;\n\nCREATE ROLE an_accounts_app LOGIN;\n\\password an_accounts_app\nCREATE ROLE an_registry_app LOGIN;\n\\password an_registry_app\nCREATE ROLE an_coordination_app LOGIN;\n\\password an_coordination_app\nCREATE ROLE an_operations_app LOGIN;\n\\password an_operations_app\n\nCREATE DATABASE accounts_db OWNER an_accounts_app;\nCREATE DATABASE registry_db OWNER an_registry_app;\nCREATE DATABASE coordination_db OWNER an_coordination_app;\nCREATE DATABASE operations_db OWNER an_operations_app;\n\n-- Requires native PostGIS installed on the server, not just the SQL scripts.\n\\connect registry_db\nCREATE EXTENSION IF NOT EXISTS postgis;\n\\connect coordination_db\nCREATE EXTENSION IF NOT EXISTS postgis;\nCREATE EXTENSION IF NOT EXISTS btree_gist;\n",
  "apps/public-mobile/capacitor.config.ts": "import type { CapacitorConfig } from '@capacitor/cli';\nconst config: CapacitorConfig = {\n  appId: 'in.ambulancenetwork.requester',\n  appName: 'Ambulance Network Public',\n  webDir: '../../dist/public-mobile/browser',\n};\nexport default config;\n",
  "apps/public-mobile/package.json": "{\n  \"name\": \"@ambulance/public-mobile\",\n  \"version\": \"0.0.0\",\n  \"private\": true\n}\n",
  "apps/provider-mobile/capacitor.config.ts": "import type { CapacitorConfig } from '@capacitor/cli';\nconst config: CapacitorConfig = {\n  appId: 'in.ambulancenetwork.providerapp',\n  appName: 'Ambulance Network Provider',\n  webDir: '../../dist/provider-mobile/browser',\n};\nexport default config;\n",
  "apps/provider-mobile/package.json": "{\n  \"name\": \"@ambulance/provider-mobile\",\n  \"version\": \"0.0.0\",\n  \"private\": true\n}\n",
  "apps/admin-web/src/styles.scss": "@use '../../../libs/design-tokens/tokens';\n",
  "apps/admin-web/src/app/app.component.spec.ts": "import { TestBed } from '@angular/core/testing';\nimport { provideRouter } from '@angular/router';\nimport { AppComponent } from './app.component';\n\ndescribe('admin application shell', () => {\n  it('creates the root', async () => {\n    await TestBed.configureTestingModule({imports: [AppComponent], providers: [provideRouter([])]}).compileComponents();\n    expect(TestBed.createComponent(AppComponent).componentInstance).toBeTruthy();\n  });\n});\n",
  "apps/admin-web/src/app/app.routes.ts": "import { Routes } from '@angular/router';\nexport const routes: Routes = [\n  {path:'', loadComponent:()=>import('./pages/scaffold-home.page').then(m=>m.ScaffoldHomePage)},\n  {path:'**',redirectTo:''},\n];\n",
  "apps/admin-web/src/app/app.component.ts": "import { ChangeDetectionStrategy, Component } from '@angular/core';\nimport { RouterOutlet } from '@angular/router';\n@Component({selector:'app-root', standalone:true, imports:[RouterOutlet],\n  template:'<router-outlet />', changeDetection:ChangeDetectionStrategy.OnPush})\nexport class AppComponent {}\n",
  "apps/admin-web/src/app/pages/scaffold-home.page.ts": "import { ChangeDetectionStrategy, Component } from '@angular/core';\nimport { AnButtonComponent, AnInputComponent } from 'ui-core';\n@Component({\n  standalone:true, imports:[AnButtonComponent,AnInputComponent],\n  template:`<main class=\"scaffold\"><h1>Ambulance Network — Admin scaffold</h1>\n    <p>Engineering UI foundations only. Not an authenticated operations console.</p>\n    <section aria-labelledby=\"controls\"><h2 id=\"controls\">Themed shared controls (sample)</h2>\n      <an-input label=\"Sample field\" placeholder=\"UI only\" />\n      <an-button type=\"button\" (click)=\"toggleNote()\">Toggle example</an-button>\n      @if (showNote) { <p>Control wired. Business permissions belong to the backend.</p> }\n    </section>\n  </main>`,\n  styles:[`.scaffold{max-width:700px;margin:3rem auto;padding:1rem;}\n    section{padding:1.5rem;border:1px solid var(--an-border);border-radius:16px;background:white;}\n    an-input{margin-bottom:1rem;} `],\n  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class ScaffoldHomePage { showNote=false; toggleNote():void {this.showNote=!this.showNote;} }\n",
  "apps/provider-mobile/src/styles.scss": "@use '../../../libs/design-tokens/tokens';\n/* Minimal reset for Ionic hosting; no provider SDK/map loaded at startup. */\nhtml, body { min-height: 100%; }\n",
  "apps/provider-mobile/src/app/app.component.spec.ts": "import { TestBed } from '@angular/core/testing';\nimport { provideRouter } from '@angular/router';\nimport { provideIonicAngular } from '@ionic/angular';\nimport { AppComponent } from './app.component';\n\ndescribe('mobile application shell', () => {\n  it('creates the root', async () => {\n    await TestBed.configureTestingModule({\n      imports: [AppComponent], providers: [provideRouter([]), provideIonicAngular()],\n    }).compileComponents();\n    expect(TestBed.createComponent(AppComponent).componentInstance).toBeTruthy();\n  });\n});\n",
  "apps/provider-mobile/src/app/app.routes.ts": "import { Routes } from '@angular/router';\nexport const routes: Routes = [\n  { path: '', loadComponent: () => import('./pages/scaffold-home.page').then(m => m.ScaffoldHomePage) },\n  { path: '**', redirectTo: '' },\n];\n",
  "apps/provider-mobile/src/app/app.config.ts": "import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';\nimport { provideRouter } from '@angular/router';\nimport { provideIonicAngular } from '@ionic/angular';\nimport { routes } from './app.routes';\nexport const appConfig: ApplicationConfig = {\n  providers: [provideBrowserGlobalErrorListeners(), provideIonicAngular(), provideRouter(routes)],\n};\n",
  "apps/provider-mobile/src/app/app.component.ts": "import { ChangeDetectionStrategy, Component } from '@angular/core';\nimport { IonApp, IonRouterOutlet } from '@ionic/angular';\n@Component({\n  selector: 'app-root', standalone: true, imports: [IonApp, IonRouterOutlet],\n  template: '<ion-app><ion-router-outlet /></ion-app>',\n  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AppComponent {}\n",
  "apps/provider-mobile/src/app/pages/scaffold-home.page.ts": "import { ChangeDetectionStrategy, Component } from '@angular/core';\nimport { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';\n@Component({\n  standalone: true, imports: [IonContent, IonHeader, IonTitle, IonToolbar],\n  template: `\n    <ion-header><ion-toolbar><ion-title>Ambulance Network Provider</ion-title></ion-toolbar></ion-header>\n    <ion-content><main class=\"scaffold\">\n      <h1>Provider mobile scaffold</h1>\n      <p>Engineering shell only. No provider is logged in, verified, ready, or assigned.</p>\n      <p>PRO-01 role authentication, fleet controls and GPS are separate implementation tasks.</p>\n    </main></ion-content>\n  `,\n  styles: [`.scaffold { max-width: 38rem; margin: 2rem auto; padding: 1rem; }`],\n  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class ScaffoldHomePage {}\n",
  "apps/public-mobile/src/styles.scss": "@use '../../../libs/design-tokens/tokens';\n/* Minimal reset for Ionic hosting; no provider SDK/map loaded at startup. */\nhtml, body { min-height: 100%; }\n",
  "apps/public-mobile/src/app/app.component.spec.ts": "import { TestBed } from '@angular/core/testing';\nimport { provideRouter } from '@angular/router';\nimport { provideIonicAngular } from '@ionic/angular';\nimport { AppComponent } from './app.component';\n\ndescribe('mobile application shell', () => {\n  it('creates the root', async () => {\n    await TestBed.configureTestingModule({\n      imports: [AppComponent], providers: [provideRouter([]), provideIonicAngular()],\n    }).compileComponents();\n    expect(TestBed.createComponent(AppComponent).componentInstance).toBeTruthy();\n  });\n});\n",
  "apps/public-mobile/src/app/app.routes.ts": "import { Routes } from '@angular/router';\nexport const routes: Routes = [\n  { path: '', loadComponent: () => import('./pages/scaffold-home.page').then(m => m.ScaffoldHomePage) },\n  { path: '**', redirectTo: '' },\n];\n",
  "apps/public-mobile/src/app/app.config.ts": "import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';\nimport { provideRouter } from '@angular/router';\nimport { provideIonicAngular } from '@ionic/angular';\nimport { routes } from './app.routes';\nexport const appConfig: ApplicationConfig = {\n  providers: [provideBrowserGlobalErrorListeners(), provideIonicAngular(), provideRouter(routes)],\n};\n",
  "apps/public-mobile/src/app/app.component.ts": "import { ChangeDetectionStrategy, Component } from '@angular/core';\nimport { IonApp, IonRouterOutlet } from '@ionic/angular';\n@Component({\n  selector: 'app-root', standalone: true, imports: [IonApp, IonRouterOutlet],\n  template: '<ion-app><ion-router-outlet /></ion-app>',\n  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AppComponent {}\n",
  "apps/public-mobile/src/app/pages/scaffold-home.page.ts": "import { ChangeDetectionStrategy, Component } from '@angular/core';\nimport { IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular';\n@Component({\n  standalone: true, imports: [IonContent, IonHeader, IonTitle, IonToolbar],\n  template: `\n    <ion-header><ion-toolbar><ion-title>Ambulance Network</ion-title></ion-toolbar></ion-header>\n    <ion-content>\n      <main class=\"scaffold\">\n        <h1>Public mobile scaffold</h1>\n        <p>Engineering shell only. Approved PUB-02 and PUB-03 designs will be implemented separately.</p>\n        <a class=\"emergency\" href=\"tel:112\" aria-label=\"Open phone dialler for 112\">Call 112</a>\n        <p class=\"note\">Opens the native dialler. This is not a government ambulance booking.</p>\n      </main>\n    </ion-content>\n  `,\n  styles: [`.scaffold { max-width: 38rem; margin: 2rem auto; padding: 1rem; }\n    .emergency { display: inline-flex; min-height: 48px; align-items: center; padding: .8rem 1rem;\n      background: var(--an-emergency); color: white; text-decoration: none; border-radius: 12px; }\n    .note { font-size: .9rem; color: var(--an-text-muted); }`],\n  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class ScaffoldHomePage {}\n",
  ".github/workflows/frontend.yml": "name: frontend-build\non:\n  pull_request:\n    paths: ['apps/**', 'libs/**', 'package*.json', 'angular.json', 'tsconfig*.json', '.github/workflows/frontend.yml']\n  push:\n    branches: [main]\n    paths: ['apps/**', 'libs/**', 'package*.json', 'angular.json', 'tsconfig*.json', '.github/workflows/frontend.yml']\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-node@v4\n        with:\n          node-version: '24'\n          cache: npm\n      - run: npm ci\n      - run: npm run verify:frontend\n",
  ".github/workflows/backend.yml": "name: backend-build\non:\n  pull_request:\n    paths: ['backend/**', 'Directory.Build.props', 'global.json', '.github/workflows/backend.yml']\n  push:\n    branches: [main]\n    paths: ['backend/**', 'Directory.Build.props', 'global.json', '.github/workflows/backend.yml']\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/setup-dotnet@v4\n        with:\n          dotnet-version: '10.0.x'\n      - name: Restore and verify\n        shell: bash\n        run: |\n          set -euo pipefail\n          for solution in backend/*/*.sln; do\n            dotnet restore \"$solution\"\n            dotnet build \"$solution\" --no-restore --configuration Release\n            dotnet test \"$solution\" --no-build --configuration Release\n          done\n",
  "libs/api-transport/README.md": "Authenticated transport and idempotency/reconciliation helpers are not implemented yet.\nNever auto-retry a booking creation using a new idempotency key.\n",
  "libs/api-clients/README.md": "Generated clients will be built from reviewed `contracts/*.openapi.yaml`. Never hand-copy\nbackend DTOs into the mobile apps. Generated output must be reproducible and reviewed.\n",
  "libs/testing/README.md": "Reusable UI fixtures and accessibility helpers will be added with actual tests.\n",
  "libs/i18n/README.md": "English and Tamil critical copy will be bundled locally. Offline 112 access must not depend\non downloading translations. Approved translations are separate tracked work.\n",
  "libs/design-tokens/_tokens.scss": "/* Ambulance Network brand foundation. Supporting tokens are provisional. */\n:root {\n  --an-primary: #057e83;\n  --an-navy: #10263b;\n  --an-emergency: #c93434;\n  --an-surface: #ffffff;\n  --an-bg: #f7fafb;\n  --an-border: #dce6ea;\n  --an-text-muted: #4e6470;\n  --an-radius: 12px;\n  --an-focus-ring: 0 0 0 3px rgba(5, 126, 131, 0.25);\n  --an-font: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;\n  color-scheme: light;\n  font-family: var(--an-font);\n  color: var(--an-navy);\n  background: var(--an-bg);\n}\n* { box-sizing: border-box; }\nbody { margin: 0; font-family: var(--an-font); }\nbutton, input, select, textarea { font: inherit; }\n:focus-visible { outline: 3px solid var(--an-primary); outline-offset: 2px; }\n:root {\n  --ion-color-primary: #057e83;\n  --ion-color-primary-rgb: 5,126,131;\n  --ion-color-primary-contrast: #ffffff;\n  --ion-color-primary-contrast-rgb: 255,255,255;\n  --ion-color-primary-shade: #046f73;\n  --ion-color-primary-tint: #1e8b8e;\n  --ion-font-family: var(--an-font);\n}\n",
  "libs/ui-booking/README.md": "Shared view-only booking widgets belong here after UI sign-off. No authoritative booking,\nclinical, tariff or resource-assignment business rules in frontend libraries.\n",
  "libs/ui-core/src/public-api.ts": "export * from './lib/controls/an-button.component';\nexport * from './lib/controls/an-input.component';\nexport * from './lib/controls/an-textarea.component';\nexport * from './lib/controls/an-select.component';\nexport * from './lib/controls/an-checkbox.component';\nexport * from './lib/controls/an-radio-group.component';\n",
  "libs/ui-core/src/lib/controls/an-checkbox.component.ts": "import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';\nimport { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';\n@Component({\n  selector: 'an-checkbox', standalone: true,\n  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnCheckboxComponent), multi: true }],\n  template: `<label><input type=\"checkbox\" [checked]=\"checked\" [disabled]=\"disabled\"\n    (change)=\"changed($event)\" (blur)=\"onTouched()\" /><span>{{ label }}</span></label>`,\n  styles: [`\n    label { display: inline-flex; min-height: 44px; align-items: center; gap: .6rem; cursor: pointer; }\n    input { height: 20px; width: 20px; accent-color: var(--an-primary); }\n  `], changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AnCheckboxComponent implements ControlValueAccessor {\n  @Input({ required: true }) label!: string;\n  checked = false;\n  disabled = false;\n  private readonly cdr = inject(ChangeDetectorRef);\n  onChange: (value: boolean) => void = () => {};\n  onTouched: () => void = () => {};\n  writeValue(value: boolean | null): void { this.checked = Boolean(value); this.cdr.markForCheck(); }\n  registerOnChange(fn: (value: boolean) => void): void { this.onChange = fn; }\n  registerOnTouched(fn: () => void): void { this.onTouched = fn; }\n  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }\n  changed(event: Event): void { this.checked = (event.target as HTMLInputElement).checked; this.onChange(this.checked); }\n}\n",
  "libs/ui-core/src/lib/controls/an-select.component.ts": "import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';\nimport { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';\nexport interface AnOption { readonly label: string; readonly value: string; }\nlet nextSelectId = 0;\n@Component({\n  selector: 'an-select', standalone: true,\n  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnSelectComponent), multi: true }],\n  template: `\n    <label [for]=\"id\">{{ label }}</label>\n    <select [id]=\"id\" [value]=\"value\" [disabled]=\"disabled\"\n      (change)=\"selectionChanged($event)\" (blur)=\"onTouched()\">\n      <option value=\"\">{{ placeholder }}</option>\n      @for (option of options; track option.value) { <option [value]=\"option.value\">{{ option.label }}</option> }\n    </select>\n  `,\n  styles: [`\n    :host { display: block; }\n    label { display: block; margin-bottom: .4rem; font-weight: 600; }\n    select { display: block; width: 100%; min-height: 48px; padding: .65rem;\n      border: 1px solid var(--an-border); background: white; color: var(--an-navy); border-radius: 8px; }\n    select:focus-visible { outline: none; border-color: var(--an-primary); box-shadow: var(--an-focus-ring); }\n  `], changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AnSelectComponent implements ControlValueAccessor {\n  @Input({ required: true }) label!: string;\n  @Input() placeholder = 'Select';\n  @Input() options: readonly AnOption[] = [];\n  readonly id = `an-select-${++nextSelectId}`;\n  value = '';\n  disabled = false;\n  private readonly cdr = inject(ChangeDetectorRef);\n  onChange: (value: string) => void = () => {};\n  onTouched: () => void = () => {};\n  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }\n  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }\n  registerOnTouched(fn: () => void): void { this.onTouched = fn; }\n  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }\n  selectionChanged(event: Event): void { const control = event.target as HTMLSelectElement;\n    this.value = control.value; this.onChange(this.value); }\n}\n",
  "libs/ui-core/src/lib/controls/an-input.component.ts": "import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';\nimport { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';\nlet nextInputId = 0;\n@Component({\n  selector: 'an-input', standalone: true, imports: [FormsModule],\n  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnInputComponent), multi: true }],\n  template: `\n    <label [for]=\"id\">{{ label }}@if (required) { <span aria-hidden=\"true\"> *</span> }</label>\n    <input [id]=\"id\" [type]=\"type\" [value]=\"value\" [placeholder]=\"placeholder\"\n      [required]=\"required\" [disabled]=\"disabled\" [attr.autocomplete]=\"autocomplete\"\n      (input)=\"inputChanged($event)\" (blur)=\"onTouched()\" />\n    @if (hint) { <small>{{ hint }}</small> }\n  `,\n  styles: [`\n    :host { display: block; }\n    label { display: block; font-weight: 600; margin-bottom: .4rem; }\n    input { width: 100%; min-height: 48px; padding: .65rem .8rem; border: 1px solid var(--an-border);\n      border-radius: 8px; background: var(--an-surface); color: var(--an-navy); }\n    input:focus-visible { outline: none; box-shadow: var(--an-focus-ring); border-color: var(--an-primary); }\n    small { display: block; margin-top: .4rem; color: var(--an-text-muted); }\n  `],\n  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AnInputComponent implements ControlValueAccessor {\n  @Input({ required: true }) label!: string;\n  @Input() hint = '';\n  @Input() placeholder = '';\n  @Input() autocomplete = 'off';\n  @Input() type: 'text'|'tel'|'email'|'password'|'number'|'date'|'time' = 'text';\n  @Input() required = false;\n  readonly id = `an-input-${++nextInputId}`;\n  value = '';\n  disabled = false;\n  private readonly cdr = inject(ChangeDetectorRef);\n  onChange: (value: string) => void = () => {};\n  onTouched: () => void = () => {};\n  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }\n  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }\n  registerOnTouched(fn: () => void): void { this.onTouched = fn; }\n  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }\n  inputChanged(event: Event): void { const target = event.target as HTMLInputElement;\n    this.value = target.value; this.onChange(this.value); }\n}\n",
  "libs/ui-core/src/lib/controls/an-radio-group.component.ts": "import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';\nimport { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';\nimport type { AnOption } from './an-select.component';\nlet nextRadioId = 0;\n@Component({\n  selector: 'an-radio-group', standalone: true,\n  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnRadioGroupComponent), multi: true }],\n  template: `\n    <fieldset [disabled]=\"disabled\"><legend>{{ label }}</legend>\n      @for (option of options; track option.value) {\n        <label><input type=\"radio\" [name]=\"name\" [value]=\"option.value\"\n          [checked]=\"value === option.value\" (change)=\"selected(option.value)\" (blur)=\"onTouched()\" />\n          {{ option.label }}\n        </label>\n      }\n    </fieldset>\n  `,\n  styles: [`\n    fieldset { border: 0; padding: 0; margin: 0; }\n    legend { font-weight: 600; margin-bottom: .5rem; }\n    label { display: inline-flex; align-items: center; min-height: 44px; gap: .4rem; margin-right: 1rem; }\n    input { accent-color: var(--an-primary); width: 18px; height: 18px; }\n  `], changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AnRadioGroupComponent implements ControlValueAccessor {\n  @Input({ required: true }) label!: string;\n  @Input() options: readonly AnOption[] = [];\n  readonly name = `an-radio-${++nextRadioId}`;\n  value = '';\n  disabled = false;\n  private readonly cdr = inject(ChangeDetectorRef);\n  onChange: (value: string) => void = () => {};\n  onTouched: () => void = () => {};\n  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }\n  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }\n  registerOnTouched(fn: () => void): void { this.onTouched = fn; }\n  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }\n  selected(value: string): void { this.value = value; this.onChange(value); }\n}\n",
  "libs/ui-core/src/lib/controls/an-textarea.component.ts": "import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, forwardRef, Input } from '@angular/core';\nimport { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';\nlet nextTextareaId = 0;\n@Component({\n  selector: 'an-textarea', standalone: true,\n  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => AnTextareaComponent), multi: true }],\n  template: `\n    <label [for]=\"id\">{{ label }}</label>\n    <textarea [id]=\"id\" [value]=\"value\" [rows]=\"rows\" [disabled]=\"disabled\"\n      [placeholder]=\"placeholder\" (input)=\"inputChanged($event)\" (blur)=\"onTouched()\"></textarea>\n  `,\n  styles: [`\n    :host { display: block; }\n    label { display: block; margin-bottom: .4rem; font-weight: 600; }\n    textarea { display: block; width: 100%; resize: vertical; padding: .75rem;\n      border: 1px solid var(--an-border); border-radius: 8px; color: var(--an-navy); }\n    textarea:focus-visible { outline: none; border-color: var(--an-primary); box-shadow: var(--an-focus-ring); }\n  `], changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AnTextareaComponent implements ControlValueAccessor {\n  @Input({ required: true }) label!: string;\n  @Input() rows = 3;\n  @Input() placeholder = '';\n  readonly id = `an-textarea-${++nextTextareaId}`;\n  value = '';\n  disabled = false;\n  private readonly cdr = inject(ChangeDetectorRef);\n  onChange: (value: string) => void = () => {};\n  onTouched: () => void = () => {};\n  writeValue(value: string | null): void { this.value = value ?? ''; this.cdr.markForCheck(); }\n  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }\n  registerOnTouched(fn: () => void): void { this.onTouched = fn; }\n  setDisabledState(disabled: boolean): void { this.disabled = disabled; this.cdr.markForCheck(); }\n  inputChanged(event: Event): void { const input = event.target as HTMLTextAreaElement;\n    this.value = input.value; this.onChange(this.value); }\n}\n",
  "libs/ui-core/src/lib/controls/an-button.component.ts": "import { ChangeDetectionStrategy, Component, Input } from '@angular/core';\n\n@Component({\n  selector: 'an-button',\n  standalone: true,\n  template: `\n    <button [type]=\"type\" [disabled]=\"disabled\" [class.secondary]=\"variant === 'secondary'\"\n      [class.emergency]=\"variant === 'emergency'\">\n      <ng-content />\n    </button>\n  `,\n  styles: [`\n    :host { display: inline-block; }\n    button { min-height: 48px; min-width: 48px; border: 1px solid transparent; border-radius: var(--an-radius);\n      background: var(--an-primary); color: white; padding: 0.75rem 1.15rem; font-weight: 650;\n      cursor: pointer; touch-action: manipulation; }\n    button.secondary { background: white; color: var(--an-navy); border-color: var(--an-border); }\n    button.emergency { background: var(--an-emergency); }\n    button:disabled { opacity: 0.55; cursor: not-allowed; }\n    button:focus-visible { outline: 3px solid var(--an-primary); outline-offset: 3px; }\n  `],\n  changeDetection: ChangeDetectionStrategy.OnPush,\n})\nexport class AnButtonComponent {\n  @Input() type: 'button' | 'submit' | 'reset' = 'button';\n  @Input() variant: 'primary' | 'secondary' | 'emergency' = 'primary';\n  @Input() disabled = false;\n}\n"
};

export { scaffoldService, scaffoldWorker, finish };
function main() {
assert(exists('docs') && fs.statSync(path.join(root,'docs')).isDirectory(),
  'Run from a repository root that ALREADY contains docs/ (e.g., C:\\Projects\\ambulance-network).');
assert(fs.readdirSync(path.join(root,'docs')).some(x=>x.toLowerCase().endsWith('.md')),
  'docs/ must contain your actual existing Markdown Project Source documents.');
for(const doc of ['PRD.md','Workflow.md','UI_UX_Screen_Specification.md','PROJECT_STATUS.md',
  'SYSTEM_ARCHITECTURE.md','DATABASE_DESIGN.md','API_CONTRACTS.md','TECHNICAL_IMPLEMENTATION_PLAN.md']) {
  if(!exists(`docs/${doc}`)) console.warn(`WARNING: docs/${doc} missing; add the authoritative version before feature development.`);
}
for(const name of ['angular.json','package.json','backend','apps','libs','contracts','infrastructure']) {
  assert(!exists(name),`Found ${name}. This generator is for a new scaffold only; refusing to overwrite.`);
}
assert(!exists('README.md'), 'Existing README.md at root: preserve it and run in a clean root with docs only.');
if(dryRun) {
  console.log('DRY RUN: Will scaffold 3 Angular apps, 3 Angular UI libs, 4 .NET API solutions, W1, infra and CI.');
  console.log('Will NOT overwrite docs/, change project tracker, or implement clinical/booking/business behaviour.');
  process.exit(0);
}
assert(validNode(process.versions.node),
  `Angular 22 needs Node 22.22.3+ / 24.15.0+ / 26.x. Current ${process.version}. Upgrade Node.`);
capture('npm',['--version']);
capture('npx',['--version']);
const dotnetSdk=sdk10();
console.log(`Node ${process.version}; .NET SDK ${dotnetSdk}`);
// Angular 22: generate workspace in current root, not nested inside docs.
run('npx',['--yes','@angular/cli@22','new','ambulance-network','--directory','.','--no-create-application',
  '--skip-git','--skip-install','--package-manager','npm','--strict','--defaults','--file-name-style-guide=2016']);
run('npm',['install']);
for(const app of ['public-mobile','provider-mobile','admin-web']) {
  run('npx',['ng','generate','application',app,'--project-root',`apps/${app}`,'--routing',
    '--style=scss','--ssr=false','--file-name-style-guide=2016','--skip-install','--defaults']);
}
for(const lib of ['ui-core','ui-mobile','ui-web']) {
  run('npx',['ng','generate','library',lib,'--project-root',`libs/${lib}`,
    '--prefix=an','--skip-install','--defaults']);
}
writeTemplates();
cleanupGeneratedWelcome();
configureWorkspace();
addToGitignore();
write('global.json',JSON.stringify({sdk:{version:dotnetSdk,rollForward:'latestPatch'}},null,2)+'\n');
run('npm',['install']);
run('npm',['install','@ionic/angular@^9']);
run('npm',['install','--save-dev','@capacitor/cli@^8']);
for(const app of ['public-mobile','provider-mobile']) {
  run('npm',['install','--workspace',`@ambulance/${app}`,'@capacitor/core@^8','@capacitor/android@^8']);
}
run('npm',['run','verify:frontend']);
run('npm',['run','report:bundle-size']);
for(const service of [{slug:'accounts-api',name:'Accounts'}, {slug:'registry-api',name:'Registry'},
  {slug:'coordination-api',name:'Coordination'}, {slug:'operations-api',name:'Operations'}]) {
  scaffoldService(service);
}
scaffoldWorker();
run('node',['tools/verify-backend.mjs']);
console.log('Native PostgreSQL setup is manual: see infrastructure/database/README.md. Existing databases are untouched.');
if(!skipAndroid) {
  for(const app of ['public-mobile','provider-mobile']) {
    const cwd=path.join(root,'apps',app);
    run('npx',['cap','add','android'],cwd);
    run('npx',['cap','sync','android'],cwd);
  }
}
finish();

}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
