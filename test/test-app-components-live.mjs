// Live test of list_app_components, add_app_components and remove_app_components against a
// Dataverse environment. Starts the built server (build/index.js) over stdio with the MCP SDK
// client and reuses the cached device sign-in.
//
// Read-only by default: lists the components of one app.
//   npm run build
//   DATAVERSE_URL=https://<org>.crm4.dynamics.com DATAVERSE_APP=<app unique name> node test/test-app-components-live.mjs
//
// With DATAVERSE_APP_TEST_TABLE=<table logical name> it also writes: it adds that table to the
// app (with ValidateApp, without publishing), then removes it again. Use a table that is not in
// the app yet, in a development environment only.

import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const appUniqueName = process.env.DATAVERSE_APP;
const testTable = process.env.DATAVERSE_APP_TEST_TABLE;
if (!process.env.DATAVERSE_URL || !appUniqueName) {
  console.error("Set DATAVERSE_URL to the environment and DATAVERSE_APP to the unique name of a model-driven app.");
  process.exit(2);
}

const transport = new StdioClientTransport({
  command: process.execPath,
  args: [path.resolve(here, "..", "build", "index.js")],
  cwd: process.env.DATAVERSE_MCP_CWD || process.cwd(),
  env: { ...process.env, DATAVERSE_CLIENT_ID: process.env.DATAVERSE_CLIENT_ID || "51f81489-12ee-4a9e-aaae-a2591f45987d", DATAVERSE_AUTH_MODE: "device" },
  stderr: "pipe"
});
transport.stderr?.on("data", (chunk) => process.stderr.write(`[server] ${chunk}`));
const client = new Client({ name: "app-components-live-test", version: "0.0.1" });
await client.connect(transport);

async function call(name, args) {
  const started = Date.now();
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 120000 });
  const text = (result.content ?? []).map((c) => c.text ?? "").join("\n");
  console.log(`\n### ${name} ${JSON.stringify(args)} (${Date.now() - started} ms)${result.isError ? " [ERROR]" : ""}\n${text.length > 3000 ? `${text.slice(0, 3000)}\n...(${text.length} chars)` : text}`);
  assert.ok(!result.isError, `${name} failed: ${text}`);
  return JSON.parse(text.slice(text.indexOf("\n\n{") + 2));
}

let passed = 0;
async function check(label, body) {
  await body();
  passed++;
  console.log(`--> PASS ${label}`);
}

try {
  const { tools } = await client.listTools();
  await check("the three tools are listed", async () => {
    for (const name of ["list_app_components", "add_app_components", "remove_app_components"]) {
      assert.ok(tools.some((tool) => tool.name === name), `${name} is missing`);
    }
    assert.equal(tools.find((tool) => tool.name === "list_app_components").annotations?.readOnlyHint, true);
  });

  let listed;
  await check("list_app_components finds the app, names its tables and runs ValidateApp", async () => {
    listed = await call("list_app_components", { appUniqueName, validate: true });
    assert.equal(listed.app.uniqueName.toLowerCase(), appUniqueName.toLowerCase());
    assert.equal(typeof listed.validation?.success, "boolean");
    for (const component of listed.components.filter((c) => c.componentType === 1)) {
      assert.ok(component.logicalName, `table component ${component.objectId} has no logical name`);
    }
  });

  if (testTable) {
    assert.ok(!listed.tables.includes(testTable), `${testTable} is already in the app; pick a table that is not`);
    // call() fails on an error result, which includes a change Dataverse did not apply and
    // components it changed without being asked.
    await check(`add_app_components adds ${testTable} to the unpublished app`, async () => {
      const added = await call("add_app_components", { appUniqueName, tables: [testTable], validate: true, publish: false });
      assert.equal(added.added.length, 1);
      assert.ok(added.components.some((component) => component.logicalName === testTable));
      assert.ok(!added.validation.issues.some((issue) => issue.requiredComponents?.some((required) => required.schemaName === testTable)));
    });
    await check(`remove_app_components removes ${testTable} again`, async () => {
      const removed = await call("remove_app_components", { appUniqueName, tables: [testTable], validate: true, publish: false });
      assert.equal(removed.removed.length, 1);
      const tables = removed.components.filter((component) => component.componentType === 1).map((component) => component.logicalName).sort();
      assert.deepEqual(tables, [...listed.tables].sort());
    });
  }

  console.log(`\n${passed} check(s) passed.`);
} finally {
  await client.close();
}
