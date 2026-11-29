import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { DataverseClient } from "../dataverse-client.js";

// Components of a model-driven app (appmodule): list them, and add or remove them with the
// unbound AddAppComponents and RemoveAppComponents actions. appmodulecomponent rows cannot be
// created or deleted directly.
//
// What Dataverse does, checked in a development environment:
// - An app has a published version and, once it is changed, an unpublished version. Each has
//   its own appmoduleidunique, and components link to one of them (_appmoduleidunique_value).
//   The actions and ValidateApp change and check the unpublished version, so components are
//   read from the version RetrieveUnpublished returns. The actions and ValidateApp take the
//   appmoduleid, which both versions share.
// - A table is added by a reference of the table's own type, for example
//   { "@odata.type": "Microsoft.Dynamics.CRM.zoo_healthcheck", "zoo_healthcheckid": <MetadataId> }.
//   A reference of type Microsoft.Dynamics.CRM.entity adds the base "entity" table whatever
//   entityid it carries. The component's objectid is the table's MetadataId (componenttype 1).
// - Views and forms use the references from the Microsoft documentation (savedquery,
//   systemform); charts, site maps and business process flows the same pattern. Every change is
//   checked against the app's components afterwards.

/** The component kinds the add and remove tools accept, with their appmodulecomponent componenttype. */
export const APP_COMPONENT_KINDS = {
  tables: { label: "Table", componentType: 1 },
  views: { label: "View", componentType: 26, entityType: "savedquery", key: "savedqueryid" },
  businessProcessFlows: { label: "Business process flow", componentType: 29, entityType: "workflow", key: "workflowid" },
  charts: { label: "Chart", componentType: 59, entityType: "savedqueryvisualization", key: "savedqueryvisualizationid" },
  forms: { label: "Form", componentType: 60, entityType: "systemform", key: "formid" },
  sitemaps: { label: "Site map", componentType: 62, entityType: "sitemap", key: "sitemapid" }
} as const;

type ComponentKind = keyof typeof APP_COMPONENT_KINDS;
const COMPONENT_KINDS = Object.keys(APP_COMPONENT_KINDS) as ComponentKind[];

/** How components of each componenttype are named; other types are listed by ID only. */
const NAME_LOOKUPS: Record<number, { entitySet: string; idField: string; columns: string[]; describe: (row: any) => Record<string, unknown> }> = {
  1: { entitySet: "entities", idField: "entityid", columns: ["logicalname"], describe: (row) => ({ logicalName: row.logicalname }) },
  26: { entitySet: "savedqueries", idField: "savedqueryid", columns: ["name", "returnedtypecode"], describe: (row) => ({ name: row.name, table: row.returnedtypecode }) },
  29: { entitySet: "workflows", idField: "workflowid", columns: ["name", "primaryentity"], describe: (row) => ({ name: row.name, table: row.primaryentity }) },
  59: { entitySet: "savedqueryvisualizations", idField: "savedqueryvisualizationid", columns: ["name", "primaryentitytypecode"], describe: (row) => ({ name: row.name, table: row.primaryentitytypecode }) },
  60: { entitySet: "systemforms", idField: "formid", columns: ["name", "objecttypecode", "type"], describe: (row) => ({ name: row.name, table: row.objecttypecode, formType: row.type }) },
  62: { entitySet: "sitemaps", idField: "sitemapid", columns: ["sitemapname", "sitemapnameunique"], describe: (row) => ({ name: row.sitemapname, uniqueName: row.sitemapnameunique }) }
};

const TYPE_NAMES: Record<number, string> = { 1: "Entities", 26: "Views", 29: "Business Process Flows", 59: "Charts", 60: "Forms", 62: "Sitemap" };
const SINGULAR_TYPE_NAMES: Record<number, string> = { 1: "table", 26: "view", 29: "business process flow", 59: "chart", 60: "form", 62: "site map" };
const FORMATTED_VALUES = 'odata.include-annotations="OData.Community.Display.V1.FormattedValue"';
const IDS_PER_LOOKUP = 25;
const APP_COLUMNS = "appmoduleid,appmoduleidunique,uniquename,name";

const guidSchema = z.string().uuid("Use a GUID.");
const guidListSchema = z.array(guidSchema).min(1).max(100).optional();

const appSelectorShape = {
  appUniqueName: z.string().min(1).max(200).optional().describe("Unique name of the model-driven app (appmodule uniquename), for example zoo_ZooManagement. Give appUniqueName or appId."),
  appId: guidSchema.optional().describe("appmoduleid of the app. Give appUniqueName or appId.")
};

const componentShape = {
  tables: z.array(z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/, "Use a table logical name.").max(128)).min(1).max(100).optional()
    .describe("Table logical names, for example [\"zoo_healthcheck\"]. A table added without forms or views shows all of them."),
  forms: guidListSchema.describe("formid values of systemforms: main, quick create and quick view forms, and dashboards"),
  views: guidListSchema.describe("savedqueryid values of system views"),
  charts: guidListSchema.describe("savedqueryvisualizationid values of system charts"),
  sitemaps: guidListSchema.describe("sitemapid of the app's site map (an app has one site map)"),
  businessProcessFlows: guidListSchema.describe("workflowid values of business process flows")
};

export interface AppModule {
  appId: string;
  uniqueName: string;
  name: string;
  /** appmoduleidunique of the version the components are read from: the unpublished one when it exists. */
  appUniqueId: string;
  /** appmoduleidunique of the published version, when there is one. */
  publishedAppUniqueId?: string;
  hasPublishedVersion: boolean;
  hasUnpublishedVersion: boolean;
}

export interface AppComponent {
  componentType: number;
  typeName: string;
  objectId: string;
  appModuleComponentId?: string;
  [detail: string]: unknown;
}

interface RequestedComponent {
  kind: ComponentKind;
  objectId: string;
  /** Tables only. */
  logicalName?: string;
  primaryIdAttribute?: string;
}

export interface RequiredAppComponent {
  displayName?: string;
  schemaName?: string;
  componentType?: number;
  componentId?: string;
}

export interface AppValidation {
  success: boolean;
  issues: {
    errorType: string;
    message?: string;
    displayName?: string;
    componentType?: number;
    componentId?: string;
    /** Components the issue's component needs that are not in the app, e.g. a table the site map shows. */
    requiredComponents?: RequiredAppComponent[];
  }[];
}

function escapeLiteral(value: string): string {
  return value.replace(/'/g, "''");
}

function sameId(a: string | undefined, b: string | undefined): boolean {
  return !!a && !!b && a.toLowerCase() === b.toLowerCase();
}

/**
 * Finds an app by unique name or appmoduleid, with the versions its components can be read
 * from. A published app is found with a plain query; an app that was saved but never published
 * only through RetrieveUnpublishedMultiple.
 */
export async function resolveApp(client: DataverseClient, selector: { appId?: string; appUniqueName?: string }): Promise<AppModule> {
  const { appId, appUniqueName } = selector;
  if (!!appId === !!appUniqueName) {
    throw new Error("Give exactly one of appUniqueName or appId.");
  }
  const filter = appId ? `appmoduleid eq ${appId}` : `uniquename eq '${escapeLiteral(appUniqueName!)}'`;
  const published = (await client.get(`appmodules?$select=${APP_COLUMNS}&$filter=${encodeURIComponent(filter)}`))?.value?.[0];
  if (published) {
    const unpublished = await client.get(`appmodules(${published.appmoduleid})/Microsoft.Dynamics.CRM.RetrieveUnpublished()?$select=appmoduleidunique,componentstate`);
    const current = unpublished?.appmoduleidunique ?? published.appmoduleidunique;
    return {
      appId: published.appmoduleid,
      uniqueName: published.uniquename,
      name: published.name,
      appUniqueId: current,
      publishedAppUniqueId: published.appmoduleidunique,
      hasPublishedVersion: true,
      hasUnpublishedVersion: !sameId(current, published.appmoduleidunique)
    };
  }

  const matches = (row: any) => appId ? sameId(row.appmoduleid, appId) : sameId(row.uniquename, appUniqueName);
  const unpublished = await client.get(`appmodules/Microsoft.Dynamics.CRM.RetrieveUnpublishedMultiple()?$select=${APP_COLUMNS}`);
  const draft = (unpublished?.value ?? []).find(matches);
  if (draft) {
    return {
      appId: draft.appmoduleid,
      uniqueName: draft.uniquename,
      name: draft.name,
      appUniqueId: draft.appmoduleidunique,
      hasPublishedVersion: false,
      hasUnpublishedVersion: true
    };
  }

  const all = await client.get("appmodules?$select=uniquename,name").catch(() => undefined);
  const names = [...new Set([...(all?.value ?? []), ...(unpublished?.value ?? [])].map((row: any) => row.uniquename).filter(Boolean))].sort();
  throw new Error(
    `No model-driven app with ${appId ? `appmoduleid ${appId}` : `unique name '${appUniqueName}'`} in ${client.getActiveEnvironment()}.` +
    (names.length > 0 ? ` Apps in this environment: ${names.join(", ")}.` : "")
  );
}

/** The appmodulecomponent rows of one app version, with names where the component type is known. */
export async function readAppComponents(client: DataverseClient, appUniqueId: string): Promise<AppComponent[]> {
  const filter = encodeURIComponent(`_appmoduleidunique_value eq ${appUniqueId}`);
  const response = await client.get(
    `appmodulecomponents?$select=appmodulecomponentid,componenttype,objectid,isdefault,rootcomponentbehavior&$filter=${filter}`,
    undefined,
    { Prefer: FORMATTED_VALUES }
  );
  const components: AppComponent[] = (response?.value ?? []).map((row: any) => ({
    componentType: row.componenttype,
    typeName: row["componenttype@OData.Community.Display.V1.FormattedValue"] ?? TYPE_NAMES[row.componenttype] ?? `componenttype ${row.componenttype}`,
    objectId: String(row.objectid ?? "").toLowerCase(),
    appModuleComponentId: row.appmodulecomponentid,
    ...(row.isdefault !== undefined && row.isdefault !== null && { isDefault: row.isdefault }),
    ...(row.rootcomponentbehavior !== undefined && row.rootcomponentbehavior !== null && { rootComponentBehavior: row.rootcomponentbehavior })
  }));
  await nameComponents(client, components);
  return components.sort((a, b) => a.componentType - b.componentType);
}

// Adds names to components in place. A failed lookup leaves the IDs as they are.
async function nameComponents(client: DataverseClient, components: AppComponent[]): Promise<void> {
  for (const [type, lookup] of Object.entries(NAME_LOOKUPS)) {
    const ofType = components.filter((component) => component.componentType === Number(type) && component.objectId);
    for (let start = 0; start < ofType.length; start += IDS_PER_LOOKUP) {
      const chunk = ofType.slice(start, start + IDS_PER_LOOKUP);
      const filter = chunk.map((component) => `${lookup.idField} eq ${component.objectId}`).join(" or ");
      try {
        const rows = await client.get(`${lookup.entitySet}?$select=${[lookup.idField, ...lookup.columns].join(",")}&$filter=${encodeURIComponent(filter)}`);
        for (const row of rows?.value ?? []) {
          const component = chunk.find((candidate) => sameId(candidate.objectId, String(row[lookup.idField])));
          if (component) {
            Object.assign(component, removeEmpty(lookup.describe(row)));
          }
        }
      } catch {
        // Names are a convenience; the component list stands without them.
      }
    }
  }
}

function removeEmpty(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null));
}

/** Resolves the requested components; table logical names become MetadataIds and primary keys. */
async function resolveRequested(client: DataverseClient, params: Partial<Record<ComponentKind, string[]>>): Promise<RequestedComponent[]> {
  const requested: RequestedComponent[] = [];
  for (const kind of COMPONENT_KINDS) {
    for (const value of params[kind] ?? []) {
      requested.push(kind === "tables" ? { kind, ...await tableMetadata(client, value.toLowerCase()) } : { kind, objectId: value.toLowerCase() });
    }
  }
  if (requested.length === 0) {
    throw new Error(`Give at least one component: ${COMPONENT_KINDS.join(", ")}.`);
  }
  const unique = new Map(requested.map((component) => [requestedKey(component), component]));
  return [...unique.values()];
}

async function tableMetadata(client: DataverseClient, logicalName: string): Promise<{ objectId: string; logicalName: string; primaryIdAttribute: string }> {
  let definition: any;
  try {
    definition = await client.getMetadata(`EntityDefinitions(LogicalName='${escapeLiteral(logicalName)}')?$select=MetadataId,LogicalName,PrimaryIdAttribute`);
  } catch (error) {
    const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
    throw new Error(`Table '${logicalName}' was not found: ${message}`);
  }
  if (!definition?.MetadataId || !definition?.PrimaryIdAttribute) {
    throw new Error(`Table '${logicalName}' was not found.`);
  }
  return {
    objectId: String(definition.MetadataId).toLowerCase(),
    logicalName: String(definition.LogicalName ?? logicalName).toLowerCase(),
    primaryIdAttribute: definition.PrimaryIdAttribute
  };
}

function componentKey(componentType: number, objectId: string): string {
  return `${componentType}:${String(objectId).toLowerCase()}`;
}

function requestedKey(component: { kind: ComponentKind; objectId: string }): string {
  return componentKey(APP_COMPONENT_KINDS[component.kind].componentType, component.objectId);
}

function existingKey(component: AppComponent): string {
  return componentKey(component.componentType, component.objectId);
}

/**
 * The entity reference AddAppComponents and RemoveAppComponents expect. A table is referenced by
 * its own type and primary key; other components by their record type, e.g.
 * { "@odata.type": "Microsoft.Dynamics.CRM.systemform", formid }.
 */
export function toEntityReference(component: RequestedComponent): Record<string, string> {
  const kind = APP_COMPONENT_KINDS[component.kind];
  if (!("entityType" in kind)) {
    if (!component.logicalName || !component.primaryIdAttribute) {
      throw new Error("A table component needs its logical name and primary key column.");
    }
    return { "@odata.type": `Microsoft.Dynamics.CRM.${component.logicalName}`, [component.primaryIdAttribute]: component.objectId };
  }
  return { "@odata.type": `Microsoft.Dynamics.CRM.${kind.entityType}`, [kind.key]: component.objectId };
}

function describeRequested(component: RequestedComponent): string {
  return `${APP_COMPONENT_KINDS[component.kind].label} ${component.logicalName ?? component.objectId}`;
}

function describeExisting(component: AppComponent): string {
  const type = SINGULAR_TYPE_NAMES[component.componentType] ?? `componenttype ${component.componentType}`;
  const name = (component.logicalName ?? component.name) as string | undefined;
  return name ? `${type} ${name} (${component.objectId})` : `${type} ${component.objectId}`;
}

function requestedSummary(component: RequestedComponent): Record<string, string> {
  return {
    type: APP_COMPONENT_KINDS[component.kind].label,
    ...(component.logicalName ? { logicalName: component.logicalName } : {}),
    objectId: component.objectId
  };
}

export function parseValidation(response: any): AppValidation {
  const body = response?.AppValidationResponse ?? response;
  const issues = Array.isArray(body?.ValidationIssueList) ? body.ValidationIssueList : [];
  return {
    success: body?.ValidationSuccess === true,
    issues: issues.map((issue: any) => {
      const required = Array.isArray(issue.RequiredComponents) ? issue.RequiredComponents : [];
      return removeEmpty({
        errorType: String(issue.ErrorType ?? "Unknown"),
        message: issue.Message || undefined,
        displayName: issue.DisplayName || undefined,
        componentType: issue.ComponentType,
        componentId: issue.ComponentId,
        requiredComponents: required.length > 0
          ? required.map((component: any) => removeEmpty({
            displayName: component.DisplayName || undefined,
            schemaName: component.SchemaName || undefined,
            componentType: component.ComponentType,
            componentId: component.ComponentId
          }))
          : undefined
      }) as AppValidation["issues"][number];
    })
  };
}

/** One line per issue, e.g. "Warning: Site Map needs components that are not in the app: Health Check (zoo_healthcheck, table)". */
export function describeValidation(validation: AppValidation): string {
  if (validation.issues.length === 0) {
    return "ValidateApp: no issues.";
  }
  const lines = validation.issues.map((issue) => {
    const subject = issue.message ?? issue.displayName ?? "(no message)";
    if (!issue.requiredComponents) {
      return `- ${issue.errorType}: ${subject}`;
    }
    const required = issue.requiredComponents.map((component) => {
      const type = component.componentType !== undefined ? SINGULAR_TYPE_NAMES[component.componentType] ?? `componenttype ${component.componentType}` : undefined;
      const details = [component.schemaName, type].filter(Boolean).join(", ");
      return `${component.displayName ?? component.schemaName ?? component.componentId}${details ? ` (${details})` : ""}`;
    });
    return `- ${issue.errorType}: ${subject} needs components that are not in the app: ${required.join(", ")}`;
  });
  const missingTables = [...new Set(validation.issues.flatMap((issue) => issue.requiredComponents ?? [])
    .filter((component) => component.componentType === 1 && component.schemaName)
    .map((component) => component.schemaName!.toLowerCase()))];
  if (missingTables.length > 0) {
    lines.push(`Add the missing tables with add_app_components (tables: ${JSON.stringify(missingTables)}).`);
  }
  return `ValidateApp (${validation.success ? "passed" : "failed"}):\n${lines.join("\n")}`;
}

/** Runs the ValidateApp function (a GET) for the app's unpublished version. */
export async function validateApp(client: DataverseClient, app: AppModule): Promise<AppValidation> {
  return parseValidation(await client.callFunction("ValidateApp", { AppModuleId: app.appId }));
}

/** Errors block publishing; warnings do not. A failed validation without issues counts as an error. */
function validationBlocksPublish(validation: AppValidation): boolean {
  return validation.issues.some((issue) => issue.errorType === "Error") || (!validation.success && validation.issues.length === 0);
}

export function appPublishXml(appId: string): string {
  return `<importexportxml><appmodules><appmodule>${appId}</appmodule></appmodules></importexportxml>`;
}

/** Components of the unpublished version that the published version lacks, and the reverse. */
async function unpublishedDifferences(client: DataverseClient, app: AppModule, current: AppComponent[]) {
  if (!app.hasUnpublishedVersion || !app.publishedAppUniqueId) {
    return undefined;
  }
  const published = await readAppComponents(client, app.publishedAppUniqueId);
  const publishedKeys = new Set(published.map(existingKey));
  const currentKeys = new Set(current.map(existingKey));
  return {
    added: current.filter((component) => !publishedKeys.has(existingKey(component))),
    removed: published.filter((component) => !currentKeys.has(existingKey(component)))
  };
}

function describeDifferences(differences: { added: AppComponent[]; removed: AppComponent[] } | undefined): string | undefined {
  if (!differences || (differences.added.length === 0 && differences.removed.length === 0)) {
    return undefined;
  }
  const parts = [];
  if (differences.added.length > 0) parts.push(`added ${differences.added.map(describeExisting).join(", ")}`);
  if (differences.removed.length > 0) parts.push(`removed ${differences.removed.map(describeExisting).join(", ")}`);
  return `Not published yet: ${parts.join("; ")}. Users see these changes after the app is published.`;
}

function textResult(text: string, payload: Record<string, unknown>, isError = false) {
  return {
    content: [{ type: "text" as const, text: `${text}\n\n${JSON.stringify(payload, null, 2)}` }],
    ...(isError && { isError: true })
  };
}

function errorResult(action: string, error: unknown) {
  return {
    content: [{ type: "text" as const, text: `Error ${action}: ${error instanceof Error ? error.message : "Unknown error"}` }],
    isError: true
  };
}

function appLabel(app: AppModule): string {
  return `'${app.name}' (${app.uniqueName})`;
}

export function listAppComponentsTool(server: McpServer, client: DataverseClient) {
  server.registerTool(
    "list_app_components",
    {
      title: "List Model-Driven App Components",
      description: "Lists the components of a model-driven app as the app designer shows them (the unpublished version when there is one): tables with their logical names, forms, views, charts, the site map and business process flows, and what is not published yet. Read-only. Find the app by unique name or appmoduleid. With validate: true it also runs ValidateApp, which names components the app needs but does not contain, such as a table its site map shows.",
      inputSchema: {
        ...appSelectorShape,
        validate: z.boolean().default(false).describe("Also run ValidateApp (read-only) and report its errors and warnings")
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async (params) => {
      try {
        const app = await resolveApp(client, params);
        const components = await readAppComponents(client, app.appUniqueId);
        const tables = components.filter((component) => component.componentType === 1).map((component) => component.logicalName ?? component.objectId);
        const lines = [`App ${appLabel(app)} has ${components.length} component(s)${tables.length > 0 ? `, including the tables ${tables.join(", ")}` : ""}.` +
          (app.hasPublishedVersion ? "" : " The app has never been published.")];
        const payload: Record<string, unknown> = { app, tables, components };
        const differences = await unpublishedDifferences(client, app, components);
        const pending = describeDifferences(differences);
        if (pending) {
          lines.push(pending);
          payload.notPublishedYet = differences;
        }
        if (params.validate) {
          const validation = await validateApp(client, app);
          lines.push(describeValidation(validation));
          payload.validation = validation;
        }
        return textResult(lines.join("\n"), payload);
      } catch (error) {
        return errorResult("listing app components", error);
      }
    }
  );
}

type ChangeParams = { appId?: string; appUniqueName?: string; validate: boolean; publish: boolean } & Partial<Record<ComponentKind, string[]>>;

async function changeAppComponents(client: DataverseClient, params: ChangeParams, operation: "add" | "remove") {
  const adding = operation === "add";
  let app = await resolveApp(client, params);
  const requested = await resolveRequested(client, params);
  const before = await readAppComponents(client, app.appUniqueId);
  const beforeKeys = new Set(before.map(existingKey));

  const toChange = requested.filter((component) => adding !== beforeKeys.has(requestedKey(component)));
  const unchanged = requested.filter((component) => !toChange.includes(component));
  let after = before;
  if (toChange.length > 0) {
    await client.callAction(adding ? "AddAppComponents" : "RemoveAppComponents", {
      AppId: app.appId,
      Components: toChange.map(toEntityReference)
    });
    // The first change of a published app creates its unpublished version.
    app = await resolveApp(client, { appId: app.appId });
    after = await readAppComponents(client, app.appUniqueId);
  }

  const lines: string[] = [];
  lines.push(toChange.length > 0
    ? `${adding ? "Added" : "Removed"} ${toChange.length} component(s) ${adding ? "to" : "from"} app ${appLabel(app)}: ${toChange.map(describeRequested).join(", ")}.`
    : `Nothing to ${operation} in app ${appLabel(app)}.`);
  if (unchanged.length > 0) {
    lines.push(`${adding ? "Already in the app" : "Not in the app"}: ${unchanged.map(describeRequested).join(", ")}.`);
  }

  // Check the change against the components Dataverse now reports.
  const afterKeys = new Set(after.map(existingKey));
  const changedKeys = new Set(toChange.map(requestedKey));
  const notApplied = toChange.filter((component) => adding !== afterKeys.has(requestedKey(component)));
  const unexpectedlyAdded = after.filter((component) => !beforeKeys.has(existingKey(component)) && !(adding && changedKeys.has(existingKey(component))));
  const unexpectedlyRemoved = before.filter((component) => !afterKeys.has(existingKey(component)) && !(!adding && changedKeys.has(existingKey(component))));
  const problems: string[] = [];
  if (notApplied.length > 0) {
    problems.push(`Dataverse accepted the request, but the app's components do not show the change for: ${notApplied.map(describeRequested).join(", ")}.`);
  }
  if (unexpectedlyAdded.length > 0) {
    const tables = unexpectedlyAdded.filter((component) => component.componentType === 1 && component.logicalName).map((component) => component.logicalName);
    problems.push(`Dataverse also added components that were not requested: ${unexpectedlyAdded.map(describeExisting).join(", ")}.` +
      (tables.length > 0 ? ` Remove them with remove_app_components (tables: ${JSON.stringify(tables)}).` : ""));
  }
  if (unexpectedlyRemoved.length > 0) {
    problems.push(`Dataverse also removed components that were not requested: ${unexpectedlyRemoved.map(describeExisting).join(", ")}.`);
  }
  lines.push(...problems);

  let validation: AppValidation | undefined;
  let validationError: string | undefined;
  if (params.validate) {
    try {
      validation = await validateApp(client, app);
      lines.push(describeValidation(validation));
    } catch (error) {
      validationError = error instanceof Error ? error.message : String(error);
      lines.push(`ValidateApp failed: ${validationError}`);
    }
  }

  let published = false;
  let publishProblem: string | undefined;
  if (params.publish) {
    if (problems.length > 0) {
      publishProblem = "The app was not published because the change did not come out as requested.";
    } else if (validationError) {
      publishProblem = "The app was not published because ValidateApp failed. Call again with validate: false to publish without validation.";
    } else if (validation && validationBlocksPublish(validation)) {
      publishProblem = "The app was not published because ValidateApp reported errors. Fix them, or call again with validate: false to publish anyway.";
    } else {
      try {
        await client.callAction("PublishXml", { ParameterXml: appPublishXml(app.appId) });
        published = true;
        app = await resolveApp(client, { appId: app.appId });
        after = await readAppComponents(client, app.appUniqueId);
        lines.push("Published the app.");
      } catch (error) {
        publishProblem = `Publishing the app failed: ${error instanceof Error ? error.message : String(error)}`;
      }
    }
    if (publishProblem) {
      lines.push(publishProblem);
    }
  }

  const differences = await unpublishedDifferences(client, app, after);
  const pending = describeDifferences(differences);
  if (pending) {
    lines.push(pending);
  } else if (toChange.length > 0 && !published) {
    lines.push(app.hasPublishedVersion
      ? "The app's components match the published app, so there is nothing to publish."
      : "The app has never been published: users see it after it is published (publish: true).");
  }

  const payload: Record<string, unknown> = {
    app,
    [adding ? "added" : "removed"]: toChange.map(requestedSummary),
    [adding ? "alreadyInApp" : "notInApp"]: unchanged.map(requestedSummary)
  };
  if (notApplied.length > 0) payload.notApplied = notApplied.map(requestedSummary);
  if (unexpectedlyAdded.length > 0) payload.unexpectedlyAdded = unexpectedlyAdded;
  if (unexpectedlyRemoved.length > 0) payload.unexpectedlyRemoved = unexpectedlyRemoved;
  if (validation) payload.validation = validation;
  if (validationError) payload.validationError = validationError;
  payload.published = published;
  if (pending) payload.notPublishedYet = differences;
  payload.components = after;

  return textResult(lines.join("\n"), payload, problems.length > 0 || !!publishProblem);
}

export function addAppComponentsTool(server: McpServer, client: DataverseClient) {
  server.registerTool(
    "add_app_components",
    {
      title: "Add Model-Driven App Components",
      description: "Adds tables, forms, views, charts, a site map or business process flows to a model-driven app with the AddAppComponents action (appmodulecomponent rows cannot be created directly). Tables are given by logical name. Components already in the app are skipped, and the change is checked against the app's components afterwards. Then runs ValidateApp (validate, default true) and, with publish: true, publishes the app so users see the change; publishing is skipped when the change did not come out as requested or validation reports errors.",
      inputSchema: {
        ...appSelectorShape,
        ...componentShape,
        validate: z.boolean().default(true).describe("Run ValidateApp after the change and report its issues (default true)"),
        publish: z.boolean().default(false).describe("Publish the app after the change (PublishXml for this app module only). Skipped when validation reports errors.")
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false }
    },
    async (params) => {
      try {
        return await changeAppComponents(client, params, "add");
      } catch (error) {
        return errorResult("adding app components", error);
      }
    }
  );
}

export function removeAppComponentsTool(server: McpServer, client: DataverseClient) {
  server.registerTool(
    "remove_app_components",
    {
      title: "Remove Model-Driven App Components",
      description: "Removes tables, forms, views, charts, a site map or business process flows from a model-driven app with the RemoveAppComponents action. The components themselves are not deleted. Tables are given by logical name. Components not in the app are skipped, and the change is checked against the app's components afterwards. Then runs ValidateApp (validate, default true) and, with publish: true, publishes the app; publishing is skipped when the change did not come out as requested or validation reports errors.",
      inputSchema: {
        ...appSelectorShape,
        ...componentShape,
        validate: z.boolean().default(true).describe("Run ValidateApp after the change and report its issues (default true)"),
        publish: z.boolean().default(false).describe("Publish the app after the change (PublishXml for this app module only). Skipped when validation reports errors.")
      },
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false }
    },
    async (params) => {
      try {
        return await changeAppComponents(client, params, "remove");
      } catch (error) {
        return errorResult("removing app components", error);
      }
    }
  );
}
