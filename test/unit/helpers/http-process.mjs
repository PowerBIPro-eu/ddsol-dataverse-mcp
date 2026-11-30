// Starts build/index.js in Streamable HTTP mode on a free port (MCP_HTTP_PORT=0 or
// --http 0) and waits for the line that names the port. Like mcp-process.mjs, every server
// gets its own temporary home and state directory.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { makeTempDir, serverPath } from './mcp-process.mjs';

export async function startHttpServerProcess({ cwd, env = {}, args = [], usePortArgument = false, timeoutMs = 20000 }) {
  const home = makeTempDir('dvmcp-home-');
  const child = spawn(process.execPath, [serverPath, ...(usePortArgument ? ['--http', '0'] : []), ...args], {
    cwd,
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      LOCALAPPDATA: home,
      HOME: home,
      USERPROFILE: home,
      DATAVERSE_MCP_STATE_DIR: join(home, 'state'),
      DATAVERSE_CLIENT_ID: '00000000-0000-0000-0000-000000000000',
      DATAVERSE_AUTH_MODE: 'device',
      MCP_HTTP_HOST: '127.0.0.1',
      ...(usePortArgument ? {} : { MCP_HTTP_PORT: '0' }),
      ...env
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });

  const exited = new Promise((resolve) => child.once('exit', resolve));
  let port;
  try {
    port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`The HTTP server did not start. stderr:\n${stderr}`)), timeoutMs);
      child.stderr.on('data', (chunk) => {
        stderr += chunk;
        const match = /listening on http:\/\/[^\s:]+:(\d+)\/mcp/.exec(stderr);
        if (match) {
          clearTimeout(timer);
          resolve(Number(match[1]));
        }
      });
      exited.then((code) => {
        clearTimeout(timer);
        reject(new Error(`The HTTP server exited with code ${code}. stderr:\n${stderr}`));
      });
    });
  } catch (error) {
    child.kill();
    await exited;
    rmSync(home, { recursive: true, force: true });
    throw error;
  }

  return {
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    mcpUrl: new URL(`http://127.0.0.1:${port}/mcp`),
    get stdout() {
      return stdout;
    },
    get stderr() {
      return stderr;
    },
    async close() {
      if (child.exitCode === null) {
        child.kill();
        await exited;
      }
      rmSync(home, { recursive: true, force: true });
    }
  };
}

/** The JSON-RPC body of an initialize request. */
export function initializeBody(id = 1) {
  return {
    jsonrpc: '2.0',
    id,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'unit-test', version: '0.0.0' } }
  };
}

export const mcpHeaders = {
  'Content-Type': 'application/json',
  Accept: 'application/json, text/event-stream'
};
