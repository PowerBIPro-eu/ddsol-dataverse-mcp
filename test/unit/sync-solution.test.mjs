import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { registerTools } from './helpers/fake-tools.mjs';
import { makeTempDir } from './helpers/mcp-process.mjs';

const { SolutionSync, syncSolutionTool, resolveSolutionFolder, formatCommand, redactSecrets, tailLines, execPac } =
  await import('../../build/tools/pac-tools.js');

const SECRET = 'S3cr3t~value-for-unit-tests';
const ENVIRONMENT = 'https://contoso.api.crm4.dynamics.com';
const clientSecretAuth = { authMode: 'client_secret', clientId: 'app-id', clientSecret: SECRET, tenantId: 'tenant-id' };

/** A pac stand-in: records each call and answers from `respond`, which may also write files. */
function fakePac(respond = () => ({})) {
  const calls = [];
  const execFile = async (file, args, options) => {
    calls.push({ file, args, options });
    const answer = (await respond(args, options)) ?? {};
    return { exitCode: 0, stdout: '', stderr: '', ...answer };
  };
  return { calls, execFile, commands: () => calls.map((call) => call.args.slice(0, 2).join(' ')) };
}

/** pac solution clone: writes <outputDirectory>/<name>/<name>.cdsproj, as pac does. */
function cloneWrites(workDir, folderName) {
  return (args) => {
    if (args[0] === 'solution' && args[1] === 'clone') {
      const name = args[args.indexOf('--name') + 1];
      const output = args[args.indexOf('--outputDirectory') + 1];
      const projectDir = join(workDir, output, folderName ?? name);
      mkdirSync(join(projectDir, 'src', 'Other'), { recursive: true });
      writeFileSync(join(projectDir, `${name}.cdsproj`), '<Project />');
      return { stdout: 'Cloning...\nDone.' };
    }
    return {};
  };
}

function setup(t, { auth = clientSecretAuth, respond, solution = 'contosocore', environment = ENVIRONMENT } = {}) {
  const workDir = makeTempDir('dvmcp-sync-');
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const pac = fakePac(respond ? respond(workDir) : cloneWrites(workDir));
  const logs = [];
  const solutionSync = new SolutionSync({ auth, execFile: pac.execFile, workDir, env: { PATH: '/usr/bin' }, log: (line) => logs.push(line) });
  const state = { solution, environment };
  const client = {
    getSolutionUniqueName: () => state.solution,
    getActiveEnvironment: () => state.environment
  };
  const tools = registerTools([(server, c) => syncSolutionTool(server, c, solutionSync)], client);
  const call = async (args = {}) => {
    const result = await tools.call('sync_solution', args);
    const text = result.content[0].text;
    const json = text.includes('{') ? JSON.parse(text.slice(text.indexOf('{'))) : null;
    return { result, text, json };
  };
  return { workDir, pac, logs, state, call };
}

test('auto clones a missing folder after creating and selecting the ddsol-mcp pac profile', async (t) => {
  const { workDir, pac, logs, call } = setup(t);
  const { result, text, json } = await call();

  assert.equal(result.isError, undefined);
  assert.deepEqual(pac.commands(), ['auth delete', 'auth create', 'auth select', 'solution clone']);
  assert.deepEqual(pac.calls[1].args, [
    'auth', 'create', '--name', 'ddsol-mcp', '--applicationId', 'app-id', '--clientSecret', SECRET,
    '--tenant', 'tenant-id', '--environment', ENVIRONMENT
  ]);
  assert.deepEqual(pac.calls[2].args, ['auth', 'select', '--name', 'ddsol-mcp']);
  assert.deepEqual(pac.calls[3].args, ['solution', 'clone', '--name', 'contosocore', '--outputDirectory', 'Solutions', '--environment', ENVIRONMENT]);
  for (const call of pac.calls) {
    assert.equal(call.file, 'pac');
    assert.equal(call.options.cwd, workDir);
    assert.equal(call.options.timeoutMs, 10 * 60_000);
    assert.deepEqual(call.options.env, { PATH: '/usr/bin' });
  }

  assert.ok(existsSync(join(workDir, 'Solutions', 'contosocore', 'contosocore.cdsproj')));
  assert.equal(json.ok, true);
  assert.equal(json.action, 'clone');
  assert.equal(json.folder, 'Solutions/contosocore');
  assert.equal(json.exitCode, 0);
  assert.equal(json.command, `pac solution clone --name contosocore --outputDirectory Solutions --environment ${ENVIRONMENT}`);
  assert.equal(json.authSteps[1].command, `pac auth create --name ddsol-mcp --applicationId app-id --clientSecret *** --tenant tenant-id --environment ${ENVIRONMENT}`);
  assert.match(text, /not committed; the host that runs this server commits them/);
  assert.ok(!text.includes(SECRET), 'the secret never appears in the result');
  assert.ok(!logs.join('\n').includes(SECRET), 'the secret never appears in the log');
});

test('auto syncs a folder with a solution project, keeps the profile, and recreates it for another environment', async (t) => {
  const { workDir, pac, state, call } = setup(t);
  await call();
  assert.equal(pac.calls.length, 4);

  const second = await call();
  assert.equal(second.json.action, 'sync');
  assert.deepEqual(pac.calls.slice(4).map((c) => c.args), [
    ['solution', 'sync', '--solution-folder', 'Solutions/contosocore', '--environment', ENVIRONMENT]
  ]);

  // A folder with only src/Other/Solution.xml (no .cdsproj) is a solution project too.
  mkdirSync(join(workDir, 'Unpacked', 'Other'), { recursive: true });
  writeFileSync(join(workDir, 'Unpacked', 'Other', 'Solution.xml'), '<ImportExportXml />');
  const unpacked = await call({ folder: 'Unpacked', mode: 'sync' });
  assert.equal(unpacked.json.ok, true);
  assert.deepEqual(pac.calls.at(-1).args.slice(0, 4), ['solution', 'sync', '--solution-folder', 'Unpacked']);

  state.environment = 'https://fabrikam.api.crm4.dynamics.com';
  const third = await call();
  assert.equal(third.json.ok, true);
  assert.deepEqual(pac.calls.slice(6).map((c) => c.args.slice(0, 2).join(' ')), ['auth delete', 'auth create', 'auth select', 'solution sync']);
  assert.ok(pac.calls[7].args.includes('https://fabrikam.api.crm4.dynamics.com'));
});

test('folder checks refuse absolute paths, paths leaving the working folder and unsuitable folders before pac runs', async (t) => {
  const { workDir, pac, call } = setup(t);
  mkdirSync(join(workDir, 'Notes'));
  writeFileSync(join(workDir, 'Notes', 'readme.txt'), 'not a solution');

  const refusals = [
    [{ folder: '/etc/contosocore' }, /absolute path/],
    [{ folder: 'C:\\contosocore' }, /absolute path/],
    [{ folder: '../contosocore' }, /leaves the working folder/],
    [{ folder: 'Solutions/../../contosocore' }, /leaves the working folder/],
    [{ folder: '.' }, /not the working folder itself/],
    [{ mode: 'sync' }, /holds no solution project.*Use mode 'clone' or 'auto'/],
    [{ folder: 'Notes' }, /exists but holds no solution project/],
    [{ folder: 'Solutions/Other' }, /must end in 'contosocore'/],
    [{ solutionUniqueName: '../evil' }, /not a solution unique name/]
  ];
  for (const [args, expected] of refusals) {
    const { result, json } = await call(args);
    assert.equal(result.isError, true, JSON.stringify(args));
    assert.match(json.error, expected, JSON.stringify(args));
  }
  assert.equal(pac.calls.length, 0, 'pac never ran');

  await call();
  const clone = await call({ mode: 'clone' });
  assert.equal(clone.result.isError, true);
  assert.match(clone.json.error, /already holds a solution project \(contosocore\.cdsproj\)/);
});

test('without solutionUniqueName and solution context the tool asks for one', async (t) => {
  const { pac, call } = setup(t, { solution: null });
  const { result, text } = await call();
  assert.equal(result.isError, true);
  assert.match(text, /no solution given and no solution context is set/);
  assert.equal(pac.calls.length, 0);
});

test('a missing pac, a failing pac and a timeout are reported with the redacted command and output', async (t) => {
  await t.test('pac not on PATH', async (t) => {
    const { call } = setup(t, { respond: () => () => ({ exitCode: null, errorCode: 'ENOENT' }) });
    const { result, json } = await call();
    assert.equal(result.isError, true);
    assert.match(json.error, /pac \(Power Platform CLI\) was not found on PATH/);
  });

  await t.test('auth create fails and echoes the secret', async (t) => {
    let attempts = 0;
    const { pac, call } = setup(t, {
      respond: (workDir) => (args) => {
        if (args[1] === 'create') {
          attempts++;
          return { exitCode: 1, stdout: `Error: bad credentials for ${SECRET}`, stderr: `--clientSecret ${SECRET}` };
        }
        return cloneWrites(workDir)(args);
      }
    });
    const { result, text, json } = await call();
    assert.equal(result.isError, true);
    assert.equal(json.exitCode, 1);
    assert.match(json.error, /'pac auth create .*--clientSecret \*\*\* .*' failed with exit code 1/);
    assert.match(json.output, /bad credentials for \*\*\*/);
    assert.ok(!text.includes(SECRET));
    // The profile was not recorded as made, so the next call tries again.
    await call();
    assert.equal(attempts, 2);
    assert.ok(!pac.calls.some((c) => c.args[1] === 'clone'));
  });

  await t.test('solution sync exits non-zero: last 60 lines of output', async (t) => {
    const { workDir, call } = setup(t, {
      respond: () => (args) => args[1] === 'sync'
        ? { exitCode: 3, stdout: Array.from({ length: 100 }, (_, i) => `line ${i + 1}`).join('\n'), stderr: `token ${SECRET}` }
        : {}
    });
    mkdirSync(join(workDir, 'Solutions', 'contosocore'), { recursive: true });
    writeFileSync(join(workDir, 'Solutions', 'contosocore', 'contosocore.cdsproj'), '<Project />');
    const { result, text, json } = await call({ timeoutMinutes: 2 });
    assert.equal(result.isError, true);
    assert.equal(json.action, 'sync');
    assert.equal(json.exitCode, 3);
    const lines = json.output.split('\n');
    assert.equal(lines.length, 60);
    assert.equal(lines[0], 'line 42');
    assert.equal(lines.at(-1), 'token ***');
    assert.ok(!text.includes(SECRET));
  });

  await t.test('timeout', async (t) => {
    const { workDir, pac, call } = setup(t, {
      respond: () => (args) => args[1] === 'sync' ? { exitCode: null, errorCode: 'ETIMEDOUT' } : {}
    });
    mkdirSync(join(workDir, 'Solutions', 'contosocore', 'src', 'Other'), { recursive: true });
    writeFileSync(join(workDir, 'Solutions', 'contosocore', 'src', 'Other', 'Solution.xml'), '<ImportExportXml />');
    const { json } = await call({ timeoutMinutes: 1 });
    assert.match(json.error, /did not finish in time/);
    assert.equal(pac.calls.at(-1).options.timeoutMs, 60_000);
  });
});

test('a clone that pac names differently is reported with the folder it wrote', async (t) => {
  const { call } = setup(t, { solution: 'ContosoCore', respond: (workDir) => cloneWrites(workDir, 'contosocore') });
  const { result, json } = await call();
  assert.equal(result.isError, true);
  assert.match(json.error, /pac wrote the solution project to Solutions\/contosocore, not Solutions\/ContosoCore/);
});

test('without client_secret authentication the selected pac profile is used and no profile is created', async (t) => {
  const { pac, call } = setup(t, { auth: { authMode: 'device', clientId: 'app-id' }, environment: '' });
  const { json } = await call();
  assert.equal(json.ok, true);
  assert.deepEqual(pac.calls.map((c) => c.args), [['solution', 'clone', '--name', 'contosocore', '--outputDirectory', 'Solutions']]);
  assert.match(json.authProfile, /already selected/);
});

test('helpers: folder resolution, command formatting, redaction and output tail', () => {
  const workDir = makeTempDir('dvmcp-sync-');
  const outside = makeTempDir('dvmcp-outside-');
  try {
    assert.deepEqual(resolveSolutionFolder(workDir, undefined, 'contosocore').relative, 'Solutions/contosocore');
    assert.deepEqual(resolveSolutionFolder(workDir, 'src/solutions/x', 'x').relative, 'src/solutions/x');
    assert.throws(() => resolveSolutionFolder(workDir, '..', 'x'), /leaves the working folder/);
    // A link inside the working folder that points out of it is refused ('junction' needs no
    // privileges on Windows and is a plain symbolic link elsewhere).
    symlinkSync(outside, join(workDir, 'link'), 'junction');
    assert.throws(() => resolveSolutionFolder(workDir, 'link/contosocore', 'contosocore'), /through a symbolic link/);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
  assert.equal(formatCommand('pac', ['auth', 'create', '--clientSecret', 'abc def', '--name', 'n'], ['abc def']), 'pac auth create --clientSecret *** --name n');
  assert.equal(formatCommand('pac', ['solution', 'sync', '--solution-folder', 'My Folder'], []), 'pac solution sync --solution-folder "My Folder"');
  assert.equal(redactSecrets('a-x-a-x', ['x', undefined, '']), 'a-***-a-***');
  assert.equal(tailLines('1\r\n2\r\n3\n\n', 2), '2\n3');
});

test('execPac runs without a shell and reports exit codes, a missing program and the timeout', async () => {
  const options = { cwd: process.cwd(), env: process.env, timeoutMs: 30_000 };
  const exited = await execPac(process.execPath, ['-e', 'console.log("out"); console.error("err"); process.exit(3)'], options);
  assert.deepEqual(exited, { exitCode: 3, stdout: 'out\n', stderr: 'err\n' });

  const shellText = await execPac(process.execPath, ['-e', 'console.log(process.argv[1])', '$(echo injected) && echo x'], options);
  assert.equal(shellText.stdout.trim(), '$(echo injected) && echo x');

  const missing = await execPac('pac-is-not-installed-here', ['solution', 'list'], options);
  assert.equal(missing.exitCode, null);
  assert.equal(missing.errorCode, 'ENOENT');

  const slow = await execPac(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { ...options, timeoutMs: 300 });
  assert.equal(slow.exitCode, null);
  assert.equal(slow.errorCode, 'ETIMEDOUT');
});
