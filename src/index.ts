#!/usr/bin/env node
import "./stdout-guard.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { DataverseClient } from "./dataverse-client.js";
import { resolveHttpPort, startHttpServer, MCP_PATH } from "./http-server.js";
import { createDataverseMcpServer } from "./server.js";
import { SolutionSync } from "./tools/pac-tools.js";
import { PluginDeployer } from "./tools/plugin-deploy-tools.js";

// Environment variables for Dataverse authentication
// DATAVERSE_URL is optional in device mode: it's just the starting environment;
// use list_dataverse_environments / set_dataverse_environment to pick/switch at runtime.
const DATAVERSE_URL = process.env.DATAVERSE_URL || '';
const CLIENT_ID = process.env.DATAVERSE_CLIENT_ID;
const CLIENT_SECRET = process.env.DATAVERSE_CLIENT_SECRET;
// 'organizations' lets Entra resolve the signing-in user's own tenant automatically,
// so device-mode setups don't need to know their Tenant ID upfront.
const TENANT_ID = process.env.DATAVERSE_TENANT_ID || 'organizations';
const AUTH_MODE = (process.env.DATAVERSE_AUTH_MODE as 'client_secret' | 'device' | undefined) || (CLIENT_SECRET ? 'client_secret' : 'device');

if (!CLIENT_ID) {
  throw new Error('Missing required environment variable: DATAVERSE_CLIENT_ID');
}
if (AUTH_MODE === 'client_secret' && !DATAVERSE_URL) {
  throw new Error('DATAVERSE_URL is required when DATAVERSE_AUTH_MODE=client_secret');
}
if (AUTH_MODE === 'client_secret' && !CLIENT_SECRET) {
  throw new Error('DATAVERSE_CLIENT_SECRET is required when DATAVERSE_AUTH_MODE=client_secret');
}
if (AUTH_MODE === 'client_secret' && !process.env.DATAVERSE_TENANT_ID) {
  throw new Error('DATAVERSE_TENANT_ID is required when DATAVERSE_AUTH_MODE=client_secret');
}

// Stdio unless --http <port> or MCP_HTTP_PORT asks for Streamable HTTP.
const httpPort = resolveHttpPort(process.argv.slice(2), process.env);

// One Dataverse client and one pac runner for the process, shared by every MCP session.
const dataverseClient = new DataverseClient({
  dataverseUrl: DATAVERSE_URL,
  clientId: CLIENT_ID,
  clientSecret: CLIENT_SECRET,
  tenantId: TENANT_ID,
  authMode: AUTH_MODE
});
const solutionSync = new SolutionSync({
  auth: { authMode: AUTH_MODE, clientId: CLIENT_ID, clientSecret: CLIENT_SECRET, tenantId: TENANT_ID }
});
const pluginDeployer = new PluginDeployer();
const createServer = () => createDataverseMcpServer({ client: dataverseClient, solutionSync, pluginDeployer });

if (httpPort === null) {
  const server = createServer();
  await server.connect(new StdioServerTransport());
  console.error('Dataverse MCP server running on stdio');
} else {
  const token = process.env.MCP_HTTP_TOKEN || undefined;
  const httpServer = await startHttpServer({
    port: httpPort,
    host: process.env.MCP_HTTP_HOST || undefined,
    token,
    createServer
  });
  console.error(`Dataverse MCP server listening on http://${httpServer.host}:${httpServer.port}${MCP_PATH} (Streamable HTTP, ${token ? 'bearer token required' : 'no token'})`);

  const shutdown = (signal: string) => {
    console.error(`${signal} received: closing ${httpServer.sessionCount()} MCP session(s)`);
    httpServer.close().finally(() => process.exit(0));
  };
  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
}
