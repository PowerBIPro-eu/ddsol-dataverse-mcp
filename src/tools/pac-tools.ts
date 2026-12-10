import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { DataverseClient } from "../dataverse-client.js";

// sync_solution brings a Dataverse solution into the working folder with the Power Platform
// CLI (pac): `pac solution clone` when the folder holds no solution project yet, otherwise
// `pac solution sync`. The files stay in the working folder; whoever runs the server commits
// them. pac runs without a shell, and the client secret, which pac only accepts as an
// argument, never appears in what the tool returns or logs.

export const PAC_PROFILE_NAME = "ddsol-mcp";
export const DEFAULT_PAC_TIMEOUT_MINUTES = 10;
export const DEFAULT_PCF_TIMEOUT_MINUTES = 20;
const OUTPUT_TAIL_LINES = 60;
const REDACTED = "***";
const solutionNamePattern = /^[A-Za-z_][A-Za-z0-9_]*$/;
const projectMarkers = ["src/Other/Solution.xml", "Other/Solution.xml"];

export type SyncMode = "auto" | "clone" | "sync";

export interface PacProcessResult {
  /** The exit code, or null when pac did not run to completion. */
  exitCode: number | null;
  stdout: string;
  stderr: string;
  /** ENOENT when pac is not on PATH, ETIMEDOUT when the timeout stopped it, or another spawn error code. */
  errorCode?: string;
}

export type PacExecFile = (
  file: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; timeoutMs: number }
) => Promise<PacProcessResult>;

/** Runs pac with child_process.execFile (no shell). Never rejects. */
export const execPac: PacExecFile = (file, args, options) =>
  new Promise((resolve) => {
    execFile(
      file,
      args,
      { cwd: options.cwd, env: options.env, timeout: options.timeoutMs, maxBuffer: 64 * 1024 * 1024, windowsHide: true, encoding: "utf8" },
      (error, stdout, stderr) => {
        if (!error) {
          resolve({ exitCode: 0, stdout, stderr });
          return;
        }
        // error.message and error.cmd hold the full command line, client secret included,
        // so only the code is kept.
        const failure = error as { code?: unknown; killed?: boolean; signal?: string | null };
        if (typeof failure.code === "number") {
          resolve({ exitCode: failure.code, stdout, stderr });
          return;
        }
        const errorCode = typeof failure.code === "string" ? failure.code
          : failure.killed ? "ETIMEDOUT"
          : failure.signal ? `signal ${failure.signal}`
          : "EUNKNOWN";
        resolve({ exitCode: null, stdout: stdout ?? "", stderr: stderr ?? "", errorCode });
      }
    );
  });

/** Replaces every occurrence of each non-empty secret with ***. */
export function redactSecrets(text: string, secrets: Array<string | undefined>): string {
  let result = text;
  for (const secret of secrets) {
    if (secret) {
      result = result.split(secret).join(REDACTED);
    }
  }
  return result;
}

/** The command line as shown to the caller: the client secret argument is always ***. */
export function formatCommand(file: string, args: string[], secrets: Array<string | undefined>): string {
  const shown = args.map((arg, index) => (args[index - 1] === "--clientSecret" ? REDACTED : arg));
  const quoted = [file, ...shown].map((part) => (/[\s"]/.test(part) ? JSON.stringify(part) : part));
  return redactSecrets(quoted.join(" "), secrets);
}

/** The last `count` lines of the text, without trailing blank lines. */
export function tailLines(text: string, count: number = OUTPUT_TAIL_LINES): string {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\s+$/, "").split("\n");
  return lines.slice(-count).join("\n");
}

/**
 * A file inside the working folder: `requested` relative to `base` (default the working folder).
 * Absolute paths, paths that leave the working folder and symbolic links that point out of it
 * are refused.
 */
export function resolveFileInWorkDir(workDir: string, requested: string, label: string, base?: string): ResolvedFolder {
  const value = requested.trim();
  if (!value) {
    throw new Error(`${label} is empty.`);
  }
  if (path.isAbsolute(value) || path.win32.isAbsolute(value) || /^[A-Za-z]:/.test(value)) {
    throw new Error(`${label} must be relative to the working folder; '${value}' is an absolute path.`);
  }
  const root = path.resolve(workDir);
  const absolute = path.resolve(base ?? root, value);
  const relative = path.relative(root, absolute);
  if (!relative || isOutside(relative)) {
    throw new Error(`${label} '${value}' leaves the working folder.`);
  }
  assertRealPathInside(root, absolute, value);
  return { relative: relative.split(path.sep).join("/"), absolute };
}

function isOutside(relative: string): boolean {
  return relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
}

export interface ResolvedFolder {
  /** Relative to the working folder, with forward slashes. */
  relative: string;
  absolute: string;
}

/**
 * The solution folder inside the working folder: `folder`, or Solutions/<solutionUniqueName>.
 * Absolute paths, paths that leave the working folder and symbolic links that point out of it
 * are refused.
 */
export function resolveSolutionFolder(workDir: string, folder: string | undefined, solutionUniqueName: string): ResolvedFolder {
  const requested = folder?.trim() || `Solutions/${solutionUniqueName}`;
  if (path.isAbsolute(requested) || path.win32.isAbsolute(requested) || /^[A-Za-z]:/.test(requested)) {
    throw new Error(`folder must be relative to the working folder; '${requested}' is an absolute path.`);
  }
  const root = path.resolve(workDir);
  const absolute = path.resolve(root, requested);
  const relative = path.relative(root, absolute);
  if (!relative) {
    throw new Error(`folder must be a subfolder of the working folder, not the working folder itself.`);
  }
  if (isOutside(relative)) {
    throw new Error(`folder '${requested}' leaves the working folder.`);
  }
  assertRealPathInside(root, absolute, requested);
  return { relative: relative.split(path.sep).join("/"), absolute };
}

// A symbolic link inside the working folder must not lead pac out of it: the deepest part of
// the path that exists has to resolve to a place inside the working folder.
function assertRealPathInside(root: string, target: string, requested: string): void {
  const realRoot = fs.realpathSync(root);
  let existing = target;
  for (;;) {
    try {
      fs.lstatSync(existing);
      break;
    } catch {
      const parent = path.dirname(existing);
      if (parent === existing) {
        return;
      }
      existing = parent;
    }
  }
  let realExisting: string;
  try {
    realExisting = fs.realpathSync(existing);
  } catch {
    throw new Error(`folder '${requested}' contains a link that cannot be resolved.`);
  }
  if (isOutside(path.relative(realRoot, realExisting))) {
    throw new Error(`folder '${requested}' leads out of the working folder through a symbolic link.`);
  }
}

export type FolderState =
  | { kind: "missing" }
  | { kind: "empty" }
  | { kind: "project"; marker: string }
  | { kind: "other" };

/** Whether the folder holds a solution project: a .cdsproj, src/Other/Solution.xml or Other/Solution.xml. */
export function inspectSolutionFolder(absolute: string): FolderState {
  let entries: string[];
  try {
    if (!fs.statSync(absolute).isDirectory()) {
      return { kind: "other" };
    }
    entries = fs.readdirSync(absolute);
  } catch (error: any) {
    if (error?.code === "ENOENT") {
      return { kind: "missing" };
    }
    throw error;
  }
  const cdsproj = entries.find((name) => name.toLowerCase().endsWith(".cdsproj"));
  if (cdsproj) {
    return { kind: "project", marker: cdsproj };
  }
  for (const marker of projectMarkers) {
    if (fs.existsSync(path.join(absolute, ...marker.split("/")))) {
      return { kind: "project", marker };
    }
  }
  return entries.length === 0 ? { kind: "empty" } : { kind: "other" };
}

/** sync for a folder with a solution project, clone for a missing or empty one. */
export function decideSyncAction(mode: SyncMode, state: FolderState, folder: string): "sync" | "clone" {
  if (state.kind === "project") {
    if (mode === "clone") {
      throw new Error(`${folder} already holds a solution project (${state.marker}). Use mode 'sync' or 'auto' to update it.`);
    }
    return "sync";
  }
  if (mode === "sync") {
    throw new Error(`${folder} holds no solution project (no .cdsproj, src/Other/Solution.xml or Other/Solution.xml). Use mode 'clone' or 'auto' to create it.`);
  }
  if (state.kind === "other") {
    throw new Error(`${folder} exists but holds no solution project (no .cdsproj, src/Other/Solution.xml or Other/Solution.xml), so pac cannot clone into it. Choose another folder.`);
  }
  return "clone";
}

export interface PacAuthConfig {
  authMode: "client_secret" | "device";
  clientId?: string;
  clientSecret?: string;
  tenantId?: string;
}

export interface SolutionSyncOptions {
  auth: PacAuthConfig;
  /** Runs pac; tests inject a fake. */
  execFile?: PacExecFile;
  /** The working folder; default process.cwd(). */
  workDir?: string;
  /** The environment pac runs with; default process.env. */
  env?: NodeJS.ProcessEnv;
  pacCommand?: string;
  log?: (line: string) => void;
}

export interface SyncRequest {
  solutionUniqueName: string;
  folder?: string;
  mode: SyncMode;
  /** The active environment of the Dataverse client; may be empty outside client_secret mode. */
  environmentUrl: string;
  timeoutMinutes?: number;
}

export interface PacStep {
  command: string;
  exitCode: number | null;
}

export interface SyncResult {
  ok: boolean;
  action?: "clone" | "sync";
  solutionUniqueName: string;
  folder?: string;
  environment: string | null;
  authProfile: string;
  authSteps?: PacStep[];
  command?: string;
  exitCode?: number | null;
  error?: string;
  output?: string;
}

export interface PcfPushRequest {
  /** The PCF project folder (with the .pcfproj), relative to the working folder. */
  folder: string;
  solutionUniqueName: string;
  environmentUrl: string;
  incremental?: boolean;
  timeoutMinutes?: number;
}

export interface PcfPushResult {
  ok: boolean;
  folder?: string;
  solutionUniqueName: string;
  environment: string | null;
  authProfile: string;
  authSteps?: PacStep[];
  command?: string;
  exitCode?: number | null;
  error?: string;
  output?: string;
}

class PacStepError extends Error {
  constructor(message: string, readonly step: PacStep, readonly output: string) {
    super(message);
  }
}

/**
 * Runs pac for sync_solution. One instance per process: it remembers the environment of the
 * ddsol-mcp profile it created, and it runs one pac command line at a time, because parallel
 * sessions share the pac profile store and the working folder.
 */
export class SolutionSync {
  private readonly exec: PacExecFile;
  private readonly workDir: string;
  private readonly env: NodeJS.ProcessEnv;
  private readonly pac: string;
  private readonly log: (line: string) => void;
  private profileEnvironment: string | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: SolutionSyncOptions) {
    this.exec = options.execFile ?? execPac;
    this.workDir = options.workDir ?? process.cwd();
    this.env = options.env ?? process.env;
    this.pac = options.pacCommand ?? "pac";
    this.log = options.log ?? ((line) => console.error(line));
  }

  private get secrets(): Array<string | undefined> {
    return [this.options.auth.clientSecret];
  }

  private get usesOwnProfile(): boolean {
    return this.options.auth.authMode === "client_secret";
  }

  run(request: SyncRequest): Promise<SyncResult> {
    const result = this.queue.then(() => this.runNow(request));
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async runNow(request: SyncRequest): Promise<SyncResult> {
    const environment = request.environmentUrl || null;
    const result: SyncResult = {
      ok: false,
      solutionUniqueName: request.solutionUniqueName,
      environment,
      authProfile: this.usesOwnProfile ? PAC_PROFILE_NAME : "the pac profile already selected (not created by this server)"
    };
    const timeoutMs = Math.round((request.timeoutMinutes ?? DEFAULT_PAC_TIMEOUT_MINUTES) * 60_000);
    try {
      if (!solutionNamePattern.test(request.solutionUniqueName)) {
        throw new Error(`'${request.solutionUniqueName}' is not a solution unique name (letters, digits and underscores, not starting with a digit).`);
      }
      const folder = resolveSolutionFolder(this.workDir, request.folder, request.solutionUniqueName);
      result.folder = folder.relative;
      const action = decideSyncAction(request.mode, inspectSolutionFolder(folder.absolute), folder.relative);
      result.action = action;
      if (action === "clone" && path.basename(folder.absolute) !== request.solutionUniqueName) {
        throw new Error(`pac solution clone names the project folder after the solution, so folder must end in '${request.solutionUniqueName}' (for example Solutions/${request.solutionUniqueName}); '${folder.relative}' does not.`);
      }

      if (this.usesOwnProfile) {
        result.authSteps = await this.ensureProfile(environment, timeoutMs);
      }

      const environmentArgs = environment ? ["--environment", environment] : [];
      let args: string[];
      if (action === "sync") {
        args = ["solution", "sync", "--solution-folder", folder.relative, ...environmentArgs];
      } else {
        const parent = path.dirname(folder.absolute);
        // An empty folder is removed so that pac creates the project folder itself.
        if (fs.existsSync(folder.absolute)) {
          fs.rmdirSync(folder.absolute);
        }
        fs.mkdirSync(parent, { recursive: true });
        const parentRelative = path.relative(path.resolve(this.workDir), parent).split(path.sep).join("/") || ".";
        args = ["solution", "clone", "--name", request.solutionUniqueName, "--outputDirectory", parentRelative, ...environmentArgs];
      }

      const run = await this.runPac(args, timeoutMs);
      result.command = run.step.command;
      result.exitCode = run.step.exitCode;
      result.output = run.output;
      if (run.step.exitCode !== 0) {
        throw new Error(this.failureMessage(run.step, run.errorCode));
      }
      if (action === "clone") {
        this.checkClonedFolder(folder, request.solutionUniqueName);
      }
      result.ok = true;
      return result;
    } catch (error) {
      if (error instanceof PacStepError) {
        result.command = error.step.command;
        result.exitCode = error.step.exitCode;
        result.output = error.output;
      }
      result.error = redactSecrets(error instanceof Error ? error.message : String(error), this.secrets);
      return result;
    }
  }

  // With client_secret authentication the server makes its own pac profile for the active
  // environment, once per process and again when the environment changes. A profile of the
  // same name left from an earlier run or another environment is deleted first.
  private async ensureProfile(environment: string | null, timeoutMs: number): Promise<PacStep[] | undefined> {
    if (!environment) {
      throw new Error("No Dataverse environment is selected, so there is no environment to create the pac profile for.");
    }
    if (this.profileEnvironment === environment) {
      return undefined;
    }
    const { clientId, clientSecret, tenantId } = this.options.auth;
    if (!clientId || !clientSecret || !tenantId) {
      throw new Error("Creating the pac profile needs DATAVERSE_CLIENT_ID, DATAVERSE_CLIENT_SECRET and DATAVERSE_TENANT_ID.");
    }
    this.profileEnvironment = null;
    const steps: PacStep[] = [];
    const remove = await this.runPac(["auth", "delete", "--name", PAC_PROFILE_NAME], timeoutMs);
    if (remove.errorCode === "ENOENT") {
      throw new Error(this.failureMessage(remove.step, remove.errorCode));
    }
    steps.push(remove.step);
    for (const args of [
      ["auth", "create", "--name", PAC_PROFILE_NAME, "--applicationId", clientId, "--clientSecret", clientSecret, "--tenant", tenantId, "--environment", environment],
      ["auth", "select", "--name", PAC_PROFILE_NAME]
    ]) {
      const run = await this.runPac(args, timeoutMs);
      steps.push(run.step);
      if (run.step.exitCode !== 0) {
        throw new PacStepError(this.failureMessage(run.step, run.errorCode), run.step, run.output);
      }
    }
    this.profileEnvironment = environment;
    return steps;
  }

  /**
   * pac pcf push for a PCF project folder inside the working folder, with the same pac profile,
   * queue and redaction as sync_solution. The control is added to the given solution (never to a
   * temporary PowerAppsTools_ solution) in the given environment.
   */
  pushPcf(request: PcfPushRequest): Promise<PcfPushResult> {
    const result = this.queue.then(() => this.pushPcfNow(request));
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async pushPcfNow(request: PcfPushRequest): Promise<PcfPushResult> {
    const environment = request.environmentUrl || null;
    const result: PcfPushResult = {
      ok: false,
      solutionUniqueName: request.solutionUniqueName,
      environment,
      authProfile: this.usesOwnProfile ? PAC_PROFILE_NAME : "the pac profile already selected (not created by this server)"
    };
    const timeoutMs = Math.round((request.timeoutMinutes ?? DEFAULT_PCF_TIMEOUT_MINUTES) * 60_000);
    try {
      if (!environment) {
        throw new Error("No Dataverse environment is selected.");
      }
      if (!solutionNamePattern.test(request.solutionUniqueName)) {
        throw new Error(`'${request.solutionUniqueName}' is not a solution unique name (letters, digits and underscores, not starting with a digit).`);
      }
      const folder = resolveFileInWorkDir(this.workDir, request.folder, "folder");
      result.folder = folder.relative;
      let entries: string[];
      try {
        entries = fs.readdirSync(folder.absolute);
      } catch {
        throw new Error(`${folder.relative} is not a folder in the working folder.`);
      }
      const project = entries.find((name) => name.toLowerCase().endsWith(".pcfproj"));
      if (!project) {
        throw new Error(`${folder.relative} holds no .pcfproj; give the folder of the PCF project.`);
      }
      if (!entries.includes("node_modules")) {
        throw new Error(`${folder.relative} has no node_modules; run 'npm ci' (or 'npm install') in it first, then push.`);
      }
      if (this.usesOwnProfile) {
        result.authSteps = await this.ensureProfile(environment, timeoutMs);
      }
      const args = ["pcf", "push", "--solution-unique-name", request.solutionUniqueName, "--environment", environment];
      if (request.incremental) {
        args.push("--incremental");
      }
      const run = await this.runPac(args, timeoutMs, folder.absolute);
      result.command = run.step.command;
      result.exitCode = run.step.exitCode;
      result.output = run.output;
      if (run.step.exitCode !== 0) {
        throw new Error(this.failureMessage(run.step, run.errorCode));
      }
      result.ok = true;
      return result;
    } catch (error) {
      if (error instanceof PacStepError) {
        result.command = error.step.command;
        result.exitCode = error.step.exitCode;
        result.output = error.output;
      }
      result.error = redactSecrets(error instanceof Error ? error.message : String(error), this.secrets);
      return result;
    }
  }

  private async runPac(args: string[], timeoutMs: number, cwd?: string): Promise<{ step: PacStep; output: string; errorCode?: string }> {
    const command = formatCommand(this.pac, args, this.secrets);
    this.log(`sync_solution: ${command}`);
    const result = await this.exec(this.pac, args, { cwd: cwd ?? this.workDir, env: this.env, timeoutMs });
    const combined = [result.stdout, result.stderr].filter((part) => part && part.trim()).join("\n");
    const output = redactSecrets(tailLines(combined), this.secrets);
    this.log(`sync_solution: exit code ${result.exitCode ?? result.errorCode}`);
    return { step: { command, exitCode: result.exitCode }, output, errorCode: result.errorCode };
  }

  private failureMessage(step: PacStep, errorCode?: string): string {
    if (errorCode === "ENOENT") {
      return `pac (Power Platform CLI) was not found on PATH, so '${step.command}' could not run. Install it (for example: dotnet tool install --global Microsoft.PowerApps.CLI.Tool) where this server runs.`;
    }
    if (errorCode === "ETIMEDOUT") {
      return `'${step.command}' did not finish in time and was stopped.`;
    }
    if (errorCode) {
      return `'${step.command}' could not run (${errorCode}).`;
    }
    return `'${step.command}' failed with exit code ${step.exitCode}.`;
  }

  // pac names the cloned project folder after the solution; check that it is the one asked for.
  // Names are compared as listed, so the check also holds on case-insensitive file systems.
  private checkClonedFolder(folder: ResolvedFolder, solutionUniqueName: string): void {
    const parent = path.dirname(folder.absolute);
    const expected = path.basename(folder.absolute);
    const names = fs.existsSync(parent) ? fs.readdirSync(parent) : [];
    if (names.includes(expected) && inspectSolutionFolder(folder.absolute).kind === "project") {
      return;
    }
    const actual = names.find((name) => name !== expected && name.toLowerCase() === solutionUniqueName.toLowerCase());
    if (actual) {
      const actualRelative = path.posix.join(path.posix.dirname(folder.relative), actual);
      throw new Error(`pac wrote the solution project to ${actualRelative}, not ${folder.relative}. Call sync_solution with folder '${actualRelative}' and solutionUniqueName '${actual}', or rename the folder.`);
    }
    throw new Error(`pac reported success, but ${folder.relative} holds no solution project.`);
  }
}

function summary(result: SyncResult): string {
  if (!result.ok) {
    return `sync_solution failed for '${result.solutionUniqueName}': ${result.error}`;
  }
  const verb = result.action === "clone" ? "cloned into" : "synced in";
  return `Solution '${result.solutionUniqueName}' ${verb} ${result.folder} from ${result.environment ?? "the environment of the selected pac profile"}. ` +
    `The files are in the working folder and are not committed; the host that runs this server commits them.`;
}

export function syncSolutionTool(server: McpServer, client: DataverseClient, solutionSync: SolutionSync) {
  server.registerTool(
    "sync_solution",
    {
      title: "Sync Dataverse Solution to the Working Folder",
      description: "Brings a Dataverse solution into the working folder of this server with the Power Platform CLI (pac): 'pac solution sync' updates the solution project when the folder already holds one (a .cdsproj, src/Other/Solution.xml or Other/Solution.xml), otherwise 'pac solution clone' creates it. The result lands in the working folder (default Solutions/<solutionUniqueName>); this tool does not commit it: the host that runs this server, or the user, commits it. Without solutionUniqueName it uses the solution context (set_solution_context or .dataverse-mcp). With client-secret authentication the server creates its own pac profile 'ddsol-mcp' for the active environment; otherwise the pac profile already selected is used. Returns the command, its exit code, the folder and the last 60 lines of pac's output. Large solutions take minutes.",
      inputSchema: {
        solutionUniqueName: z.string().optional().describe("Unique name of the solution. Default: the solution context of this session."),
        folder: z.string().optional().describe("Solution project folder, relative to the working folder; absolute paths and paths that leave the working folder are refused. Default: Solutions/<solutionUniqueName>. pac names a cloned folder after the solution, so for a clone the folder must end in the solution's unique name."),
        mode: z.enum(["auto", "clone", "sync"]).default("auto").describe("auto (default): sync when the folder holds a solution project, clone otherwise. clone: refuse when a project exists. sync: refuse when none exists."),
        timeoutMinutes: z.number().min(1).max(120).optional().describe(`Stop pac after this many minutes (default ${DEFAULT_PAC_TIMEOUT_MINUTES}).`)
      }
    },
    async (params) => {
      const solutionUniqueName = params.solutionUniqueName?.trim() || client.getSolutionUniqueName();
      if (!solutionUniqueName) {
        return {
          content: [{ type: "text", text: "Error: no solution given and no solution context is set. Pass solutionUniqueName, or set the solution context with set_solution_context (or in .dataverse-mcp)." }],
          isError: true
        };
      }
      const result = await solutionSync.run({
        solutionUniqueName,
        folder: params.folder,
        mode: params.mode,
        environmentUrl: client.getActiveEnvironment(),
        timeoutMinutes: params.timeoutMinutes
      });
      return {
        content: [{ type: "text", text: `${summary(result)}\n\n${JSON.stringify(result, null, 2)}` }],
        ...(result.ok ? {} : { isError: true })
      };
    }
  );
}
