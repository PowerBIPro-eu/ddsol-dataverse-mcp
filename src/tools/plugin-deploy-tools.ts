import * as fs from "node:fs";
import * as path from "node:path";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { DataverseClient } from "../dataverse-client.js";
import { AssemblyInfo, readAssemblyInfo } from "./assembly-metadata.js";
import { resolveFileInWorkDir, SolutionSync } from "./pac-tools.js";

// deploy_plugins registers a plug-in assembly from a registration manifest in a development
// environment: the assembly content (pluginassemblies), its plug-in types (plugintypes), Custom
// APIs with their request parameters and response properties, steps
// (sdkmessageprocessingsteps) and step images (sdkmessageprocessingstepimages). These are the
// Web API writes the Plugin Registration Tool makes. Every write carries
// MSCRM.SolutionUniqueName, so new components land in the solution and its export carries them.
//
// It reads the environment first and writes only what differs; without apply it writes nothing
// and returns the plan. Only environments listed in DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS are
// written to. The dll is read from the working folder (the caller builds it); its identity and
// types come from its metadata, nothing is loaded or run.

export const ALLOWED_ENVIRONMENTS_VARIABLE = "DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS";

const CODES = {
  isolationMode: { None: 1, Sandbox: 2, External: 3 } as Record<string, number>,
  sourceType: { Database: 0, Disk: 1, Normal: 2, AzureWebApp: 3, FileStore: 4 } as Record<string, number>,
  bindingType: { Global: 0, Entity: 1, EntityCollection: 2 } as Record<string, number>,
  stepType: { None: 0, AsyncOnly: 1, SyncAndAsync: 2 } as Record<string, number>,
  fieldType: {
    Boolean: 0, DateTime: 1, Decimal: 2, Entity: 3, EntityCollection: 4, EntityReference: 5, Float: 6, Integer: 7,
    Money: 8, Picklist: 9, String: 10, StringArray: 11, Guid: 12
  } as Record<string, number>,
  mode: { Synchronous: 0, Asynchronous: 1 } as Record<string, number>,
  imageType: { PreImage: 0, PostImage: 1, Both: 2 } as Record<string, number>
};
const VALID_STAGES = [10, 20, 40];
const CUSTOM_API_MAIN_OPERATION_STAGE = 30;
/** primaryEntity of a step on no table (Associate, Disassociate and other messages of any table). */
const NO_TABLE = "none";

/** The table of a registered step, or "none" when it has no message filter or is on no table. */
function stepTable(step: any): string {
  return step?.sdkmessagefilterid?.primaryobjecttypecode || NO_TABLE;
}
function sameText(a: unknown, b: unknown): boolean {
  return String(a ?? "").toLowerCase() === String(b ?? "").toLowerCase();
}

// --- Manifest -----------------------------------------------------------------------------------

export interface ManifestImage {
  name: string;
  entityAlias: string;
  imageType: string;
  attributes: string[] | string;
}
export interface ManifestStep {
  id: string;
  /** The plug-in type that handles the step; or serviceEndpoint for a webhook or Service Bus step. */
  pluginType?: string;
  /** The name of a registered service endpoint (webhook, Service Bus, Event Hub) that handles the step. */
  serviceEndpoint?: string;
  message: string;
  primaryEntity: string;
  stage: number;
  mode: string;
  rank?: number;
  name?: string;
  description?: string;
  asyncAutoDelete?: boolean;
  filteringAttributes?: string[] | string;
  images?: ManifestImage[];
}
export interface ManifestApiField {
  uniqueName: string;
  name?: string;
  displayName?: string;
  description?: string;
  type: string;
  logicalEntityName?: string;
  isOptional?: boolean;
}
export interface ManifestCustomApi {
  uniqueName: string;
  name?: string;
  displayName?: string;
  description?: string;
  pluginType?: string;
  bindingType: string;
  boundEntityLogicalName?: string;
  isFunction?: boolean;
  isPrivate?: boolean;
  allowedCustomProcessingStepType: string;
  workflowSdkStepEnabled?: boolean;
  requestParameters?: ManifestApiField[];
  responseProperties?: ManifestApiField[];
}
export interface Manifest {
  assembly: { name: string; path?: string; project?: string; isolationMode: string; sourceType: string; description?: string };
  pluginTypes: Array<{ typeName: string }>;
  /** Service endpoints whose steps this manifest owns; the endpoints of its steps are added. They must already exist. */
  serviceEndpoints?: Array<{ name: string }>;
  steps?: ManifestStep[];
  customApis?: ManifestCustomApi[];
}

/** Everything wrong with the manifest, before anything is read or written. */
export function validateManifest(m: any): string[] {
  const errors: string[] = [];
  if (!m || typeof m !== "object") return ["the manifest is not a JSON object."];
  if (!m.assembly?.name) errors.push("assembly.name is missing.");
  if (m.assembly && !(m.assembly.isolationMode in CODES.isolationMode)) errors.push(`assembly.isolationMode '${m.assembly.isolationMode}' (use ${Object.keys(CODES.isolationMode).join(", ")}).`);
  if (m.assembly && !(m.assembly.sourceType in CODES.sourceType)) errors.push(`assembly.sourceType '${m.assembly.sourceType}' (use ${Object.keys(CODES.sourceType).join(", ")}).`);
  if (!Array.isArray(m.pluginTypes)) errors.push("pluginTypes is not a list.");
  const typeNames = new Set<string>((m.pluginTypes ?? []).map((t: any) => t?.typeName));
  for (const a of m.customApis ?? []) {
    const u = a?.uniqueName ?? "(no uniqueName)";
    if (!a?.uniqueName) errors.push("a Custom API has no uniqueName.");
    if (a?.pluginType && !typeNames.has(a.pluginType)) errors.push(`Custom API ${u}: plug-in type ${a.pluginType} is not in pluginTypes.`);
    if (!(a?.bindingType in CODES.bindingType)) errors.push(`Custom API ${u}: bindingType '${a?.bindingType}'.`);
    if (a?.bindingType && a.bindingType !== "Global" && !a.boundEntityLogicalName) errors.push(`Custom API ${u}: a bound Custom API needs boundEntityLogicalName.`);
    if (!(a?.allowedCustomProcessingStepType in CODES.stepType)) errors.push(`Custom API ${u}: allowedCustomProcessingStepType '${a?.allowedCustomProcessingStepType}'.`);
    if (a?.isFunction && (a.responseProperties ?? []).length === 0) errors.push(`Custom API ${u}: a function needs at least one response property.`);
    for (const p of [...(a?.requestParameters ?? []), ...(a?.responseProperties ?? [])]) {
      if (!p?.uniqueName) errors.push(`Custom API ${u}: a parameter or property has no uniqueName.`);
      else if (!(p.type in CODES.fieldType)) errors.push(`Custom API ${u}: ${p.uniqueName} type '${p.type}' (use ${Object.keys(CODES.fieldType).join(", ")}).`);
    }
  }
  const stepKeys = new Map<string, string>();
  for (const s of m.steps ?? []) {
    const id = s?.id ?? "(no id)";
    if (!s?.id) errors.push("a step has no id.");
    if (s?.pluginType && s?.serviceEndpoint) errors.push(`Step ${id}: give pluginType or serviceEndpoint, not both.`);
    else if (s?.serviceEndpoint) { /* a service endpoint step: the endpoint is looked up by name */ }
    else if (!typeNames.has(s?.pluginType)) errors.push(`Step ${id}: plug-in type ${s?.pluginType} is not in pluginTypes.`);
    if (!s?.message) errors.push(`Step ${id}: message is missing.`);
    if (!s?.primaryEntity) errors.push(`Step ${id}: primaryEntity is missing (use "none" for a step on no table, such as Associate).`);
    if (!VALID_STAGES.includes(s?.stage)) errors.push(`Step ${id}: stage ${s?.stage} (use 10 Pre-Validation, 20 Pre-Operation or 40 Post-Operation).`);
    if (!(s?.mode in CODES.mode)) errors.push(`Step ${id}: mode '${s?.mode}' (use Synchronous or Asynchronous).`);
    if (s?.mode === "Asynchronous" && s?.stage !== 40) errors.push(`Step ${id}: asynchronous steps must be Post-Operation (40).`);
    const key = `${s?.serviceEndpoint ? `endpoint:${s.serviceEndpoint}` : s?.pluginType}|${s?.message}|${s?.primaryEntity}`.toLowerCase();
    if (stepKeys.has(key)) errors.push(`Step ${id}: same handler, message and table as ${stepKeys.get(key)}.`);
    else stepKeys.set(key, id);
    for (const i of s?.images ?? []) {
      if (!i?.name) errors.push(`Step ${id}: an image has no name.`);
      if (!(i?.imageType in CODES.imageType)) errors.push(`Step ${id}: image type '${i?.imageType}'.`);
      if (s?.message === "Create" && i?.imageType !== "PostImage") errors.push(`Step ${id}: a Create step has no Pre Image (image ${i?.name}).`);
      if (s?.message === "Delete" && i?.imageType !== "PreImage") errors.push(`Step ${id}: a Delete step has no Post Image (image ${i?.name}).`);
    }
  }
  return errors;
}

// --- Helpers ------------------------------------------------------------------------------------

/** Lowercased, trimmed, de-duplicated, sorted, comma-joined: how Dataverse lists are compared. */
export function normalizeList(value: unknown): string {
  if (value === null || value === undefined) return "";
  const items = typeof value === "string" ? value.split(",") : Array.isArray(value) ? value : [value];
  return [...new Set(items.map((item) => String(item).trim().toLowerCase()).filter(Boolean))].sort().join(",");
}
function same(a: unknown, b: unknown): boolean {
  const empty = (v: unknown) => v === null || v === undefined || v === "";
  if (empty(a) && empty(b)) return true;
  return String(a) === String(b);
}
type Fields = Record<string, unknown>;
function differing(want: Fields, have: any): Fields {
  const diff: Fields = {};
  for (const [key, value] of Object.entries(want)) {
    if (!same(value, have?.[key])) diff[key] = value;
  }
  return diff;
}
function describeDiff(diff: Fields, have: any): string {
  return Object.keys(diff).map((key) => (key === "content" ? "content" : `${key}: '${have?.[key] ?? ""}' -> '${diff[key] ?? ""}'`)).join("; ");
}
/** Keeps only the keys whose value is given, so an omitted manifest value never clears one in the environment. */
function given(fields: Fields): Fields {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}
function esc(value: string): string {
  return value.replace(/'/g, "''");
}
function shortType(typeName: string): string {
  return typeName.replace(/^.*\./, "");
}

/** The environment host as compared with the allow-list: lowercase, without the .api. part of an API URL. */
export function environmentHost(urlOrHost: string): string {
  const text = urlOrHost.trim().toLowerCase();
  let host = text;
  try {
    host = new URL(text.includes("://") ? text : `https://${text}`).host;
  } catch {
    // keep the text as it is
  }
  return host.replace(/\.api\.(crm\d*\.dynamics\.com)$/, ".$1").replace(/\/+$/, "");
}

export function parseAllowedEnvironments(value: string | undefined): string[] {
  return (value ?? "").split(/[,;\s]+/).map((item) => item.trim()).filter(Boolean).map(environmentHost);
}

// --- Dataverse access ---------------------------------------------------------------------------

/** What the deployer needs from Dataverse; tests replace it. */
export interface RegistrationApi {
  /** A GET of an entity set or row, with OData query options; lists follow @odata.nextLink. */
  get(pathAndEntity: string, query?: Record<string, string>): Promise<any>;
  list(entitySet: string, query: Record<string, string>): Promise<any[]>;
  /** Creates a row and returns its id. */
  create(entitySet: string, body: Fields): Promise<string>;
  update(rowPath: string, body: Fields): Promise<void>;
  remove(rowPath: string): Promise<void>;
}

function queryString(query?: Record<string, string>): string {
  const parts = Object.entries(query ?? {}).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

export class DataverseRegistrationApi implements RegistrationApi {
  constructor(private readonly client: DataverseClient, private readonly solutionUniqueName: string) {}

  get(pathAndEntity: string, query?: Record<string, string>): Promise<any> {
    return this.client.get(`${pathAndEntity}${queryString(query)}`);
  }

  async list(entitySet: string, query: Record<string, string>): Promise<any[]> {
    const items: any[] = [];
    let page: any = await this.client.get(`${entitySet}${queryString(query)}`);
    const origin = new URL(this.client.getActiveEnvironment()).host.toLowerCase();
    for (;;) {
      items.push(...(page?.value ?? []));
      const next: string | undefined = page?.["@odata.nextLink"];
      if (!next) return items;
      if (new URL(next).host.toLowerCase() !== origin) throw new Error(`refused to follow a next link to another host (${new URL(next).host}).`);
      page = await this.client.get(next);
    }
  }

  async create(entitySet: string, body: Fields): Promise<string> {
    const { headers } = await this.client.writeInSolution("post", entitySet, this.solutionUniqueName, body);
    const location = headers["odata-entityid"] ?? "";
    const match = /\(([0-9a-fA-F-]{36})\)\s*$/.exec(location);
    if (!match) throw new Error(`created, but no id came back for ${entitySet}.`);
    return match[1];
  }

  async update(rowPath: string, body: Fields): Promise<void> {
    await this.client.writeInSolution("patch", rowPath, this.solutionUniqueName, body);
  }

  async remove(rowPath: string): Promise<void> {
    await this.client.writeInSolution("delete", rowPath, this.solutionUniqueName);
  }
}

// --- The deployment -----------------------------------------------------------------------------

export interface DeployRequest {
  manifestPath: string;
  assemblyPath?: string;
  solutionUniqueName: string;
  environmentUrl: string;
  apply: boolean;
  removeUnlisted: boolean;
  allowMissingTypes: boolean;
}

export interface DeployLine {
  kind: string;
  name: string;
  status: string;
  detail?: string;
}

export interface DeployResult {
  ok: boolean;
  apply: boolean;
  environment: string;
  solution: string;
  manifest?: string;
  assembly?: { path: string; name: string; version: string; publicKeyToken: string; bytes: number };
  signedInAs?: string;
  lines: DeployLine[];
  warnings: string[];
  error?: string;
  /** After an applied run: what a fresh read still finds different from the manifest (empty when all landed). */
  remainingDifferences?: DeployLine[];
}

export interface PluginDeployerOptions {
  /** The working folder: the manifest and the dll are read from inside it. Default process.cwd(). */
  workDir?: string;
  /** Hosts that may be written to. Default: DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS. */
  allowedEnvironments?: string[];
  log?: (line: string) => void;
}

class Stop extends Error {}

/**
 * Runs deploy_plugins. One deployment at a time per process, because parallel sessions share
 * the environment and the working folder.
 */
export class PluginDeployer {
  private readonly workDir: string;
  private readonly allowed: string[];
  private readonly log: (line: string) => void;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(options: PluginDeployerOptions = {}) {
    this.workDir = options.workDir ?? process.cwd();
    this.allowed = options.allowedEnvironments ?? parseAllowedEnvironments(process.env[ALLOWED_ENVIRONMENTS_VARIABLE]);
    this.log = options.log ?? ((line) => console.error(line));
  }

  get allowedEnvironments(): string[] {
    return [...this.allowed];
  }

  get workFolder(): string {
    return this.workDir;
  }

  run(request: DeployRequest, api: RegistrationApi): Promise<DeployResult> {
    const result = this.queue.then(async () => {
      const first = await this.runOnce(request, api);
      if (request.apply && first.ok) {
        // Read back: a fresh plan of the same manifest must find nothing left to do.
        const check = await this.runOnce({ ...request, apply: false }, api);
        first.remainingDifferences = check.lines.filter((line) => line.status.startsWith("would ") || line.status === "failed");
        first.warnings.push(...check.warnings.filter((w) => !first.warnings.includes(w)));
        if (!check.ok || first.remainingDifferences.length > 0) {
          first.ok = false;
          first.error = "The read-back after the deployment still finds differences from the manifest; see remainingDifferences.";
        }
      }
      return first;
    });
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async runOnce(request: DeployRequest, api: RegistrationApi): Promise<DeployResult> {
    const apply = request.apply;
    const verb = apply ? { create: "created", update: "updated", delete: "deleted" } : { create: "would create", update: "would update", delete: "would delete" };
    const result: DeployResult = { ok: false, apply, environment: request.environmentUrl, solution: request.solutionUniqueName, lines: [], warnings: [] };
    const line = (kind: string, name: string, status: string, detail?: string) => {
      result.lines.push(detail ? { kind, name, status, detail } : { kind, name, status });
    };
    let failed = false;
    const planId = () => `(new-${randomUUID().slice(0, 8)})`;
    const isPlanned = (id: string | undefined) => !id || id.startsWith("(new-");
    const write = async <T>(action: () => Promise<T>): Promise<T> => {
      if (!apply) throw new Error("internal error: a write was attempted without apply.");
      return action();
    };

    try {
      // Environment
      const host = environmentHost(request.environmentUrl || "");
      if (!request.environmentUrl) throw new Stop("No Dataverse environment is selected.");
      if (apply && !this.allowed.includes(host)) {
        throw new Stop(this.allowed.length === 0
          ? `${ALLOWED_ENVIRONMENTS_VARIABLE} is not set, so no environment may be written to. List the development environments (hosts or URLs, comma-separated) where this server runs.`
          : `${host} is not in ${ALLOWED_ENVIRONMENTS_VARIABLE} (${this.allowed.join(", ")}); plug-ins are deployed to development environments only.`);
      }
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(request.solutionUniqueName)) throw new Stop(`'${request.solutionUniqueName}' is not a solution unique name.`);

      // Manifest
      const manifestFile = resolveFileInWorkDir(this.workDir, request.manifestPath, "manifestPath");
      result.manifest = manifestFile.relative;
      let m: Manifest;
      try {
        m = JSON.parse(fs.readFileSync(manifestFile.absolute, "utf8"));
      } catch (error: any) {
        throw new Stop(error?.code === "ENOENT" ? `No manifest at ${manifestFile.relative}.` : `The manifest ${manifestFile.relative} is not valid JSON: ${error?.message}`);
      }
      const manifestErrors = validateManifest(m);
      if (manifestErrors.length) throw new Stop(`The manifest has errors:\n- ${manifestErrors.join("\n- ")}`);
      const steps = m.steps ?? [];
      const customApis = m.customApis ?? [];
      const typeNames = m.pluginTypes.map((t) => t.typeName);

      // Assembly
      const dll = request.assemblyPath
        ? resolveFileInWorkDir(this.workDir, request.assemblyPath, "assemblyPath")
        : m.assembly.path
          ? resolveFileInWorkDir(this.workDir, m.assembly.path, "assembly.path in the manifest", path.dirname(manifestFile.absolute))
          : (() => { throw new Stop("Give assemblyPath, or assembly.path in the manifest (relative to the manifest)."); })();
      if (!fs.existsSync(dll.absolute)) throw new Stop(`No dll at ${dll.relative}. Build the project first (dotnet build -c Release).`);
      const bytes = fs.readFileSync(dll.absolute);
      let info: AssemblyInfo;
      try {
        info = readAssemblyInfo(bytes);
      } catch (error: any) {
        throw new Stop(`${dll.relative}: ${error?.message}`);
      }
      result.assembly = { path: dll.relative, name: info.name, version: info.version, publicKeyToken: info.publicKeyToken, bytes: bytes.length };
      if (!info.publicKeyToken) throw new Stop(`${dll.relative} is not strong-named; Dataverse needs a signed assembly.`);
      if (info.name !== m.assembly.name) throw new Stop(`The dll is ${info.name}, the manifest says ${m.assembly.name}.`);
      const publicTypes = new Set(info.types.filter((t) => t.publicConcrete).map((t) => t.fullName));
      const notInDll = typeNames.filter((t) => !publicTypes.has(t));
      if (notInDll.length) throw new Stop(`Not a public, non-abstract class in the dll: ${notInDll.join(", ")}.`);
      const content = bytes.toString("base64");

      // Environment state
      const who = await api.get("WhoAmI");
      const me = await api.get(`systemusers(${who.UserId})`, { $select: "fullname,domainname,applicationid" });
      result.signedInAs = `${me.fullname}${me.applicationid ? ` (application ${me.applicationid})` : me.domainname ? ` (${me.domainname})` : ""}`;
      const solutions = await api.list("solutions", { $select: "solutionid,uniquename,ismanaged", $filter: `uniquename eq '${esc(request.solutionUniqueName)}'` });
      if (solutions.length !== 1) throw new Stop(`Solution ${request.solutionUniqueName} was not found in the environment.`);
      if (solutions[0].ismanaged) throw new Stop(`Solution ${request.solutionUniqueName} is managed; deploy into an unmanaged solution.`);
      const solutionId = solutions[0].solutionid;
      const checkInSolution = async (kind: string, name: string, id: string) => {
        const found = await api.list("solutioncomponents", { $select: "solutioncomponentid", $filter: `_solutionid_value eq ${solutionId} and objectid eq ${id}`, $top: "1" });
        if (found.length === 0) {
          result.warnings.push(`${kind} ${name} exists but is not in solution ${request.solutionUniqueName}; add it (maker portal: Add existing, or add_solution_component) so the export carries it.`);
        }
      };

      // 1. Assembly
      const assemblyName = m.assembly.name;
      const envAssemblies = await api.list("pluginassemblies", {
        $select: "pluginassemblyid,name,version,culture,publickeytoken,isolationmode,sourcetype,description,modifiedon",
        $filter: `name eq '${esc(assemblyName)}'`
      });
      const wantAssembly = given({
        isolationmode: CODES.isolationMode[m.assembly.isolationMode],
        sourcetype: CODES.sourceType[m.assembly.sourceType],
        description: m.assembly.description
      });
      let assemblyId: string;
      if (envAssemblies.length > 1) {
        line("assembly", assemblyName, "failed", `${envAssemblies.length} assemblies with this name`);
        throw new Stop(`${envAssemblies.length} assemblies named ${assemblyName} are registered.`);
      } else if (envAssemblies.length === 0) {
        const detail = `${m.assembly.isolationMode}, ${m.assembly.sourceType}, version ${info.version}, ${bytes.length} bytes`;
        if (!apply) {
          assemblyId = planId();
        } else {
          assemblyId = await write(() => api.create("pluginassemblies", {
            name: assemblyName, content, version: info.version, culture: info.culture, publickeytoken: info.publicKeyToken, ...wantAssembly
          }));
        }
        line("assembly", assemblyName, verb.create, detail);
      } else {
        const e = envAssemblies[0];
        assemblyId = e.pluginassemblyid;
        await checkInSolution("Assembly", assemblyName, assemblyId);
        const diff = differing(wantAssembly, e);
        const envContent: string = (await api.get(`pluginassemblies(${assemblyId})`, { $select: "content" }))?.content ?? "";
        if (envContent !== content) {
          let envTypes: string[] = [];
          try {
            envTypes = readAssemblyInfo(Buffer.from(envContent, "base64")).types.map((t) => t.fullName);
          } catch {
            result.warnings.push("The dll registered in the environment could not be read; its types were not compared.");
          }
          const newTypes = new Set(info.types.map((t) => t.fullName));
          const gone = envTypes.filter((t) => !newTypes.has(t));
          if (gone.length > 0 && !request.allowMissingTypes) {
            line("assembly", assemblyName, "failed", `the environment's dll defines ${gone.length} type(s) the new dll lacks: ${gone.slice(0, 10).join(", ")}${gone.length > 10 ? ", ..." : ""}`);
            const why = "The environment runs code this dll does not have (deployed from another branch?). Merge that code first, or pass allowMissingTypes knowingly.";
            if (apply) throw new Stop(why);
            failed = true;
            result.warnings.push(`${why} The plan goes on, but applying it would stop here.`);
          }
          diff.content = content;
          if (e.version !== info.version) {
            diff.version = info.version;
            const [em, en] = String(e.version).split(".");
            const [nm, nn] = info.version.split(".");
            if (em !== nm || en !== nn) {
              result.warnings.push(`The assembly's major.minor version changes (${e.version} -> ${info.version}); Dataverse treats that as a new assembly, not an update. Keep major.minor, or register it as a new assembly by hand.`);
            }
          }
        }
        if (Object.keys(diff).length === 0) line("assembly", assemblyName, "unchanged");
        else {
          if (apply) await write(() => api.update(`pluginassemblies(${assemblyId})`, diff));
          line("assembly", assemblyName, verb.update, describeDiff(diff, e));
        }
      }

      // 2. Plug-in types
      const envTypes = isPlanned(assemblyId) ? [] : await api.list("plugintypes", {
        $select: "plugintypeid,typename,name,friendlyname", $filter: `_pluginassemblyid_value eq ${assemblyId}`
      });
      const typeIds = new Map<string, string>();
      for (const typeName of typeNames) {
        const existing = envTypes.find((t) => t.typename === typeName);
        if (existing) {
          typeIds.set(typeName, existing.plugintypeid);
          line("plugin type", typeName, "unchanged");
          continue;
        }
        try {
          const id = apply
            ? await write(() => api.create("plugintypes", {
                typename: typeName, name: typeName, friendlyname: randomUUID(), description: "",
                "pluginassemblyid@odata.bind": `/pluginassemblies(${assemblyId})`
              }))
            : planId();
          typeIds.set(typeName, id);
          line("plugin type", typeName, verb.create);
        } catch (error: any) {
          failed = true;
          line("plugin type", typeName, "failed", error?.message);
        }
      }
      const otherTypes = envTypes.filter((t) => !typeNames.includes(t.typename));
      if (otherTypes.length > 0) {
        result.warnings.push(`${otherTypes.length} other plug-in type(s) of this assembly are registered and not in the manifest; they and their steps are left as they are.`);
      }

      // 3. Custom APIs
      if (customApis.length > 0) {
        const envApis: any[] = [];
        for (let i = 0; i < customApis.length; i += 10) {
          const filter = customApis.slice(i, i + 10).map((a) => `uniquename eq '${esc(a.uniqueName)}'`).join(" or ");
          envApis.push(...await api.list("customapis", {
            $select: "customapiid,uniquename,name,displayname,description,bindingtype,boundentitylogicalname,isfunction,isprivate,allowedcustomprocessingsteptype,workflowsdkstepenabled,_plugintypeid_value",
            $filter: filter,
            $expand: "CustomAPIRequestParameters($select=customapirequestparameterid,uniquename,name,displayname,description,type,isoptional,logicalentityname)," +
              "CustomAPIResponseProperties($select=customapiresponsepropertyid,uniquename,name,displayname,description,type,logicalentityname)"
          }));
        }
        for (const a of customApis) {
          const u = a.uniqueName;
          let typeId: string | null = null;
          if (a.pluginType) {
            typeId = typeIds.get(a.pluginType) ?? null;
            if (!typeId) {
              failed = true;
              line("custom api", u, "skipped", `plug-in type ${a.pluginType} failed`);
              continue;
            }
          }
          const mutable = given({ name: a.name ?? u, displayname: a.displayName ?? a.name ?? u, description: a.description, isprivate: Boolean(a.isPrivate) });
          const immutable: Fields = {
            bindingtype: CODES.bindingType[a.bindingType],
            boundentitylogicalname: a.boundEntityLogicalName ?? null,
            isfunction: Boolean(a.isFunction),
            allowedcustomprocessingsteptype: CODES.stepType[a.allowedCustomProcessingStepType],
            workflowsdkstepenabled: Boolean(a.workflowSdkStepEnabled)
          };
          const summary = `${a.bindingType}${a.boundEntityLogicalName ? ` ${a.boundEntityLogicalName}` : ""}, ${a.isFunction ? "function" : "action"}, ${a.isPrivate ? "private" : "public"}, steps ${a.allowedCustomProcessingStepType}`;
          const existing = envApis.find((e) => e.uniquename === u);
          let apiId: string;
          if (!existing) {
            if (!apply) {
              apiId = planId();
            } else {
              try {
                const body: Fields = { uniquename: u, ...mutable, ...immutable };
                if (!a.boundEntityLogicalName) delete body.boundentitylogicalname;
                if (typeId) body["PluginTypeId@odata.bind"] = `/plugintypes(${typeId})`;
                apiId = await write(() => api.create("customapis", body));
              } catch (error: any) {
                failed = true;
                line("custom api", u, "failed", error?.message);
                continue;
              }
            }
            line("custom api", u, verb.create, summary);
          } else {
            apiId = existing.customapiid;
            await checkInSolution("Custom API", u, apiId);
            const bad = differing(immutable, existing);
            if (Object.keys(bad).length > 0) {
              failed = true;
              line("custom api", u, "failed", `cannot be updated; delete and re-create it by hand: ${describeDiff(bad, existing)}`);
            } else {
              const diff = differing(mutable, existing);
              const typeChanged = !same(typeId, existing._plugintypeid_value);
              const details = [describeDiff(diff, existing), typeChanged ? `plug-in type: '${existing._plugintypeid_value ?? ""}' -> '${typeId ?? ""}'` : ""].filter(Boolean).join("; ");
              if (Object.keys(diff).length === 0 && !typeChanged) line("custom api", u, "unchanged");
              else {
                try {
                  if (apply) {
                    const body: Fields = { ...diff };
                    if (typeChanged) body["PluginTypeId@odata.bind"] = typeId ? `/plugintypes(${typeId})` : null;
                    await write(() => api.update(`customapis(${apiId})`, body));
                  }
                  line("custom api", u, verb.update, details);
                } catch (error: any) {
                  failed = true;
                  line("custom api", u, "failed", error?.message);
                }
              }
            }
          }
          for (const collection of ["requestParameters", "responseProperties"] as const) {
            const isRequest = collection === "requestParameters";
            const kind = isRequest ? "api parameter" : "api property";
            const entitySet = isRequest ? "customapirequestparameters" : "customapiresponseproperties";
            const idField = isRequest ? "customapirequestparameterid" : "customapiresponsepropertyid";
            const envList: any[] = existing ? (isRequest ? existing.CustomAPIRequestParameters : existing.CustomAPIResponseProperties) ?? [] : [];
            const wanted = a[collection] ?? [];
            for (const p of wanted) {
              const label = `${u}.${p.uniqueName}`;
              const pMutable = given({ name: p.name ?? p.uniqueName, displayname: p.displayName ?? p.name ?? p.uniqueName, description: p.description });
              const pImmutable: Fields = { type: CODES.fieldType[p.type], logicalentityname: p.logicalEntityName ?? null };
              if (isRequest) pImmutable.isoptional = Boolean(p.isOptional);
              const pSummary = `${p.type}${p.logicalEntityName ? ` (${p.logicalEntityName})` : ""}${isRequest && p.isOptional ? ", optional" : ""}`;
              const e = envList.find((x) => x.uniquename === p.uniqueName);
              if (!e) {
                try {
                  if (apply && !isPlanned(apiId)) {
                    const body: Fields = { uniquename: p.uniqueName, ...pMutable, ...pImmutable, "CustomAPIId@odata.bind": `/customapis(${apiId})` };
                    if (!p.logicalEntityName) delete body.logicalentityname;
                    await write(() => api.create(entitySet, body));
                  }
                  line(kind, label, verb.create, pSummary);
                } catch (error: any) {
                  failed = true;
                  line(kind, label, "failed", error?.message);
                }
                continue;
              }
              const bad = differing(pImmutable, e);
              if (Object.keys(bad).length > 0) {
                failed = true;
                line(kind, label, "failed", `cannot be updated; delete and re-create it by hand: ${describeDiff(bad, e)}`);
                continue;
              }
              const diff = differing(pMutable, e);
              if (Object.keys(diff).length === 0) {
                line(kind, label, "unchanged");
                continue;
              }
              try {
                if (apply) await write(() => api.update(`${entitySet}(${e[idField]})`, diff));
                line(kind, label, verb.update, describeDiff(diff, e));
              } catch (error: any) {
                failed = true;
                line(kind, label, "failed", error?.message);
              }
            }
            for (const e of envList.filter((x) => !wanted.some((p) => p.uniqueName === x.uniquename))) {
              line(kind, `${u}.${e.uniquename}`, "unlisted", "in the environment, not in the manifest; left as it is");
            }
          }
        }
      }

      // 4. Steps and 5. images (only the steps of the listed plug-in types)
      const messageIds = new Map<string, string | null>();
      const filterIds = new Map<string, string | null>();
      const messageId = async (message: string) => {
        if (!messageIds.has(message)) {
          const found = await api.list("sdkmessages", { $select: "sdkmessageid", $filter: `name eq '${esc(message)}'` });
          messageIds.set(message, found.length === 1 ? found[0].sdkmessageid : null);
        }
        return messageIds.get(message) ?? null;
      };
      const filterId = async (message: string, entity: string) => {
        const key = `${message}|${entity}`;
        if (!filterIds.has(key)) {
          const found = await api.list("sdkmessagefilters", {
            $select: "sdkmessagefilterid,iscustomprocessingstepallowed",
            $filter: `primaryobjecttypecode eq '${esc(entity)}' and sdkmessageid/name eq '${esc(message)}'`
          });
          filterIds.set(key, found.length === 1 && found[0].iscustomprocessingstepallowed ? found[0].sdkmessagefilterid : null);
        }
        return filterIds.get(key) ?? null;
      };

      // Handlers: the listed plug-in types and the service endpoints the manifest owns.
      const handlerIds = new Map<string, string>();
      for (const [typeName, id] of typeIds) handlerIds.set(`type:${typeName}`, id);
      const endpointNames = [...new Set([...(m.serviceEndpoints ?? []).map((e) => e.name), ...steps.filter((x) => x.serviceEndpoint).map((x) => x.serviceEndpoint as string)])];
      for (const name of endpointNames) {
        const found = await api.list("serviceendpoints", { $select: "serviceendpointid,name,contract", $filter: `name eq '${esc(name)}'` });
        if (found.length === 1) {
          handlerIds.set(`endpoint:${name}`, found[0].serviceendpointid);
          line("service endpoint", name, "unchanged", "registered; deploy_plugins does not create or change endpoints");
        } else {
          failed = true;
          line("service endpoint", name, "failed", found.length === 0 ? "no service endpoint (webhook) with this name; register it once by hand (it holds a URL and a key)" : `${found.length} endpoints with this name`);
        }
      }
      const envSteps: any[] = [];
      const handlersToRead = [
        ...envTypes.filter((t) => typeNames.includes(t.typename)).map((t) => ({ key: `type:${t.typename}`, id: t.plugintypeid as string })),
        ...endpointNames.filter((n) => handlerIds.has(`endpoint:${n}`)).map((n) => ({ key: `endpoint:${n}`, id: handlerIds.get(`endpoint:${n}`) as string }))
      ];
      for (const h of handlersToRead) {
        const found = await api.list("sdkmessageprocessingsteps", {
          $select: "sdkmessageprocessingstepid,name,description,stage,mode,rank,filteringattributes,asyncautodelete,supporteddeployment,statecode,_eventhandler_value,_impersonatinguserid_value",
          $filter: `_eventhandler_value eq ${h.id}`,
          $expand: "sdkmessageid($select=name),sdkmessagefilterid($select=primaryobjecttypecode)," +
            "sdkmessageprocessingstepid_sdkmessageprocessingstepimage($select=sdkmessageprocessingstepimageid,name,entityalias,imagetype,attributes,messagepropertyname,description)"
        });
        envSteps.push(...found.map((step) => ({ ...step, handlerKey: h.key })));
      }
      const matched = new Set<string>();

      for (const s of steps) {
        const handlerKey = s.serviceEndpoint ? `endpoint:${s.serviceEndpoint}` : `type:${s.pluginType}`;
        const handlerName = s.serviceEndpoint ?? (s.pluginType as string);
        const label = `${s.id} ${s.message} of ${s.primaryEntity} (${s.serviceEndpoint ? `endpoint ${s.serviceEndpoint}` : shortType(handlerName)})`;
        const handlerId = handlerIds.get(handlerKey);
        if (!handlerId) {
          failed = true;
          line("step", label, "skipped", s.serviceEndpoint ? "its service endpoint was not found" : "its plug-in type failed");
          continue;
        }
        const msgId = await messageId(s.message);
        const onNoTable = s.primaryEntity === NO_TABLE;
        const fltId = await filterId(s.message, s.primaryEntity);
        if (!msgId || (!fltId && !onNoTable)) {
          failed = true;
          line("step", label, "failed", `message ${s.message} on ${s.primaryEntity} was not found or does not allow custom steps`);
          continue;
        }
        const filtering = normalizeList(s.filteringAttributes);
        const want: Fields = given({
          stage: s.stage,
          mode: CODES.mode[s.mode],
          filteringattributes: filtering || null,
          asyncautodelete: Boolean(s.asyncAutoDelete),
          supporteddeployment: 0,
          name: s.name,
          description: s.description,
          rank: s.rank
        });
        const summary = `stage ${s.stage}, ${s.mode}${filtering ? `, filtering ${filtering}` : ", no filtering attributes"}`;
        const candidates = envSteps.filter((x) => x.handlerKey === handlerKey && x.sdkmessageid?.name === s.message && stepTable(x) === s.primaryEntity);
        let stepId: string;
        let envImages: any[] = [];
        if (candidates.length === 0) {
          if (!apply) {
            stepId = planId();
          } else {
            try {
              const body: Fields = { ...want };
              if (body.name === undefined) body.name = `${handlerName}: ${s.message} of ${s.primaryEntity}`;
              if (body.rank === undefined) body.rank = 1;
              if (!filtering) delete body.filteringattributes;
              body["sdkmessageid@odata.bind"] = `/sdkmessages(${msgId})`;
              if (fltId) body["sdkmessagefilterid@odata.bind"] = `/sdkmessagefilters(${fltId})`;
              if (s.serviceEndpoint) body["eventhandler_serviceendpoint@odata.bind"] = `/serviceendpoints(${handlerId})`;
              else body["eventhandler_plugintype@odata.bind"] = `/plugintypes(${handlerId})`;
              stepId = await write(() => api.create("sdkmessageprocessingsteps", body));
            } catch (error: any) {
              failed = true;
              line("step", label, "failed", error?.message);
              continue;
            }
          }
          line("step", label, verb.create, summary);
        } else {
          if (candidates.length > 1) result.warnings.push(`Step ${s.id}: ${candidates.length} registered steps match; the first is compared, the others are reported as unlisted.`);
          const x = candidates[0];
          stepId = x.sdkmessageprocessingstepid;
          matched.add(stepId);
          envImages = x.sdkmessageprocessingstepid_sdkmessageprocessingstepimage ?? [];
          await checkInSolution("Step", s.id, stepId);
          if (x._impersonatinguserid_value) result.warnings.push(`Step ${s.id} runs as a specific user (${x._impersonatinguserid_value}); the manifest says the calling user. Left as it is.`);
          if (x.statecode === 1) result.warnings.push(`Step ${s.id} is disabled in the environment; deploy_plugins never changes a step's state.`);
          const have = { ...x, filteringattributes: normalizeList(x.filteringattributes) || null };
          const diff = differing(want, have);
          if (Object.keys(diff).length === 0) line("step", label, "unchanged");
          else {
            try {
              if (apply) await write(() => api.update(`sdkmessageprocessingsteps(${stepId})`, diff));
              line("step", label, verb.update, describeDiff(diff, have));
            } catch (error: any) {
              failed = true;
              line("step", label, "failed", error?.message);
            }
          }
        }

        const wantedImages = s.images ?? [];
        for (const i of wantedImages) {
          const imageLabel = `${s.id} ${i.name}`;
          // Create carries the new row's id in the "Id" output property; Update, Delete and others use "Target".
          const wantImage: Fields = {
            name: i.name,
            entityalias: i.entityAlias,
            imagetype: CODES.imageType[i.imageType],
            attributes: normalizeList(i.attributes),
            messagepropertyname: s.message === "Create" ? "id" : "Target"
          };
          const imageSummary = `${i.imageType}, alias ${i.entityAlias}, attributes ${wantImage.attributes || "(all)"}`;
          const e = envImages.find((x) => x.name === i.name);
          if (!e) {
            try {
              if (apply && !isPlanned(stepId)) {
                await write(() => api.create("sdkmessageprocessingstepimages", { ...wantImage, "sdkmessageprocessingstepid@odata.bind": `/sdkmessageprocessingsteps(${stepId})` }));
              }
              line("step image", imageLabel, verb.create, imageSummary);
            } catch (error: any) {
              failed = true;
              line("step image", imageLabel, "failed", error?.message);
            }
            continue;
          }
          // The property name is compared without case: the Plugin Registration Tool writes "id", others "Id".
          const haveImage = { ...e, attributes: normalizeList(e.attributes), messagepropertyname: sameText(e.messagepropertyname, wantImage.messagepropertyname) ? wantImage.messagepropertyname : e.messagepropertyname };
          const diff = differing(wantImage, haveImage);
          if (Object.keys(diff).length === 0) {
            line("step image", imageLabel, "unchanged");
            continue;
          }
          try {
            // Dataverse refuses a partial update of a step image ("An unexpected error occurred.",
            // 0x80040216), so the update carries every field of the image and the link to its step.
            if (apply) {
              await write(() => api.update(`sdkmessageprocessingstepimages(${e.sdkmessageprocessingstepimageid})`, {
                ...wantImage, "sdkmessageprocessingstepid@odata.bind": `/sdkmessageprocessingsteps(${stepId})`
              }));
            }
            line("step image", imageLabel, verb.update, describeDiff(diff, haveImage));
          } catch (error: any) {
            failed = true;
            line("step image", imageLabel, "failed", error?.message);
          }
        }
        for (const e of envImages.filter((x) => !wantedImages.some((i) => i.name === x.name))) {
          const imageLabel = `${s.id} ${e.name}`;
          if (!request.removeUnlisted) {
            line("step image", imageLabel, "unlisted", "not in the manifest; removeUnlisted deletes it");
            continue;
          }
          try {
            if (apply) await write(() => api.remove(`sdkmessageprocessingstepimages(${e.sdkmessageprocessingstepimageid})`));
            line("step image", imageLabel, verb.delete, "not in the manifest");
          } catch (error: any) {
            failed = true;
            line("step image", imageLabel, "failed", error?.message);
          }
        }
      }
      for (const x of envSteps.filter((step) => !matched.has(step.sdkmessageprocessingstepid))) {
        if (x.stage === CUSTOM_API_MAIN_OPERATION_STAGE) continue; // the Main Operation step Dataverse makes for a Custom API
        const stepLabel = `${x.name} [${x.sdkmessageid?.name ?? "?"} of ${stepTable(x)}, stage ${x.stage}]`;
        if (!request.removeUnlisted) {
          line("step", stepLabel, "unlisted", "not in the manifest; removeUnlisted deletes it");
          continue;
        }
        try {
          if (apply) await write(() => api.remove(`sdkmessageprocessingsteps(${x.sdkmessageprocessingstepid})`));
          line("step", stepLabel, verb.delete, "not in the manifest (with its images)");
        } catch (error: any) {
          failed = true;
          line("step", stepLabel, "failed", error?.message);
        }
      }

      result.ok = !failed && !result.lines.some((l) => l.status === "failed" || l.status === "skipped");
      if (!result.ok && !result.error) result.error = "Some registrations failed; see the lines with status failed or skipped.";
      this.log(`deploy_plugins: ${apply ? "applied" : "planned"} ${result.manifest} in ${host}: ${result.ok ? "ok" : "with failures"}`);
      return result;
    } catch (error: any) {
      result.ok = false;
      result.error = error?.message ?? String(error);
      return result;
    }
  }
}

// --- Export: a manifest from what is registered ---------------------------------------------------

function nameOf(codes: Record<string, number>, value: unknown): string {
  return Object.keys(codes).find((key) => codes[key] === value) ?? String(value);
}
function listOf(value: unknown): string[] {
  const normalized = normalizeList(value);
  return normalized ? normalized.split(",") : [];
}

export interface ExportResult {
  manifest: Manifest;
  /** What the manifest cannot carry (impersonation, configuration, disabled steps). */
  notes: string[];
}

/** The registration manifest of an assembly as it is registered in the environment. Read-only. */
export async function exportManifest(api: RegistrationApi, assemblyName: string, assemblyPath?: string, serviceEndpoints: string[] = []): Promise<ExportResult> {
  const notes: string[] = [];
  const assemblies = await api.list("pluginassemblies", {
    $select: "pluginassemblyid,name,isolationmode,sourcetype,description,version",
    $filter: `name eq '${esc(assemblyName)}'`
  });
  if (assemblies.length !== 1) {
    throw new Error(assemblies.length === 0 ? `No plug-in assembly named ${assemblyName} is registered.` : `${assemblies.length} assemblies named ${assemblyName} are registered.`);
  }
  const a = assemblies[0];
  const types = await api.list("plugintypes", { $select: "plugintypeid,typename", $filter: `_pluginassemblyid_value eq ${a.pluginassemblyid}`, $orderby: "typename" });
  const manifest: Manifest = {
    assembly: given({
      name: a.name,
      path: assemblyPath,
      isolationMode: nameOf(CODES.isolationMode, a.isolationmode),
      sourceType: nameOf(CODES.sourceType, a.sourcetype),
      description: a.description || undefined
    }) as Manifest["assembly"],
    pluginTypes: types.map((t) => ({ typeName: t.typename })),
    customApis: [],
    steps: []
  };
  const typeById = new Map<string, string>(types.map((t) => [t.plugintypeid, t.typename]));

  const handlers: Array<{ id: string; pluginType?: string; serviceEndpoint?: string; short: string }> =
    types.map((t) => ({ id: t.plugintypeid, pluginType: t.typename, short: shortType(t.typename) }));
  for (const name of serviceEndpoints) {
    const found = await api.list("serviceendpoints", { $select: "serviceendpointid,name", $filter: `name eq '${esc(name)}'` });
    if (found.length !== 1) throw new Error(found.length === 0 ? `No service endpoint named ${name} is registered.` : `${found.length} service endpoints are named ${name}.`);
    handlers.push({ id: found[0].serviceendpointid, serviceEndpoint: name, short: name.replace(/[^A-Za-z0-9_-]/g, "") });
  }
  if (serviceEndpoints.length) manifest.serviceEndpoints = serviceEndpoints.map((name) => ({ name }));

  for (const t of handlers) {
    const steps = await api.list("sdkmessageprocessingsteps", {
      $select: "sdkmessageprocessingstepid,name,description,stage,mode,rank,filteringattributes,asyncautodelete,statecode,configuration,_impersonatinguserid_value,_sdkmessageprocessingstepsecureconfigid_value",
      $filter: `_eventhandler_value eq ${t.id}`,
      $orderby: "stage,rank,name",
      $expand: "sdkmessageid($select=name),sdkmessagefilterid($select=primaryobjecttypecode)," +
        "sdkmessageprocessingstepid_sdkmessageprocessingstepimage($select=name,entityalias,imagetype,attributes)"
    });
    for (const s of steps) {
      if (s.stage === CUSTOM_API_MAIN_OPERATION_STAGE) continue;
      const message = s.sdkmessageid?.name;
      const entity = stepTable(s);
      const id = `${t.short}.${message}.${entity}`;
      if (s.statecode === 1) notes.push(`Step ${id} is disabled in this environment; the manifest does not carry a step's state.`);
      if (s._impersonatinguserid_value) notes.push(`Step ${id} runs as a specific user; the manifest does not carry impersonation (deploy_plugins leaves it as it is).`);
      if (s.configuration || s._sdkmessageprocessingstepsecureconfigid_value) notes.push(`Step ${id} has configuration; the manifest does not carry it (deploy_plugins leaves it as it is).`);
      const filtering = listOf(s.filteringattributes);
      manifest.steps!.push({
        id,
        ...(t.serviceEndpoint ? { serviceEndpoint: t.serviceEndpoint } : { pluginType: t.pluginType }),
        message,
        primaryEntity: entity,
        stage: s.stage,
        mode: nameOf(CODES.mode, s.mode),
        rank: s.rank,
        name: s.name,
        ...(s.description ? { description: s.description } : {}),
        ...(s.asyncautodelete ? { asyncAutoDelete: true } : {}),
        filteringAttributes: filtering,
        images: (s.sdkmessageprocessingstepid_sdkmessageprocessingstepimage ?? []).map((i: any) => ({
          name: i.name,
          entityAlias: i.entityalias,
          imageType: nameOf(CODES.imageType, i.imagetype),
          attributes: listOf(i.attributes)
        }))
      });
    }
  }

  if (types.length > 0) {
    const ids = types.map((t) => `_plugintypeid_value eq ${t.plugintypeid}`);
    for (let i = 0; i < ids.length; i += 10) {
      const apis = await api.list("customapis", {
        $select: "uniquename,name,displayname,description,bindingtype,boundentitylogicalname,isfunction,isprivate,allowedcustomprocessingsteptype,workflowsdkstepenabled,_plugintypeid_value",
        $filter: ids.slice(i, i + 10).join(" or "),
        $orderby: "uniquename",
        $expand: "CustomAPIRequestParameters($select=uniquename,name,displayname,description,type,isoptional,logicalentityname)," +
          "CustomAPIResponseProperties($select=uniquename,name,displayname,description,type,logicalentityname)"
      });
      for (const c of apis) {
        const field = (p: any, isRequest: boolean): ManifestApiField => ({
          uniqueName: p.uniquename,
          ...(p.name && p.name !== p.uniquename ? { name: p.name } : {}),
          ...(p.displayname ? { displayName: p.displayname } : {}),
          ...(p.description ? { description: p.description } : {}),
          type: nameOf(CODES.fieldType, p.type),
          ...(p.logicalentityname ? { logicalEntityName: p.logicalentityname } : {}),
          ...(isRequest ? { isOptional: Boolean(p.isoptional) } : {})
        });
        manifest.customApis!.push({
          uniqueName: c.uniquename,
          ...(c.name && c.name !== c.uniquename ? { name: c.name } : {}),
          ...(c.displayname ? { displayName: c.displayname } : {}),
          ...(c.description ? { description: c.description } : {}),
          pluginType: typeById.get(c._plugintypeid_value),
          bindingType: nameOf(CODES.bindingType, c.bindingtype),
          ...(c.boundentitylogicalname ? { boundEntityLogicalName: c.boundentitylogicalname } : {}),
          isFunction: Boolean(c.isfunction),
          isPrivate: Boolean(c.isprivate),
          allowedCustomProcessingStepType: nameOf(CODES.stepType, c.allowedcustomprocessingsteptype),
          workflowSdkStepEnabled: Boolean(c.workflowsdkstepenabled),
          requestParameters: (c.CustomAPIRequestParameters ?? []).map((p: any) => field(p, true)),
          responseProperties: (c.CustomAPIResponseProperties ?? []).map((p: any) => field(p, false))
        });
      }
    }
  }
  return { manifest, notes };
}

export function exportPluginManifestTool(server: McpServer, client: DataverseClient, deployer: PluginDeployer) {
  server.registerTool(
    "export_plugin_manifest",
    {
      title: "Export a Plug-in Registration Manifest",
      description:
        "Reads how a plug-in assembly is registered in the active Dataverse environment (its plug-in types, steps with filtering attributes and images, and the Custom APIs those types implement) and returns it as a registration manifest for deploy_plugins. " +
        "Use it to start the manifest of an assembly that has none, or to compare. Read-only in Dataverse; with outputPath it also writes the manifest into the working folder (never over an existing file unless overwrite is true). " +
        "Notes list what the manifest cannot carry: disabled steps, impersonation and step configuration.",
      inputSchema: {
        assemblyName: z.string().describe("The plug-in assembly's name as registered (for example DDSol.IS.Plugins)."),
        assemblyPath: z.string().optional().describe("assembly.path to put in the manifest: the built dll, relative to where the manifest will be."),
        outputPath: z.string().optional().describe("Write the manifest to this file, relative to the working folder."),
        overwrite: z.boolean().default(false).describe("Allow outputPath to replace an existing file."),
        serviceEndpoints: z.array(z.string()).default([]).describe("Names of service endpoints (webhooks) whose steps the manifest should also carry.")
      }
    },
    async (params) => {
      try {
        const { manifest, notes } = await exportManifest(new DataverseRegistrationApi(client, ""), params.assemblyName.trim(), params.assemblyPath, params.serviceEndpoints);
        const json = JSON.stringify(manifest, null, 2);
        let written = "";
        if (params.outputPath) {
          const target = resolveFileInWorkDir(deployer.workFolder, params.outputPath, "outputPath");
          if (fs.existsSync(target.absolute) && !params.overwrite) {
            throw new Error(`${target.relative} exists; pass overwrite: true to replace it.`);
          }
          fs.mkdirSync(path.dirname(target.absolute), { recursive: true });
          fs.writeFileSync(target.absolute, `${json}\n`, "utf8");
          written = ` Written to ${target.relative}.`;
        }
        const counts = `${manifest.pluginTypes.length} plug-in type(s), ${manifest.steps?.length ?? 0} step(s), ${manifest.customApis?.length ?? 0} Custom API(s)`;
        const text = [`Manifest of ${params.assemblyName} as registered in ${client.getActiveEnvironment()}: ${counts}.${written}`, ...notes.map((n) => `note: ${n}`), "", json].join("\n");
        return { content: [{ type: "text", text }] };
      } catch (error: any) {
        return { content: [{ type: "text", text: `Error exporting the manifest of ${params.assemblyName}: ${error?.message ?? error}` }], isError: true };
      }
    }
  );
}

// --- The tool -----------------------------------------------------------------------------------

export function summarizeDeploy(result: DeployResult): string {
  const counts = new Map<string, Map<string, number>>();
  for (const l of result.lines) {
    const byStatus = counts.get(l.kind) ?? new Map<string, number>();
    byStatus.set(l.status, (byStatus.get(l.status) ?? 0) + 1);
    counts.set(l.kind, byStatus);
  }
  const lines = [...counts].map(([kind, byStatus]) => `  ${kind}: ${[...byStatus].map(([status, n]) => `${n} ${status}`).join(", ")}`);
  const head = result.ok
    ? result.apply
      ? `Deployed ${result.manifest} to ${result.environment} in solution ${result.solution}; the read-back finds nothing left to do. Plug-in registrations take effect at once; no publish is needed.`
      : `Plan for ${result.manifest} in ${result.environment} (solution ${result.solution}); nothing was written. Call again with apply: true to deploy.`
    : `deploy_plugins ${result.apply ? "failed" : "could not plan"}: ${result.error}`;
  return [head, ...lines, ...result.warnings.map((w) => `warning: ${w}`)].join("\n");
}

export function deployPluginsTool(server: McpServer, client: DataverseClient, deployer: PluginDeployer) {
  server.registerTool(
    "deploy_plugins",
    {
      title: "Deploy Plug-ins and Custom APIs to a Development Environment",
      description:
        "Registers a plug-in assembly from a registration manifest (JSON) in the active Dataverse environment: the assembly content, its plug-in types, Custom APIs with their request parameters and response properties, steps (message, table, stage, mode, rank, filtering attributes) and step images. " +
        "It reads the environment first and writes only what differs; without apply: true it writes nothing and returns the plan. After an applied run it reads everything back and reports remainingDifferences (none when the deployment landed). " +
        "The manifest and the built dll are read from the working folder of this server (paths relative to it); build the project first. The dll's name, version, public key token and types are read from its metadata, nothing is loaded. " +
        "Every write carries the solution (MSCRM.SolutionUniqueName), so new components land in it. Writes go only to environments listed in DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS (development environments); a plan can be made anywhere. " +
        "Steps and Custom APIs not in the manifest are reported as unlisted and left alone unless removeUnlisted is set (steps and images of the listed plug-in types only; never Custom APIs, plug-in types or the assembly). A step's enabled or disabled state is never changed. Custom API properties Dataverse cannot update (binding, function, step type, parameter types) are reported as failed, not changed.",
      inputSchema: {
        manifestPath: z.string().describe("The registration manifest, relative to the working folder (for example Tools/PluginDeploy/qa-registration.json)."),
        assemblyPath: z.string().optional().describe("The built dll, relative to the working folder. Default: assembly.path in the manifest, relative to the manifest."),
        solutionUniqueName: z.string().optional().describe("The unmanaged solution that receives new components. Default: the solution context of this session."),
        apply: z.boolean().default(false).describe("false (default): read and return the plan, write nothing. true: deploy, then read back."),
        removeUnlisted: z.boolean().default(false).describe("Delete steps (with their images) of the listed plug-in types that the manifest does not list, and images of listed steps that it does not list."),
        allowMissingTypes: z.boolean().default(false).describe("Replace the assembly even when the dll registered in the environment defines types the new dll lacks (that code came from another branch).")
      }
    },
    async (params) => {
      const solutionUniqueName = params.solutionUniqueName?.trim() || client.getSolutionUniqueName();
      if (!solutionUniqueName) {
        return {
          content: [{ type: "text", text: "Error: no solution given and no solution context is set. Pass solutionUniqueName, or set the solution context with set_solution_context." }],
          isError: true
        };
      }
      const result = await deployer.run({
        manifestPath: params.manifestPath,
        assemblyPath: params.assemblyPath,
        solutionUniqueName,
        environmentUrl: client.getActiveEnvironment(),
        apply: params.apply,
        removeUnlisted: params.removeUnlisted,
        allowMissingTypes: params.allowMissingTypes
      }, new DataverseRegistrationApi(client, solutionUniqueName));
      return {
        content: [{ type: "text", text: `${summarizeDeploy(result)}\n\n${JSON.stringify(result, null, 2)}` }],
        ...(result.ok ? {} : { isError: true })
      };
    }
  );
}

// --- invoke_custom_api: run a Custom API, to check what a deployment does -------------------------

function functionLiteral(value: unknown): string {
  if (typeof value === "string") return `'${value.replace(/'/g, "''")}'`;
  return JSON.stringify(value);
}

export interface CustomApiCall {
  method: "GET" | "POST";
  path: string;
  body?: Record<string, unknown>;
}

/** The request for a Custom API: POST for an action, GET with parameter aliases for a function; bound ones go through their row or entity set. */
export function customApiRequest(
  api: { uniquename: string; isfunction: boolean; bindingtype: number },
  parameters: Record<string, unknown>,
  binding: { entitySetName?: string; recordId?: string }
): CustomApiCall {
  const name = api.uniquename;
  let prefix = "";
  if (api.bindingtype === 1) {
    if (!binding.entitySetName || !binding.recordId) throw new Error(`${name} is bound to a table: give entitySetName and recordId.`);
    prefix = `${binding.entitySetName}(${binding.recordId})/`;
  } else if (api.bindingtype === 2) {
    if (!binding.entitySetName) throw new Error(`${name} is bound to a table's entity set: give entitySetName.`);
    prefix = `${binding.entitySetName}/`;
  }
  const qualified = prefix ? `${prefix}Microsoft.Dynamics.CRM.${name}` : name;
  if (!api.isfunction) return { method: "POST", path: qualified, body: parameters };
  const names = Object.keys(parameters);
  const inline = names.map((key, i) => `${key}=@p${i}`).join(",");
  const aliases = names.map((key, i) => `@p${i}=${encodeURIComponent(functionLiteral(parameters[key]))}`).join("&");
  return { method: "GET", path: `${qualified}(${inline})${aliases ? `?${aliases}` : ""}` };
}

export function invokeCustomApiTool(server: McpServer, client: DataverseClient) {
  server.registerTool(
    "invoke_custom_api",
    {
      title: "Invoke a Custom API",
      description:
        "Runs a Custom API in the active environment and returns its response properties, to check what a deployed plug-in does. " +
        "It looks the Custom API up by unique name and sends an action as POST and a function as GET. A bound Custom API needs entitySetName (and recordId when bound to a row). " +
        "Parameters are Web API values: an EntityReference is an object like {\"@odata.type\": \"Microsoft.Dynamics.CRM.account\", \"accountid\": \"<guid>\"}; Money and Decimal are numbers; DateTime an ISO string. " +
        "The Custom API's plug-in runs with all its effects (it may write data), as when an app calls it.",
      inputSchema: {
        uniqueName: z.string().describe("The Custom API's unique name, for example ddsol_Recalculate."),
        parameters: z.record(z.any()).default({}).describe("Request parameters by unique name."),
        entitySetName: z.string().optional().describe("For a bound Custom API: the entity set of the table (for example accounts)."),
        recordId: z.string().optional().describe("For a Custom API bound to a row: the row's GUID.")
      }
    },
    async (params) => {
      try {
        const found = (await client.get(`customapis?$select=uniquename,isfunction,bindingtype,boundentitylogicalname&$filter=${encodeURIComponent(`uniquename eq '${esc(params.uniqueName.trim())}'`)}`)) as any;
        const api = found?.value?.[0];
        if (!api) throw new Error(`No Custom API with unique name ${params.uniqueName} in this environment.`);
        const call = customApiRequest(api, params.parameters ?? {}, { entitySetName: params.entitySetName, recordId: params.recordId });
        const response = call.method === "POST" ? await client.post(call.path, call.body ?? {}) : await client.get(call.path);
        const cleaned = Object.fromEntries(Object.entries(response ?? {}).filter(([key]) => !key.startsWith("@odata.context")));
        return { content: [{ type: "text", text: `${params.uniqueName} ran (${call.method} ${call.path.split("?")[0]}).\n\n${JSON.stringify(cleaned, null, 2)}` }] };
      } catch (error: any) {
        return { content: [{ type: "text", text: `Error invoking ${params.uniqueName}: ${error?.message ?? error}` }], isError: true };
      }
    }
  );
}

// --- push_pcf: a PCF control with pac pcf push, into the solution -------------------------------

/** Why an environment may not be written to, or null when it may. */
export function refusedEnvironment(environmentUrl: string, allowed: string[]): string | null {
  if (!environmentUrl) return "No Dataverse environment is selected.";
  const host = environmentHost(environmentUrl);
  if (allowed.length === 0) {
    return `${ALLOWED_ENVIRONMENTS_VARIABLE} is not set, so no environment may be written to. List the development environments (hosts or URLs, comma-separated) where this server runs.`;
  }
  return allowed.includes(host) ? null : `${host} is not in ${ALLOWED_ENVIRONMENTS_VARIABLE} (${allowed.join(", ")}); this tool writes to development environments only.`;
}

export function pushPcfTool(server: McpServer, client: DataverseClient, solutionSync: SolutionSync, deployer: PluginDeployer) {
  server.registerTool(
    "push_pcf",
    {
      title: "Push a PCF Control to a Development Environment",
      description:
        "Builds and imports a PCF code component with the Power Platform CLI ('pac pcf push --solution-unique-name <solution> --environment <active environment>') from a PCF project folder in the working folder, and adds it to the solution (never to a temporary PowerAppsTools_ solution). " +
        "Run 'npm ci' in the project folder first: pac builds the control with npm and MSBuild. Bump the control's version in ControlManifest.Input.xml before every push, or forms keep the old bundle. " +
        "Uses the same pac profile as sync_solution (with client-secret authentication the server's own profile 'ddsol-mcp' for the active environment), one pac command at a time; the client secret never appears in the result. " +
        "Writes only to environments listed in DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS. Returns the command, its exit code and the last 60 lines of pac's output.",
      inputSchema: {
        folder: z.string().describe("The PCF project folder (with the .pcfproj and node_modules), relative to the working folder."),
        solutionUniqueName: z.string().optional().describe("The unmanaged solution the control belongs to. Default: the solution context of this session."),
        incremental: z.boolean().default(false).describe("Push only changed files (pac --incremental)."),
        timeoutMinutes: z.number().min(1).max(120).optional().describe("Stop pac after this many minutes (default 20).")
      }
    },
    async (params) => {
      const solutionUniqueName = params.solutionUniqueName?.trim() || client.getSolutionUniqueName();
      if (!solutionUniqueName) {
        return { content: [{ type: "text", text: "Error: no solution given and no solution context is set. Pass solutionUniqueName, or set the solution context with set_solution_context." }], isError: true };
      }
      const environmentUrl = client.getActiveEnvironment();
      const refused = refusedEnvironment(environmentUrl, deployer.allowedEnvironments);
      if (refused) {
        return { content: [{ type: "text", text: `Error: push_pcf refused: ${refused}` }], isError: true };
      }
      const result = await solutionSync.pushPcf({ folder: params.folder, solutionUniqueName, environmentUrl, incremental: params.incremental, timeoutMinutes: params.timeoutMinutes });
      const head = result.ok
        ? `PCF control in ${result.folder} pushed to ${result.environment} in solution ${solutionUniqueName}. Forms show it after a browser refresh; if they still show the old bundle, the control version was not bumped.`
        : `push_pcf failed for ${params.folder}: ${result.error}`;
      return { content: [{ type: "text", text: `${head}\n\n${JSON.stringify(result, null, 2)}` }], ...(result.ok ? {} : { isError: true }) };
    }
  );
}

// --- deploy_web_resources: web resource files into the solution, then publish them --------------

const WEB_RESOURCE_TYPES: Record<string, number> = {
  ".htm": 1, ".html": 1, ".css": 2, ".js": 3, ".xml": 4, ".png": 5, ".jpg": 6, ".jpeg": 6, ".gif": 7, ".xap": 8,
  ".xsl": 9, ".xslt": 9, ".ico": 10, ".svg": 11, ".resx": 12
};

export interface WebResourceItem {
  path: string;
  name: string;
  displayName?: string;
  description?: string;
}

export interface WebResourceResult {
  ok: boolean;
  apply: boolean;
  environment: string;
  solution: string;
  lines: DeployLine[];
  warnings: string[];
  published?: string[];
  error?: string;
}

/** Plans or deploys web resources: creates missing ones, updates changed content, publishes what changed, reads back. */
export async function deployWebResources(
  client: Pick<DataverseClient, "get" | "writeInSolution" | "callAction">,
  workDir: string,
  items: WebResourceItem[],
  options: { solutionUniqueName: string; environmentUrl: string; apply: boolean; allowed: string[] }
): Promise<WebResourceResult> {
  const result: WebResourceResult = { ok: false, apply: options.apply, environment: options.environmentUrl, solution: options.solutionUniqueName, lines: [], warnings: [] };
  try {
    if (options.apply) {
      const refused = refusedEnvironment(options.environmentUrl, options.allowed);
      if (refused) throw new Error(refused);
    }
    if (items.length === 0) throw new Error("No web resources given.");
    const changedIds: string[] = [];
    const verb = options.apply ? { create: "created", update: "updated" } : { create: "would create", update: "would update" };
    for (const item of items) {
      const name = item.name.trim();
      if (!/^[A-Za-z0-9]+_[^\s]+$/.test(name)) {
        result.lines.push({ kind: "web resource", name, status: "failed", detail: "the name must start with the publisher prefix and an underscore (for example ddsol_PipeCalculation)" });
        continue;
      }
      let file;
      try {
        file = resolveFileInWorkDir(workDir, item.path, "path");
      } catch (error: any) {
        result.lines.push({ kind: "web resource", name, status: "failed", detail: error?.message });
        continue;
      }
      if (!fs.existsSync(file.absolute)) {
        result.lines.push({ kind: "web resource", name, status: "failed", detail: `no file at ${file.relative}` });
        continue;
      }
      const content = fs.readFileSync(file.absolute).toString("base64");
      const found = (await client.get(`webresourceset?$select=webresourceid,name,content,webresourcetype,displayname,ismanaged&$filter=${encodeURIComponent(`name eq '${esc(name)}'`)}`)) as any;
      const existing = found?.value?.[0];
      if (!existing) {
        const type = WEB_RESOURCE_TYPES[path.extname(file.absolute).toLowerCase()];
        if (!type) {
          result.lines.push({ kind: "web resource", name, status: "failed", detail: `cannot tell the web resource type from '${path.extname(file.absolute)}'` });
          continue;
        }
        if (options.apply) {
          try {
            const { headers } = await client.writeInSolution("post", "webresourceset", options.solutionUniqueName, given({
              name, displayname: item.displayName ?? name, description: item.description, webresourcetype: type, content
            }));
            const id = /\(([0-9a-fA-F-]{36})\)\s*$/.exec(headers["odata-entityid"] ?? "")?.[1];
            if (!id) throw new Error("created, but no id came back");
            changedIds.push(id);
          } catch (error: any) {
            result.lines.push({ kind: "web resource", name, status: "failed", detail: error?.message });
            continue;
          }
        }
        result.lines.push({ kind: "web resource", name, status: verb.create, detail: `from ${file.relative}, ${Buffer.byteLength(content, "base64")} bytes` });
        continue;
      }
      if (existing.ismanaged) result.warnings.push(`${name} is managed in this environment; an update adds an unmanaged layer.`);
      const want = given({ content, displayname: item.displayName, description: item.description });
      const diff = differing(want, existing);
      if (Object.keys(diff).length === 0) {
        result.lines.push({ kind: "web resource", name, status: "unchanged" });
        continue;
      }
      if (options.apply) {
        try {
          await client.writeInSolution("patch", `webresourceset(${existing.webresourceid})`, options.solutionUniqueName, diff);
          changedIds.push(existing.webresourceid);
        } catch (error: any) {
          result.lines.push({ kind: "web resource", name, status: "failed", detail: error?.message });
          continue;
        }
      }
      result.lines.push({ kind: "web resource", name, status: verb.update, detail: Object.keys(diff).map((k) => (k === "content" ? `content from ${file.relative}` : k)).join(", ") });
    }
    if (options.apply && changedIds.length > 0) {
      const xml = `<importexportxml><webresources>${changedIds.map((id) => `<webresource>{${id}}</webresource>`).join("")}</webresources></importexportxml>`;
      await client.callAction("PublishXml", { ParameterXml: xml });
      result.published = changedIds;
      // Read back: the stored content must be what was sent.
      for (const item of items) {
        const line = result.lines.find((l) => l.name === item.name.trim());
        if (!line || !["created", "updated"].includes(line.status)) continue;
        const back = (await client.get(`webresourceset?$select=content&$filter=${encodeURIComponent(`name eq '${esc(item.name.trim())}'`)}`)) as any;
        const sent = fs.readFileSync(resolveFileInWorkDir(workDir, item.path, "path").absolute).toString("base64");
        if (back?.value?.[0]?.content !== sent) {
          result.lines.push({ kind: "web resource", name: item.name.trim(), status: "failed", detail: "the read-back content differs from the file" });
        }
      }
    }
    result.ok = !result.lines.some((l) => l.status === "failed");
    if (!result.ok) result.error = "Some web resources failed; see the lines with status failed.";
    return result;
  } catch (error: any) {
    result.error = error?.message ?? String(error);
    return result;
  }
}

export function deployWebResourcesTool(server: McpServer, client: DataverseClient, deployer: PluginDeployer) {
  server.registerTool(
    "deploy_web_resources",
    {
      title: "Deploy Web Resources to a Development Environment",
      description:
        "Uploads web resource files from the working folder (JavaScript, HTML, CSS, images, …): updates the content of existing web resources by name, creates missing ones (type from the file extension) in the solution, then publishes only those web resources (PublishXml) and reads their content back. " +
        "Without apply: true it writes nothing and returns the plan (unchanged / would update / would create). Writes only to environments listed in DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS.",
      inputSchema: {
        webResources: z.array(z.object({
          path: z.string().describe("The file, relative to the working folder."),
          name: z.string().describe("The web resource's unique name with the publisher prefix, for example ddsol_PipeCalculation (or ddsol_/scripts/pipe.js)."),
          displayName: z.string().optional(),
          description: z.string().optional()
        })).min(1),
        solutionUniqueName: z.string().optional().describe("The unmanaged solution that receives new web resources. Default: the solution context."),
        apply: z.boolean().default(false).describe("false (default): plan only. true: upload, publish, read back.")
      }
    },
    async (params) => {
      const solutionUniqueName = params.solutionUniqueName?.trim() || client.getSolutionUniqueName();
      if (!solutionUniqueName) {
        return { content: [{ type: "text", text: "Error: no solution given and no solution context is set. Pass solutionUniqueName, or set the solution context with set_solution_context." }], isError: true };
      }
      const result = await deployWebResources(client, deployer.workFolder, params.webResources, {
        solutionUniqueName, environmentUrl: client.getActiveEnvironment(), apply: params.apply, allowed: deployer.allowedEnvironments
      });
      const head = result.error && result.lines.length === 0
        ? `deploy_web_resources failed: ${result.error}`
        : `${result.apply ? (result.ok ? "Deployed and published" : "Deployed with failures") : "Plan (nothing written)"}: ${result.lines.map((l) => `${l.name} ${l.status}`).join("; ")}`;
      return { content: [{ type: "text", text: `${head}\n\n${JSON.stringify(result, null, 2)}` }], ...(result.ok ? {} : { isError: true }) };
    }
  );
}
