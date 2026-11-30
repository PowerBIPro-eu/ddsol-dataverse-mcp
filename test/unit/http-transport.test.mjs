import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { makeTempDir, repoRoot, startServer } from './helpers/mcp-process.mjs';
import { initializeBody, mcpHeaders, startHttpServerProcess } from './helpers/http-process.mjs';

async function connect(url, headers = {}) {
  const transport = new StreamableHTTPClientTransport(url, { requestInit: { headers } });
  const client = new Client({ name: 'unit-test', version: '0.0.0' });
  await client.connect(transport);
  return { client, transport };
}

function toolText(result) {
  return result.content.map((part) => part.text).join('\n');
}

test('Streamable HTTP: health check, parallel sessions, sync_solution listed, sessions end on DELETE', async (t) => {
  const cwd = makeTempDir();
  writeFileSync(join(cwd, '.dataverse-mcp'), JSON.stringify({ solutionUniqueName: 'contosocore', customizationPrefix: 'cnt' }));
  const server = await startHttpServerProcess({ cwd });
  t.after(async () => {
    await server.close();
    rmSync(cwd, { recursive: true, force: true });
  });

  const health = await fetch(`${server.baseUrl}/healthz`);
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'ok');

  // Two clients initialize at the same time, as Claude Code and a plugin hook may.
  const [first, second] = await Promise.all([connect(server.mcpUrl), connect(server.mcpUrl)]);
  assert.ok(first.transport.sessionId && second.transport.sessionId);
  assert.notEqual(first.transport.sessionId, second.transport.sessionId);

  const packageJson = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
  assert.deepEqual(first.client.getServerVersion(), { name: packageJson.name, version: packageJson.version });

  const [firstTools, secondTools] = await Promise.all([first.client.listTools(), second.client.listTools()]);
  const firstNames = firstTools.tools.map((tool) => tool.name);
  assert.ok(firstNames.includes('sync_solution'), 'sync_solution is listed');
  assert.ok(firstNames.includes('get_solution_context'));
  assert.deepEqual(secondTools.tools.map((tool) => tool.name).sort(), [...firstNames].sort());

  // Both sessions share one Dataverse client: the solution context from .dataverse-mcp.
  const [firstContext, secondContext] = await Promise.all([
    first.client.callTool({ name: 'get_solution_context', arguments: {} }),
    second.client.callTool({ name: 'get_solution_context', arguments: {} })
  ]);
  assert.match(toolText(firstContext), /contosocore/);
  assert.match(toolText(secondContext), /contosocore/);

  // DELETE ends the first session only.
  const endedSession = first.transport.sessionId;
  await first.transport.terminateSession();
  await first.client.close();
  const afterDelete = await fetch(server.mcpUrl, {
    method: 'POST',
    headers: { ...mcpHeaders, 'mcp-session-id': endedSession, 'mcp-protocol-version': '2025-06-18' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 9, method: 'tools/list', params: {} })
  });
  assert.equal(afterDelete.status, 404);
  const stillWorks = await second.client.listTools();
  assert.ok(stillWorks.tools.length > 0);
  await second.transport.terminateSession();
  await second.client.close();

  // Requests without a session are refused unless they initialize one.
  const noSession = await fetch(server.mcpUrl, {
    method: 'POST',
    headers: mcpHeaders,
    body: JSON.stringify({ jsonrpc: '2.0', id: 10, method: 'tools/list', params: {} })
  });
  assert.equal(noSession.status, 400);
  const notJson = await fetch(server.mcpUrl, { method: 'POST', headers: mcpHeaders, body: '{not json' });
  assert.equal(notJson.status, 400);
  assert.equal((await fetch(`${server.baseUrl}/other`)).status, 404);

  assert.equal(server.stdout, '', 'nothing is written to stdout in HTTP mode');
  assert.match(server.stderr, /no token/);
});

test('Streamable HTTP with MCP_HTTP_TOKEN: 401 without the bearer token, sessions with it', async (t) => {
  const cwd = makeTempDir();
  const token = 'unit-test-token-0123456789';
  const server = await startHttpServerProcess({ cwd, env: { MCP_HTTP_TOKEN: token }, usePortArgument: true });
  t.after(async () => {
    await server.close();
    rmSync(cwd, { recursive: true, force: true });
  });

  const initialize = (headers) => fetch(server.mcpUrl, { method: 'POST', headers: { ...mcpHeaders, ...headers }, body: JSON.stringify(initializeBody()) });

  const missing = await initialize({});
  assert.equal(missing.status, 401);
  assert.equal(missing.headers.get('www-authenticate'), 'Bearer');
  assert.equal((await missing.json()).error.code, -32001);
  assert.equal((await initialize({ Authorization: 'Bearer wrong-token' })).status, 401);
  assert.equal((await initialize({ Authorization: token })).status, 401);
  assert.equal((await fetch(server.mcpUrl, { method: 'GET', headers: { Accept: 'text/event-stream' } })).status, 401);

  // The health check needs no token.
  assert.equal((await fetch(`${server.baseUrl}/healthz`)).status, 200);

  const { client, transport } = await connect(server.mcpUrl, { Authorization: `Bearer ${token}` });
  const tools = await client.listTools();
  assert.ok(tools.tools.some((tool) => tool.name === 'sync_solution'));
  await transport.terminateSession();
  await client.close();

  assert.match(server.stderr, /bearer token required/);
  assert.ok(!server.stderr.includes(token), 'the token is never logged');
});

// The worker host starts the server with arguments left over from an npx configuration.
const leftoverNpxArguments = ['-y', '@powerbipro-eu/dataverse-mcp-server@0.2.47'];

test('unknown arguments are ignored and MCP_HTTP_PORT alone switches to HTTP', async (t) => {
  const cwd = makeTempDir();
  const server = await startHttpServerProcess({ cwd, args: leftoverNpxArguments });
  t.after(async () => {
    await server.close();
    rmSync(cwd, { recursive: true, force: true });
  });
  const { client, transport } = await connect(server.mcpUrl);
  const tools = await client.listTools();
  assert.ok(tools.tools.some((tool) => tool.name === 'sync_solution'));
  await transport.terminateSession();
  await client.close();
});

test('unknown arguments are ignored on stdio as well', async (t) => {
  const cwd = makeTempDir();
  const server = startServer({ cwd, args: leftoverNpxArguments });
  t.after(async () => {
    await server.close();
    rmSync(cwd, { recursive: true, force: true });
  });
  const response = await server.initialize();
  assert.ok(response.result.serverInfo);
  const tools = await server.request('tools/list');
  assert.ok(tools.result.tools.some((tool) => tool.name === 'sync_solution'));
  assert.match(server.stderr, /running on stdio/);
});

test('an invalid MCP_HTTP_PORT stops the server with a clear error', async () => {
  const cwd = makeTempDir();
  try {
    await assert.rejects(
      startHttpServerProcess({ cwd, env: { MCP_HTTP_PORT: 'eighty' } }),
      /Invalid HTTP port 'eighty'/
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
