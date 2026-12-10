import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { makeTempDir } from './helpers/mcp-process.mjs';

const { readAssemblyInfo } = await import('../../build/tools/assembly-metadata.js');
const { PluginDeployer, validateManifest, normalizeList, environmentHost, parseAllowedEnvironments, exportManifest } =
  await import('../../build/tools/plugin-deploy-tools.js');

const here = dirname(fileURLToPath(import.meta.url));
// Built from test/fixtures/deploytest-plugin (net462, signed with a throwaway key).
const FIXTURE_DLL = join(here, '..', 'fixtures', 'DDSol.DeployTest.Plugins.dll');
const ENV = 'https://contoso-dev.crm4.dynamics.com';
const T = 'DDSol.DeployTest.Plugins.';

test('readAssemblyInfo reads the identity and the types of a signed net462 assembly', () => {
  const info = readAssemblyInfo(readFileSync(FIXTURE_DLL));
  assert.equal(info.name, 'DDSol.DeployTest.Plugins');
  assert.equal(info.version, '1.0.0.0');
  assert.equal(info.culture, 'neutral');
  assert.match(info.publicKeyToken, /^[0-9a-f]{16}$/);
  const byName = Object.fromEntries(info.types.map((t) => [t.fullName, t.publicConcrete]));
  assert.equal(byName[`${T}AccountUpdatePlugin`], true);
  assert.equal(byName[`${T}EchoApi`], true);
  assert.equal(byName[`${T}NotRegistrable`], false, 'an abstract class is not registrable');
});

test('readAssemblyInfo refuses files that are not .NET assemblies', () => {
  assert.throws(() => readAssemblyInfo(Buffer.from('not a dll')), /Not a readable .NET assembly/);
  const native = Buffer.alloc(512);
  native.writeUInt16LE(0x5a4d, 0);
  assert.throws(() => readAssemblyInfo(native), /Not a readable .NET assembly/);
});

test('environment hosts and the allow-list ignore case, scheme and the .api. part', () => {
  assert.equal(environmentHost('https://Org1.api.crm4.dynamics.com/'), 'org1.crm4.dynamics.com');
  assert.equal(environmentHost('org1.crm4.dynamics.com'), 'org1.crm4.dynamics.com');
  assert.deepEqual(parseAllowedEnvironments('https://a.crm4.dynamics.com, b.crm.dynamics.com;'), ['a.crm4.dynamics.com', 'b.crm.dynamics.com']);
  assert.deepEqual(parseAllowedEnvironments(undefined), []);
});

test('normalizeList sorts, lowercases and de-duplicates', () => {
  assert.equal(normalizeList(['Name', 'telephone1', 'name']), 'name,telephone1');
  assert.equal(normalizeList('b, a'), 'a,b');
  assert.equal(normalizeList(null), '');
});

test('validateManifest reports every problem before anything is read', () => {
  const errors = validateManifest({
    assembly: { name: 'X', isolationMode: 'Sandbox', sourceType: 'Database' },
    pluginTypes: [{ typeName: 'A' }],
    steps: [
      { id: 'S1', pluginType: 'B', message: 'Update', primaryEntity: 'account', stage: 20, mode: 'Asynchronous' },
      { id: 'S2', pluginType: 'A', message: 'Create', primaryEntity: 'account', stage: 25, mode: 'Synchronous', images: [{ name: 'PreImage', imageType: 'PreImage' }] },
      { id: 'S3', pluginType: 'A', message: 'Create', primaryEntity: 'account', stage: 40, mode: 'Synchronous' }
    ],
    customApis: [{ uniqueName: 'x_Api', bindingType: 'Entity', allowedCustomProcessingStepType: 'None', isFunction: true, requestParameters: [{ uniqueName: 'p', type: 'Text' }] }]
  });
  const all = errors.join('\n');
  assert.match(all, /S1: plug-in type B is not in pluginTypes/);
  assert.match(all, /S1: asynchronous steps must be Post-Operation/);
  assert.match(all, /S2: stage 25/);
  assert.match(all, /S2: a Create step has no Pre Image/);
  assert.match(all, /S3: same handler, message and table as S2/);
  assert.match(all, /x_Api: a bound Custom API needs boundEntityLogicalName/);
  assert.match(all, /x_Api: a function needs at least one response property/);
  assert.match(all, /x_Api: p type 'Text'/);
});

/** An in-memory Dataverse that answers the queries deploy_plugins makes. */
function fakeDataverse() {
  const rows = { pluginassemblies: [], plugintypes: [], customapis: [], customapirequestparameters: [], customapiresponseproperties: [], sdkmessageprocessingsteps: [], sdkmessageprocessingstepimages: [] };
  const messages = [{ sdkmessageid: 'm-create', name: 'Create' }, { sdkmessageid: 'm-update', name: 'Update' }, { sdkmessageid: 'm-associate', name: 'Associate' }];
  const filters = [
    { sdkmessagefilterid: 'f-create-account', message: 'Create', primaryobjecttypecode: 'account', iscustomprocessingstepallowed: true },
    { sdkmessagefilterid: 'f-update-account', message: 'Update', primaryobjecttypecode: 'account', iscustomprocessingstepallowed: true }
  ];
  const writes = [];
  const quoted = (filter, column) => [...filter.matchAll(new RegExp(`${column} eq '([^']*)'`, 'g'))].map((m) => m[1]);
  const guid = (filter, column) => new RegExp(`${column} eq ([0-9a-f-]{36}|[a-z0-9-]+)`).exec(filter)?.[1];
  const bindId = (value) => /\(([^)]+)\)$/.exec(value)?.[1];
  const stepView = (s) => ({
    ...s,
    sdkmessageid: { name: messages.find((m) => m.sdkmessageid === s._sdkmessageid_value)?.name },
    sdkmessagefilterid: s._sdkmessagefilterid_value ? { primaryobjecttypecode: filters.find((f) => f.sdkmessagefilterid === s._sdkmessagefilterid_value)?.primaryobjecttypecode } : null,
    sdkmessageprocessingstepid_sdkmessageprocessingstepimage: rows.sdkmessageprocessingstepimages.filter((i) => i._sdkmessageprocessingstepid_value === s.sdkmessageprocessingstepid)
  });
  const api = {
    writes,
    rows,
    async get(path, query = {}) {
      if (path === 'WhoAmI') return { UserId: 'u-1' };
      if (path.startsWith('systemusers(')) return { fullname: 'Test App', applicationid: 'app-1' };
      const m = /^pluginassemblies\((.+)\)$/.exec(path);
      if (m) return { content: rows.pluginassemblies.find((a) => a.pluginassemblyid === m[1])?.content };
      throw new Error(`unexpected get ${path}`);
    },
    async list(set, query) {
      const f = query.$filter ?? '';
      switch (set) {
        case 'solutions': return quoted(f, 'uniquename').includes('ContosoDev') ? [{ solutionid: 'sol-1', uniquename: 'ContosoDev', ismanaged: false }] : [];
        case 'solutioncomponents': return [{ solutioncomponentid: 'c' }];
        case 'pluginassemblies': return rows.pluginassemblies.filter((a) => quoted(f, 'name').includes(a.name));
        case 'plugintypes': return rows.plugintypes.filter((t) => t._pluginassemblyid_value === guid(f, '_pluginassemblyid_value'));
        case 'customapis': {
          const names = quoted(f, 'uniquename');
          const typeIds = [...f.matchAll(/_plugintypeid_value eq ([a-z0-9-]+)/g)].map((x) => x[1]);
          return rows.customapis.filter((c) => names.includes(c.uniquename) || typeIds.includes(c._plugintypeid_value)).map((c) => ({
            ...c,
            CustomAPIRequestParameters: rows.customapirequestparameters.filter((p) => p._customapiid_value === c.customapiid),
            CustomAPIResponseProperties: rows.customapiresponseproperties.filter((p) => p._customapiid_value === c.customapiid)
          }));
        }
        case 'sdkmessages': return messages.filter((x) => quoted(f, 'name').includes(x.name));
        case 'serviceendpoints': return quoted(f, 'name').includes('Parser') ? [{ serviceendpointid: 'se-1', name: 'Parser', contract: 8 }] : [];
        case 'sdkmessagefilters': {
          const [table] = quoted(f, 'primaryobjecttypecode');
          const [message] = quoted(f, 'sdkmessageid/name');
          return filters.filter((x) => x.primaryobjecttypecode === table && x.message === message);
        }
        case 'sdkmessageprocessingsteps': return rows.sdkmessageprocessingsteps.filter((s) => s._eventhandler_value === guid(f, '_eventhandler_value')).map(stepView);
        default: throw new Error(`unexpected list ${set}`);
      }
    },
    async create(set, body) {
      writes.push(['create', set, body]);
      const id = randomUUID();
      const row = { ...body };
      for (const [key, value] of Object.entries(body)) {
        if (key.endsWith('@odata.bind')) {
          delete row[key];
          const column = { 'pluginassemblyid@odata.bind': '_pluginassemblyid_value', 'PluginTypeId@odata.bind': '_plugintypeid_value', 'CustomAPIId@odata.bind': '_customapiid_value',
            'sdkmessageid@odata.bind': '_sdkmessageid_value', 'sdkmessagefilterid@odata.bind': '_sdkmessagefilterid_value', 'eventhandler_plugintype@odata.bind': '_eventhandler_value',
            'eventhandler_serviceendpoint@odata.bind': '_eventhandler_value',
            'sdkmessageprocessingstepid@odata.bind': '_sdkmessageprocessingstepid_value' }[key];
          row[column] = bindId(value);
        }
      }
      const idColumn = { pluginassemblies: 'pluginassemblyid', plugintypes: 'plugintypeid', customapis: 'customapiid', customapirequestparameters: 'customapirequestparameterid',
        customapiresponseproperties: 'customapiresponsepropertyid', sdkmessageprocessingsteps: 'sdkmessageprocessingstepid', sdkmessageprocessingstepimages: 'sdkmessageprocessingstepimageid' }[set];
      row[idColumn] = id;
      if (set === 'sdkmessageprocessingsteps') row.statecode = 0;
      rows[set].push(row);
      return id;
    },
    async update(path, body) {
      writes.push(['update', path, body]);
      const [, set, id] = /^(\w+)\((.+)\)$/.exec(path);
      const row = rows[set].find((r) => Object.values(r).includes(id));
      for (const [key, value] of Object.entries(body)) {
        if (key.endsWith('@odata.bind')) {
          if (key === 'sdkmessageprocessingstepid@odata.bind') row._sdkmessageprocessingstepid_value = bindId(value);
          if (key === 'PluginTypeId@odata.bind') row._plugintypeid_value = value ? bindId(value) : null;
        } else {
          row[key] = value;
        }
      }
    },
    async remove(path) {
      writes.push(['remove', path]);
      const [, set, id] = /^(\w+)\((.+)\)$/.exec(path);
      rows[set] = rows[set].filter((r) => !Object.values(r).includes(id));
      if (set === 'sdkmessageprocessingsteps') rows.sdkmessageprocessingstepimages = rows.sdkmessageprocessingstepimages.filter((i) => i._sdkmessageprocessingstepid_value !== id);
    }
  };
  return api;
}

function manifest() {
  return {
    assembly: { name: 'DDSol.DeployTest.Plugins', path: 'bin/DDSol.DeployTest.Plugins.dll', isolationMode: 'Sandbox', sourceType: 'Database' },
    pluginTypes: [{ typeName: `${T}AccountUpdatePlugin` }, { typeName: `${T}EchoApi` }],
    customApis: [{
      uniqueName: 'ddsol_DeployTestEcho', displayName: 'Echo', description: 'Echoes.', pluginType: `${T}EchoApi`, bindingType: 'Global', isFunction: false,
      allowedCustomProcessingStepType: 'None',
      requestParameters: [{ uniqueName: 'ddsol_Text', type: 'String', isOptional: false }],
      responseProperties: [{ uniqueName: 'ddsol_Echoed', type: 'String' }]
    }],
    steps: [
      { id: 'T1', pluginType: `${T}AccountUpdatePlugin`, message: 'Update', primaryEntity: 'account', stage: 40, mode: 'Asynchronous', rank: 1, filteringAttributes: ['name'],
        images: [{ name: 'PreImage', entityAlias: 'PreImage', imageType: 'PreImage', attributes: ['name'] }] },
      { id: 'T2', pluginType: `${T}AccountUpdatePlugin`, message: 'Associate', primaryEntity: 'none', stage: 40, mode: 'Synchronous' }
    ]
  };
}

function setup(t, { allowed = ['contoso-dev.crm4.dynamics.com'] } = {}) {
  const workDir = makeTempDir('dvmcp-deploy-');
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  mkdirSync(join(workDir, 'bin'));
  copyFileSync(FIXTURE_DLL, join(workDir, 'bin', 'DDSol.DeployTest.Plugins.dll'));
  const writeManifest = (m) => writeFileSync(join(workDir, 'manifest.json'), JSON.stringify(m));
  writeManifest(manifest());
  const deployer = new PluginDeployer({ workDir, allowedEnvironments: allowed, log: () => {} });
  const api = fakeDataverse();
  const run = (options = {}) => deployer.run({
    manifestPath: 'manifest.json', solutionUniqueName: 'ContosoDev', environmentUrl: ENV, apply: false, removeUnlisted: false, allowMissingTypes: false, ...options
  }, api);
  return { workDir, api, run, writeManifest };
}

const statuses = (result) => result.lines.map((l) => `${l.kind}:${l.status}`);

test('a plan writes nothing; apply creates everything and the read-back finds nothing left', async (t) => {
  const { api, run } = setup(t);
  const plan = await run();
  assert.equal(plan.ok, true, plan.error);
  assert.equal(api.writes.length, 0);
  assert.ok(statuses(plan).every((s) => s.endsWith('would create')), statuses(plan).join());

  const applied = await run({ apply: true });
  assert.equal(applied.ok, true, applied.error);
  assert.deepEqual(applied.remainingDifferences, []);
  assert.equal(api.rows.pluginassemblies.length, 1);
  assert.equal(api.rows.plugintypes.length, 2);
  assert.equal(api.rows.sdkmessageprocessingsteps.length, 2);
  assert.equal(api.rows.sdkmessageprocessingstepimages.length, 1);
  assert.equal(api.rows.customapirequestparameters.length, 1);
  const associate = api.rows.sdkmessageprocessingsteps.find((s) => s._sdkmessageid_value === 'm-associate');
  assert.equal(associate._sdkmessagefilterid_value, undefined, 'a step on no table gets no message filter');
  const image = api.rows.sdkmessageprocessingstepimages[0];
  assert.equal(image.messagepropertyname, 'Target');

  const again = await run();
  assert.ok(statuses(again).every((s) => s.endsWith('unchanged')), statuses(again).join());
});

test('updates carry only what differs; a step image update carries every field and its step', async (t) => {
  const { api, run, writeManifest } = setup(t);
  await run({ apply: true });
  api.writes.length = 0;
  const m = manifest();
  m.steps[0].filteringAttributes = ['name', 'telephone1'];
  m.steps[0].images[0].attributes = ['telephone1', 'name'];
  writeManifest(m);
  const result = await run({ apply: true });
  assert.equal(result.ok, true, result.error);
  const updates = api.writes.filter((w) => w[0] === 'update');
  const stepUpdate = updates.find((w) => w[1].startsWith('sdkmessageprocessingsteps('));
  assert.deepEqual(stepUpdate[2], { filteringattributes: 'name,telephone1' });
  const imageUpdate = updates.find((w) => w[1].startsWith('sdkmessageprocessingstepimages('));
  assert.deepEqual(Object.keys(imageUpdate[2]).sort(), ['attributes', 'entityalias', 'imagetype', 'messagepropertyname', 'name', 'sdkmessageprocessingstepid@odata.bind']);
});

test('a Custom API parameter type change is refused, not applied', async (t) => {
  const { api, run, writeManifest } = setup(t);
  await run({ apply: true });
  api.writes.length = 0;
  const m = manifest();
  m.customApis[0].requestParameters[0].type = 'Integer';
  writeManifest(m);
  const result = await run({ apply: true });
  assert.equal(result.ok, false);
  assert.ok(result.lines.some((l) => l.kind === 'api parameter' && l.status === 'failed' && /cannot be updated/.test(l.detail)));
  assert.equal(api.writes.filter((w) => w[1].startsWith('customapirequestparameters')).length, 0);
});

test('unlisted steps are reported, and deleted only with removeUnlisted', async (t) => {
  const { api, run, writeManifest } = setup(t);
  await run({ apply: true });
  const m = manifest();
  m.steps = m.steps.filter((s) => s.id !== 'T2');
  writeManifest(m);
  const report = await run({ apply: true });
  assert.ok(report.lines.some((l) => l.kind === 'step' && l.status === 'unlisted'));
  assert.equal(api.rows.sdkmessageprocessingsteps.length, 2);
  const removed = await run({ apply: true, removeUnlisted: true });
  assert.equal(removed.ok, true, removed.error);
  assert.ok(removed.lines.some((l) => l.kind === 'step' && l.status === 'deleted'));
  assert.equal(api.rows.sdkmessageprocessingsteps.length, 1);
});

test('writes only to listed environments; a plan works anywhere', async (t) => {
  const { api, run } = setup(t, { allowed: [] });
  const refused = await run({ apply: true });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS is not set/);
  assert.equal(api.writes.length, 0);
  const plan = await run();
  assert.equal(plan.ok, true, plan.error);
});

test('paths that leave the working folder and wrong dlls are refused', async (t) => {
  const { run, workDir, writeManifest } = setup(t);
  assert.match((await run({ manifestPath: '../manifest.json' })).error, /leaves the working folder/);
  assert.match((await run({ manifestPath: 'C:/x/manifest.json' })).error, /absolute path/);
  const m = manifest();
  m.pluginTypes.push({ typeName: `${T}NotRegistrable` });
  writeManifest(m);
  assert.match((await run()).error, /Not a public, non-abstract class in the dll: .*NotRegistrable/);
  writeManifest({ ...manifest(), assembly: { ...manifest().assembly, name: 'Other' } });
  assert.match((await run()).error, /The dll is DDSol.DeployTest.Plugins, the manifest says Other/);
  assert.ok(workDir);
});

test('the environment dll must not define types the new dll lacks, unless allowed', async (t) => {
  const { api, run } = setup(t);
  await run({ apply: true });
  // Pretend another branch deployed a dll with an extra type: the fixture's content with one type renamed.
  const content = Buffer.from(api.rows.pluginassemblies[0].content, 'base64');
  const patched = Buffer.from(content.toString('latin1').replace('EchoApi', 'EchoAPX'), 'latin1');
  api.rows.pluginassemblies[0].content = patched.toString('base64');
  const plan = await run();
  assert.equal(plan.ok, false);
  assert.ok(plan.lines.some((l) => l.kind === 'assembly' && l.status === 'failed' && /EchoAPX/.test(l.detail)));
  const stopped = await run({ apply: true });
  assert.equal(stopped.ok, false);
  assert.equal(api.rows.pluginassemblies[0].content, patched.toString('base64'), 'the assembly was not replaced');
  const forced = await run({ apply: true, allowMissingTypes: true });
  assert.equal(forced.ok, true, forced.error);
});

test('exportManifest reproduces what deploy_plugins registered', async (t) => {
  const { api, run } = setup(t);
  await run({ apply: true });
  const { manifest: exported, notes } = await exportManifest(api, 'DDSol.DeployTest.Plugins', 'bin/DDSol.DeployTest.Plugins.dll');
  assert.deepEqual(notes, []);
  assert.deepEqual(exported.pluginTypes.map((x) => x.typeName).sort(), [`${T}AccountUpdatePlugin`, `${T}EchoApi`]);
  assert.deepEqual(exported.steps.map((s) => `${s.message}/${s.primaryEntity}`).sort(), ['Associate/none', 'Update/account']);
  assert.equal(exported.customApis[0].uniqueName, 'ddsol_DeployTestEcho');
  assert.equal(exported.customApis[0].requestParameters[0].type, 'String');
  assert.deepEqual(validateManifest(exported), []);
});

test('customApiRequest builds actions, functions and bound calls', async () => {
  const { customApiRequest } = await import('../../build/tools/plugin-deploy-tools.js');
  assert.deepEqual(customApiRequest({ uniquename: 'x_Do', isfunction: false, bindingtype: 0 }, { a: 1 }, {}), { method: 'POST', path: 'x_Do', body: { a: 1 } });
  assert.deepEqual(customApiRequest({ uniquename: 'x_Do', isfunction: false, bindingtype: 1 }, {}, { entitySetName: 'accounts', recordId: 'id-1' }),
    { method: 'POST', path: 'accounts(id-1)/Microsoft.Dynamics.CRM.x_Do', body: {} });
  const fn = customApiRequest({ uniquename: 'x_Get', isfunction: true, bindingtype: 0 }, { Text: "it's", N: 2 }, {});
  assert.equal(fn.method, 'GET');
  assert.equal(fn.path, `x_Get(Text=@p0,N=@p1)?@p0=${encodeURIComponent("'it''s'")}&@p1=2`);
  assert.throws(() => customApiRequest({ uniquename: 'x_Do', isfunction: false, bindingtype: 1 }, {}, {}), /bound to a table/);
});

test('webhook steps are registered on an existing service endpoint, never on a missing one', async (t) => {
  const { api, run, writeManifest } = setup(t);
  const m = manifest();
  m.steps.push({ id: 'W1', serviceEndpoint: 'Parser', message: 'Update', primaryEntity: 'account', stage: 40, mode: 'Asynchronous', asyncAutoDelete: true, filteringAttributes: ['name'] });
  writeManifest(m);
  const applied = await run({ apply: true });
  assert.equal(applied.ok, true, applied.error);
  const webhook = api.rows.sdkmessageprocessingsteps.find((x) => x._eventhandler_value === 'se-1');
  assert.ok(webhook, 'the step is bound to the endpoint');
  assert.equal(webhook.name, 'Parser: Update of account');
  m.steps[m.steps.length - 1].filteringAttributes = ['name', 'telephone1'];
  writeManifest(m);
  const updated = await run({ apply: true });
  assert.equal(updated.ok, true, updated.error);
  assert.equal(webhook.filteringattributes, 'name,telephone1');
  const { manifest: exported } = await exportManifest(api, 'DDSol.DeployTest.Plugins', undefined, ['Parser']);
  assert.ok(exported.steps.some((x) => x.serviceEndpoint === 'Parser' && x.filteringAttributes.join() === 'name,telephone1'));
  assert.deepEqual(validateManifest(exported), []);

  m.steps[m.steps.length - 1].serviceEndpoint = 'Missing';
  writeManifest(m);
  const missing = await run();
  assert.equal(missing.ok, false);
  assert.ok(missing.lines.some((l) => l.kind === 'service endpoint' && l.status === 'failed'));
  assert.ok(validateManifest({ ...m, steps: [{ ...m.steps[0], serviceEndpoint: 'Parser' }] }).some((e) => /not both/.test(e)));
});
