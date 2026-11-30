import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import * as http from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";

// Streamable HTTP, stateful, as in the MCP SDK's server example: every initialize request
// gets its own transport and server instance, later requests find theirs by the
// mcp-session-id header. Several sessions run at once and share the dependencies the
// server factory closes over.

export const MCP_PATH = "/mcp";
export const HEALTH_PATH = "/healthz";
const MAX_BODY_BYTES = 4 * 1024 * 1024;

export interface HttpServerOptions {
  port: number;
  /** Default 0.0.0.0. */
  host?: string;
  /** When set, every request to /mcp must carry `Authorization: Bearer <token>`. */
  token?: string;
  createServer: () => McpServer;
  log?: (line: string) => void;
}

export interface RunningHttpServer {
  readonly host: string;
  /** The port listened on; differs from the requested one when that was 0. */
  readonly port: number;
  sessionCount(): number;
  close(): Promise<void>;
}

/** The port from `--http <port>`, `--http=<port>` or MCP_HTTP_PORT, in that order; null means stdio. */
export function resolveHttpPort(argv: string[], env: NodeJS.ProcessEnv): number | null {
  let raw: string | undefined;
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === "--http") {
      raw = argv[index + 1] ?? "";
      break;
    }
    if (arg.startsWith("--http=")) {
      raw = arg.slice("--http=".length);
      break;
    }
  }
  if (raw === undefined) {
    raw = env.MCP_HTTP_PORT?.trim();
    if (!raw) {
      return null;
    }
  }
  if (!/^\d+$/.test(raw) || Number(raw) > 65535) {
    throw new Error(`Invalid HTTP port '${raw}' (from --http or MCP_HTTP_PORT): use a number from 0 to 65535.`);
  }
  return Number(raw);
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function tokenMatches(authorization: string | undefined, token: string): boolean {
  const match = authorization ? /^Bearer\s+(.+)$/i.exec(authorization.trim()) : null;
  if (!match) {
    return false;
  }
  // Hashing gives both sides the same length, which timingSafeEqual requires.
  const given = createHash("sha256").update(match[1]).digest();
  const expected = createHash("sha256").update(token).digest();
  return timingSafeEqual(given, expected);
}

function sendJsonRpcError(res: http.ServerResponse, status: number, code: number, message: string, headers: Record<string, string> = {}): void {
  if (res.headersSent) {
    res.end();
    return;
  }
  res.writeHead(status, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify({ jsonrpc: "2.0", error: { code, message }, id: null }));
}

class BodyTooLargeError extends Error {}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    // Past the limit the rest is read and dropped, so that the 413 still reaches the client.
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size <= MAX_BODY_BYTES) {
        chunks.push(chunk);
      }
    });
    req.on("end", () => {
      if (size > MAX_BODY_BYTES) {
        reject(new BodyTooLargeError());
      } else {
        resolve(Buffer.concat(chunks).toString("utf8"));
      }
    });
    req.on("error", reject);
  });
}

export async function startHttpServer(options: HttpServerOptions): Promise<RunningHttpServer> {
  const host = options.host || "0.0.0.0";
  const log = options.log ?? ((line: string) => console.error(line));
  const sessions = new Map<string, StreamableHTTPServerTransport>();
  const shortId = (id: string) => id.slice(0, 8);

  async function handleMcp(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    if (options.token && !tokenMatches(headerValue(req.headers.authorization), options.token)) {
      sendJsonRpcError(res, 401, -32001, "Unauthorized: a valid bearer token is required", { "WWW-Authenticate": "Bearer" });
      return;
    }
    const sessionId = headerValue(req.headers["mcp-session-id"]);

    if (req.method === "POST") {
      let body: unknown;
      try {
        body = JSON.parse(await readBody(req));
      } catch (error) {
        if (error instanceof BodyTooLargeError) {
          sendJsonRpcError(res, 413, -32000, "Request body too large");
        } else {
          sendJsonRpcError(res, 400, -32700, "Parse error: the request body is not JSON");
        }
        return;
      }
      if (sessionId) {
        const transport = sessions.get(sessionId);
        if (!transport) {
          sendJsonRpcError(res, 404, -32001, "Session not found");
          return;
        }
        await transport.handleRequest(req, res, body);
        return;
      }
      if (!isInitializeRequest(body)) {
        sendJsonRpcError(res, 400, -32000, "Bad Request: No valid session ID provided");
        return;
      }
      const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          sessions.set(id, transport);
          log(`MCP session ${shortId(id)} opened (${sessions.size} open)`);
        }
      });
      // Set before connect: the server chains its own close handler after this one.
      transport.onclose = () => {
        const id = transport.sessionId;
        if (id && sessions.delete(id)) {
          log(`MCP session ${shortId(id)} closed (${sessions.size} open)`);
        }
      };
      await options.createServer().connect(transport);
      await transport.handleRequest(req, res, body);
      return;
    }

    if (req.method === "GET" || req.method === "DELETE") {
      if (!sessionId) {
        sendJsonRpcError(res, 400, -32000, "Bad Request: No valid session ID provided");
        return;
      }
      const transport = sessions.get(sessionId);
      if (!transport) {
        sendJsonRpcError(res, 404, -32001, "Session not found");
        return;
      }
      await transport.handleRequest(req, res);
      return;
    }

    sendJsonRpcError(res, 405, -32000, "Method not allowed", { Allow: "GET, POST, DELETE" });
  }

  const httpServer = http.createServer((req, res) => {
    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
    if (pathname === HEALTH_PATH && (req.method === "GET" || req.method === "HEAD")) {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end(req.method === "GET" ? "ok" : undefined);
      return;
    }
    if (pathname !== MCP_PATH) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    handleMcp(req, res).catch((error) => {
      log(`Error handling an MCP request: ${error instanceof Error ? error.message : String(error)}`);
      sendJsonRpcError(res, 500, -32603, "Internal server error");
    });
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(options.port, host, () => {
      httpServer.off("error", reject);
      resolve();
    });
  });
  const port = (httpServer.address() as AddressInfo).port;

  return {
    host,
    port,
    sessionCount: () => sessions.size,
    async close() {
      for (const transport of [...sessions.values()]) {
        await transport.close().catch(() => undefined);
      }
      sessions.clear();
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
        httpServer.closeAllConnections?.();
      });
    }
  };
}
