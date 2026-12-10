import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeTempDir } from './helpers/mcp-process.mjs';

const { SolutionSync } = await import('../../build/tools/pac-tools.js');
const { deployWebResources, refusedEnvironment } = await import('../../build/tools/plugin-deploy-tools.js');

const ENV = 'https://contoso-dev.crm4.dynamics.com';
const SECRET = 'S3cr3t~for-pcf-tests';

test('refusedEnvironment allows only listed hosts', () => {
  assert.equal(refusedEnvironment(ENV, ['contoso-dev.crm4.dynamics.com']), null);
  assert.match(refusedEnvironment(ENV, []), /is not set/);
  assert.match(refusedEnvironment('https://prod.crm4.dynamics.com', ['contoso-dev.crm4.dynamics.com']), /not in/);
  assert.match(refusedEnvironment('', ['x']), /No Dataverse environment/);
});

function pcfSetup(t) {
  const workDir = makeTempDir('dvmcp-pcf-');
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const calls = [];
  const execFile = async (file, args, options) => { calls.push({ args, cwd: options.cwd }); return { exitCode: 0, stdout: `done ${SECRET}`, stderr: '' }; };
  const sync = new SolutionSync({ auth: { authMode: 'client_secret', clientId: 'app', clientSecret: SECRET, tenantId: 'tenant' }, execFile, workDir, env: {}, log: () => {} });
  return { workDir, calls, sync };
}

test('push_pcf runs pac pcf push in the project folder with the solution and the environment', async (t) => {
  const { workDir, calls, sync } = pcfSetup(t);
  mkdirSync(join(workDir, 'Controls', 'Viz', 'node_modules'), { recursive: true });
  writeFileSync(join(workDir, 'Controls', 'Viz', 'Viz.pcfproj'), '<Project />');
  const result = await sync.pushPcf({ folder: 'Controls/Viz', solutionUniqueName: 'CostingSoftware', environmentUrl: ENV, incremental: true });
  assert.equal(result.ok, true, result.error);
  const push = calls.find((c) => c.args[0] === 'pcf');
  assert.deepEqual(push.args, ['pcf', 'push', '--solution-unique-name', 'CostingSoftware', '--environment', ENV, '--incremental']);
  assert.equal(push.cwd, join(workDir, 'Controls', 'Viz'));
  assert.ok(calls.some((c) => c.args[0] === 'auth' && c.args[1] === 'create'), 'the server profile is created first');
  assert.ok(!JSON.stringify(result).includes(SECRET), 'the secret never comes back');
});

test('push_pcf refuses folders without a .pcfproj or node_modules, and paths outside the working folder', async (t) => {
  const { workDir, calls, sync } = pcfSetup(t);
  mkdirSync(join(workDir, 'NoProj'), { recursive: true });
  assert.match((await sync.pushPcf({ folder: 'NoProj', solutionUniqueName: 'S', environmentUrl: ENV })).error, /no \.pcfproj/);
  mkdirSync(join(workDir, 'NoModules'), { recursive: true });
  writeFileSync(join(workDir, 'NoModules', 'X.pcfproj'), '');
  assert.match((await sync.pushPcf({ folder: 'NoModules', solutionUniqueName: 'S', environmentUrl: ENV })).error, /npm ci/);
  assert.match((await sync.pushPcf({ folder: '../x', solutionUniqueName: 'S', environmentUrl: ENV })).error, /leaves the working folder/);
  assert.equal(calls.length, 0, 'pac never ran');
});

function webSetup(t, rows = []) {
  const workDir = makeTempDir('dvmcp-wr-');
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  mkdirSync(join(workDir, 'WebResources'));
  const store = [...rows];
  const writes = [];
  const client = {
    async get(path) {
      const name = /name eq '([^']+)'/.exec(decodeURIComponent(path))?.[1];
      return { value: store.filter((r) => r.name === name) };
    },
    async writeInSolution(method, endpoint, solution, data) {
      writes.push({ method, endpoint, solution, data });
      if (method === 'post') {
        const row = { webresourceid: '11111111-1111-1111-1111-111111111111', ismanaged: false, ...data };
        store.push(row);
        return { data: {}, headers: { 'odata-entityid': `${ENV}/api/data/v9.2/webresourceset(${row.webresourceid})` } };
      }
      const id = /\(([^)]+)\)/.exec(endpoint)[1];
      Object.assign(store.find((r) => r.webresourceid === id), data);
      return { data: {}, headers: {} };
    },
    async callAction(name, data) { writes.push({ method: 'action', name, data }); }
  };
  return { workDir, store, writes, client };
}

test('deploy_web_resources plans, updates changed content, creates missing ones, publishes only those and reads back', async (t) => {
  const { workDir, store, writes, client } = webSetup(t, [
    { webresourceid: '22222222-2222-2222-2222-222222222222', name: 'ddsol_PipeCalculation', content: Buffer.from('old').toString('base64'), webresourcetype: 3, ismanaged: false },
    { webresourceid: '33333333-3333-3333-3333-333333333333', name: 'ddsol_Same', content: Buffer.from('same').toString('base64'), webresourcetype: 3, ismanaged: false }
  ]);
  writeFileSync(join(workDir, 'WebResources', 'pipe.js'), 'new');
  writeFileSync(join(workDir, 'WebResources', 'same.js'), 'same');
  writeFileSync(join(workDir, 'WebResources', 'copy.js'), 'copy');
  const items = [
    { path: 'WebResources/pipe.js', name: 'ddsol_PipeCalculation' },
    { path: 'WebResources/same.js', name: 'ddsol_Same' },
    { path: 'WebResources/copy.js', name: 'ddsol_PipeCopyAsNew', displayName: 'Pipe copy as new' }
  ];
  const options = { solutionUniqueName: 'CostingSoftware', environmentUrl: ENV, allowed: ['contoso-dev.crm4.dynamics.com'] };
  const plan = await deployWebResources(client, workDir, items, { ...options, apply: false });
  assert.deepEqual(plan.lines.map((l) => l.status), ['would update', 'unchanged', 'would create']);
  assert.equal(writes.length, 0);

  const applied = await deployWebResources(client, workDir, items, { ...options, apply: true });
  assert.equal(applied.ok, true, applied.error);
  assert.deepEqual(applied.lines.map((l) => l.status), ['updated', 'unchanged', 'created']);
  const created = writes.find((w) => w.method === 'post');
  assert.equal(created.data.webresourcetype, 3);
  assert.equal(created.solution, 'CostingSoftware');
  const publish = writes.find((w) => w.name === 'PublishXml');
  assert.match(publish.data.ParameterXml, /\{22222222-2222-2222-2222-222222222222\}.*\{11111111-1111-1111-1111-111111111111\}/);
  assert.doesNotMatch(publish.data.ParameterXml, /33333333/);
  assert.equal(Buffer.from(store[0].content, 'base64').toString(), 'new');
});

test('deploy_web_resources refuses unlisted environments, bad names and unknown types', async (t) => {
  const { workDir, writes, client } = webSetup(t);
  writeFileSync(join(workDir, 'WebResources', 'a.txt'), 'x');
  const refused = await deployWebResources(client, workDir, [{ path: 'WebResources/a.txt', name: 'ddsol_A' }], { solutionUniqueName: 'S', environmentUrl: ENV, apply: true, allowed: [] });
  assert.match(refused.error, /is not set/);
  const plan = await deployWebResources(client, workDir, [{ path: 'WebResources/a.txt', name: 'ddsol_A' }, { path: 'WebResources/a.txt', name: 'noprefix' }], { solutionUniqueName: 'S', environmentUrl: ENV, apply: false, allowed: [] });
  assert.deepEqual(plan.lines.map((l) => l.status), ['failed', 'failed']);
  assert.match(plan.lines[0].detail, /type/);
  assert.match(plan.lines[1].detail, /publisher prefix/);
  assert.equal(writes.length, 0);
});
