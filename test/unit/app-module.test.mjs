import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  listAppComponentsTool,
  addAppComponentsTool,
  removeAppComponentsTool,
  toEntityReference,
  parseValidation,
  appPublishXml
} from '../../build/tools/app-module-tools.js';
import { fakeClient, registerTools } from './helpers/fake-tools.mjs';

const APP_ID = '00000000-0000-0000-0000-00000000a001';
const APP_UNIQUE = '00000000-0000-0000-0000-00000000a002';
const ZOO = '00000000-0000-0000-0000-0000000000e1';
const HEALTH = '00000000-0000-0000-0000-0000000000e2';
const SITEMAP = '00000000-0000-0000-0000-0000000005a1';
const FORM = '00000000-0000-0000-0000-0000000f0001';
const VIEW = '00000000-0000-0000-0000-0000000f0002';
const CHART = '00000000-0000-0000-0000-0000000f0003';
const BPF = '00000000-0000-0000-0000-0000000f0004';

const APP = { appmoduleid: APP_ID, appmoduleidunique: APP_UNIQUE, uniquename: 'zoo_ZooManagement', name: 'Zoo Management' };
const TABLES = { zoo_zoo: ZOO, zoo_healthcheck: HEALTH };
const TYPE_OF = { entity: 1, savedquery: 26, workflow: 29, savedqueryvisualization: 59, systemform: 60, sitemap: 62 };
const FORMATTED = { 1: 'Entities', 26: 'Views', 29: 'Business Process Flows', 59: 'Charts', 60: 'Forms', 62: 'Sitemap' };

// A scripted Dataverse with the Zoo Management app: its components change when the actions run.
function zooDataverse({ published = true, reflectChanges = true, validation, publishError } = {}) {
  const components = [
    { componenttype: 1, objectid: ZOO },
    { componenttype: 62, objectid: SITEMAP }
  ];
  const applyAction = (name, body) => {
    if (!reflectChanges) return;
    for (const reference of body.Components) {
      const type = TYPE_OF[reference['@odata.type'].replace('Microsoft.Dynamics.CRM.', '')];
      const id = Object.entries(reference).find(([key]) => key !== '@odata.type')[1];
      const index = components.findIndex((row) => row.componenttype === type && row.objectid === id);
      if (name === 'AddAppComponents' && index < 0) components.push({ componenttype: type, objectid: id });
      if (name === 'RemoveAppComponents' && index >= 0) components.splice(index, 1);
    }
  };
  return fakeClient({
    get: (endpoint) => {
      const url = decodeURIComponent(endpoint);
      if (url.startsWith('appmodules?$select=appmoduleid')) {
        const hit = url.includes("uniquename eq 'zoo_ZooManagement'") || url.includes(`appmoduleid eq ${APP_ID}`);
        return { value: published && hit ? [APP] : [] };
      }
      if (url.startsWith('appmodules/Microsoft.Dynamics.CRM.RetrieveUnpublishedMultiple()')) {
        return { value: [APP, { ...APP, appmoduleid: 'x', uniquename: 'other_App' }] };
      }
      if (url.startsWith('appmodules?$select=uniquename,name')) {
        return { value: published ? [APP, { uniquename: 'msdyn_SolutionHealthHub', name: 'Solution Health Hub' }] : [] };
      }
      if (url.startsWith('appmodulecomponents?')) {
        return {
          value: components.map((row, index) => ({
            appmodulecomponentid: `00000000-0000-0000-0000-00000000c00${index}`,
            componenttype: row.componenttype,
            'componenttype@OData.Community.Display.V1.FormattedValue': FORMATTED[row.componenttype],
            objectid: row.objectid,
            isdefault: false,
            rootcomponentbehavior: null
          }))
        };
      }
      if (url.startsWith('entities?')) {
        return { value: Object.entries(TABLES).filter(([, id]) => url.includes(id)).map(([logicalname, entityid]) => ({ entityid, logicalname })) };
      }
      if (url.startsWith('sitemaps?')) {
        return { value: [{ sitemapid: SITEMAP, sitemapname: 'Zoo Management', sitemapnameunique: 'zoo_ZooManagement' }] };
      }
      if (url.startsWith('systemforms?')) {
        return { value: [{ formid: FORM, name: 'Health Check', objecttypecode: 'zoo_healthcheck', type: 2 }] };
      }
      if (url.startsWith('savedqueries?') || url.startsWith('savedqueryvisualizations?') || url.startsWith('workflows?')) {
        throw new Error('Dataverse API Error: lookup failed. (Code: 0x0)');
      }
      throw new Error(`unexpected GET ${url}`);
    },
    getMetadata: (endpoint) => {
      const match = /^EntityDefinitions\(LogicalName='([^']+)'\)/.exec(endpoint);
      const id = match && TABLES[match[1]];
      if (!id) throw new Error(`Dataverse API Error: Could not find an entity with LogicalName = '${match?.[1]}'. (Code: 0x80060888)\nHTTP status: 404 Not Found`);
      return { MetadataId: id.toUpperCase(), LogicalName: match[1] };
    },
    callAction: (name, body) => {
      if (name === 'PublishXml' && publishError) throw new Error(publishError);
      if (name === 'AddAppComponents' || name === 'RemoveAppComponents') applyAction(name, body);
      return undefined;
    },
    callFunction: () => validation ?? { AppValidationResponse: { ValidationSuccess: true, ValidationIssueList: [] } }
  });
}

function tools(client) {
  return registerTools([listAppComponentsTool, addAppComponentsTool, removeAppComponentsTool], client);
}

function payload(result) {
  const text = result.content[0].text;
  return JSON.parse(text.slice(text.indexOf('\n\n{') + 2));
}

function actions(client, name) {
  return client.callsTo('callAction').filter(([action]) => action === name).map(([, body]) => body);
}

test('list_app_components finds the app by unique name and names its tables and site map', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('list_app_components', { appUniqueName: 'zoo_ZooManagement' });
  assert.ok(!result.isError, result.content[0].text);
  assert.match(result.content[0].text, /^App 'Zoo Management' \(zoo_ZooManagement\) has 2 component\(s\), including the tables zoo_zoo\./);

  const gets = client.callsTo('get');
  assert.equal(decodeURIComponent(gets[0][0]), "appmodules?$select=appmoduleid,appmoduleidunique,uniquename,name&$filter=uniquename eq 'zoo_ZooManagement'");
  const componentQuery = gets.find(([endpoint]) => endpoint.startsWith('appmodulecomponents?'));
  assert.match(decodeURIComponent(componentQuery[0]), new RegExp(`\\$filter=_appmoduleidunique_value eq ${APP_UNIQUE}$`));
  assert.equal(componentQuery[2].Prefer, 'odata.include-annotations="OData.Community.Display.V1.FormattedValue"');

  const body = payload(result);
  assert.deepEqual(body.app, { appId: APP_ID, appUniqueId: APP_UNIQUE, uniqueName: 'zoo_ZooManagement', name: 'Zoo Management', published: true });
  assert.deepEqual(body.tables, ['zoo_zoo']);
  assert.equal(body.components[0].typeName, 'Entities');
  assert.equal(body.components[0].logicalName, 'zoo_zoo');
  assert.equal(body.components[1].componentType, 62);
  assert.equal(body.components[1].name, 'Zoo Management');
  assert.equal(body.components[1].uniqueName, 'zoo_ZooManagement');
});

test('list_app_components finds the app by appmoduleid', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('list_app_components', { appId: APP_ID });
  assert.ok(!result.isError, result.content[0].text);
  assert.match(decodeURIComponent(client.callsTo('get')[0][0]), new RegExp(`\\$filter=appmoduleid eq ${APP_ID}$`));
});

test('list_app_components falls back to RetrieveUnpublishedMultiple for an app never published', async () => {
  const client = zooDataverse({ published: false });
  const result = await tools(client).call('list_app_components', { appUniqueName: 'ZOO_zoomanagement' });
  assert.ok(!result.isError, result.content[0].text);
  assert.equal(payload(result).app.published, false);
  assert.match(result.content[0].text, /The app has never been published\./);
});

test('list_app_components names the apps of the environment when the app is unknown', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('list_app_components', { appUniqueName: 'zoo_Missing' });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /No model-driven app with unique name 'zoo_Missing' in https:\/\/contoso\.api\.crm4\.dynamics\.com\. Apps in this environment: msdyn_SolutionHealthHub, other_App, zoo_ZooManagement\./);
});

test('the tools need exactly one of appUniqueName and appId', async () => {
  for (const args of [{}, { appUniqueName: 'zoo_ZooManagement', appId: APP_ID }]) {
    const client = zooDataverse();
    const result = await tools(client).call('list_app_components', args);
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /exactly one of appUniqueName or appId/);
    assert.equal(client.callsTo('get').length, 0);
  }
});

test('add_app_components adds a table by logical name as its MetadataId and validates the app', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck'] });
  assert.ok(!result.isError, result.content[0].text);

  assert.equal(client.callsTo('getMetadata')[0][0], "EntityDefinitions(LogicalName='zoo_healthcheck')?$select=MetadataId,LogicalName");
  assert.deepEqual(actions(client, 'AddAppComponents'), [{
    AppId: APP_ID,
    Components: [{ '@odata.type': 'Microsoft.Dynamics.CRM.entity', entityid: HEALTH }]
  }]);
  assert.deepEqual(client.callsTo('callFunction'), [['ValidateApp', { AppModuleId: APP_ID }]]);
  assert.equal(actions(client, 'PublishXml').length, 0);

  const text = result.content[0].text;
  assert.match(text, /^Added 1 component\(s\) to app 'Zoo Management' \(zoo_ZooManagement\): Table zoo_healthcheck\./);
  assert.match(text, /\nValidateApp: no issues\.\n/);
  assert.match(text, /The app was not published/);
  const body = payload(result);
  assert.deepEqual(body.added, [{ type: 'Table', logicalName: 'zoo_healthcheck', objectId: HEALTH }]);
  assert.equal(body.published, false);
  assert.deepEqual(body.validation, { success: true, issues: [] });
  assert.ok(body.components.some((component) => component.logicalName === 'zoo_healthcheck'));
  assert.equal(body.notYetReflected, undefined);
});

test('add_app_components publishes only this app module when asked', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck'], publish: true });
  assert.ok(!result.isError, result.content[0].text);
  assert.deepEqual(actions(client, 'PublishXml'), [{
    ParameterXml: `<importexportxml><appmodules><appmodule>${APP_ID}</appmodule></appmodules></importexportxml>`
  }]);
  assert.equal(payload(result).published, true);
  assert.match(result.content[0].text, /Published the app\./);
});

test('add_app_components sends forms, views, charts, site maps and process flows as typed references', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('add_app_components', {
    appId: APP_ID, forms: [FORM], views: [VIEW], charts: [CHART], businessProcessFlows: [BPF], validate: false
  });
  assert.ok(!result.isError, result.content[0].text);
  assert.deepEqual(actions(client, 'AddAppComponents')[0].Components, [
    { '@odata.type': 'Microsoft.Dynamics.CRM.savedquery', savedqueryid: VIEW },
    { '@odata.type': 'Microsoft.Dynamics.CRM.workflow', workflowid: BPF },
    { '@odata.type': 'Microsoft.Dynamics.CRM.savedqueryvisualization', savedqueryvisualizationid: CHART },
    { '@odata.type': 'Microsoft.Dynamics.CRM.systemform', formid: FORM }
  ]);
  assert.equal(client.callsTo('callFunction').length, 0);
  const form = payload(result).components.find((component) => component.objectId === FORM);
  assert.equal(form.name, 'Health Check');
  assert.equal(form.table, 'zoo_healthcheck');
  // A failed name lookup leaves the component listed by its ID.
  assert.ok(payload(result).components.some((component) => component.objectId === VIEW && component.name === undefined));
});

test('toEntityReference uses the key of each component type', () => {
  assert.deepEqual(toEntityReference({ kind: 'sitemaps', objectId: SITEMAP }), { '@odata.type': 'Microsoft.Dynamics.CRM.sitemap', sitemapid: SITEMAP });
  assert.deepEqual(toEntityReference({ kind: 'tables', objectId: ZOO }), { '@odata.type': 'Microsoft.Dynamics.CRM.entity', entityid: ZOO });
  assert.equal(appPublishXml(APP_ID), `<importexportxml><appmodules><appmodule>${APP_ID}</appmodule></appmodules></importexportxml>`);
});

test('add_app_components skips components already in the app', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_zoo', 'zoo_healthcheck', 'ZOO_HEALTHCHECK'], sitemaps: [SITEMAP.toUpperCase()] });
  assert.ok(!result.isError, result.content[0].text);
  assert.deepEqual(actions(client, 'AddAppComponents')[0].Components, [{ '@odata.type': 'Microsoft.Dynamics.CRM.entity', entityid: HEALTH }]);
  const body = payload(result);
  assert.deepEqual(body.alreadyInApp, [
    { type: 'Table', logicalName: 'zoo_zoo', objectId: ZOO },
    { type: 'Site map', objectId: SITEMAP }
  ]);
  assert.match(result.content[0].text, /Already in the app: Table zoo_zoo, Site map/);
});

test('add_app_components does not call the action when everything is already in the app', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_zoo'] });
  assert.ok(!result.isError, result.content[0].text);
  assert.equal(actions(client, 'AddAppComponents').length, 0);
  assert.match(result.content[0].text, /^Nothing to add in app 'Zoo Management'/);
  assert.doesNotMatch(result.content[0].text, /was not published/);
});

test('validation errors stop the publish and are reported as an error', async () => {
  const validation = {
    AppValidationResponse: {
      ValidationSuccess: false,
      ValidationIssueList: [{ ErrorType: 'Error', Message: 'App does not contain Site Map', DisplayName: null, ComponentId: APP_ID, ComponentType: 80, CRMErrorCode: -2147155684 }]
    }
  };
  const client = zooDataverse({ validation });
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck'], publish: true });
  assert.equal(result.isError, true);
  assert.equal(actions(client, 'AddAppComponents').length, 1);
  assert.equal(actions(client, 'PublishXml').length, 0);
  assert.match(result.content[0].text, /ValidateApp \(failed\):\n- Error: App does not contain Site Map\n/);
  assert.match(result.content[0].text, /was not published because ValidateApp reported errors/);
  const body = payload(result);
  assert.deepEqual(body.validation.issues, [{ errorType: 'Error', message: 'App does not contain Site Map', componentType: 80, componentId: APP_ID }]);
  assert.equal(body.published, false);
});

test('validation warnings do not stop the publish; validate: false skips ValidateApp', async () => {
  const warning = { AppValidationResponse: { ValidationSuccess: true, ValidationIssueList: [{ ErrorType: 'Warning', Message: 'No views selected' }] } };
  const warned = zooDataverse({ validation: warning });
  const result = await tools(warned).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck'], publish: true });
  assert.ok(!result.isError, result.content[0].text);
  assert.equal(actions(warned, 'PublishXml').length, 1);

  const unvalidated = zooDataverse({ validation: { AppValidationResponse: { ValidationSuccess: false, ValidationIssueList: [{ ErrorType: 'Error', Message: 'x' }] } } });
  const forced = await tools(unvalidated).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck'], validate: false, publish: true });
  assert.ok(!forced.isError, forced.content[0].text);
  assert.equal(unvalidated.callsTo('callFunction').length, 0);
  assert.equal(actions(unvalidated, 'PublishXml').length, 1);
});

// The shape ValidateApp returned for an app whose site map shows a table the app does not contain.
const SITEMAP_NEEDS_TABLE = {
  '@odata.context': 'https://contoso.api.crm4.dynamics.com/api/data/v9.2/$metadata#Microsoft.Dynamics.CRM.ValidateAppResponse',
  AppValidationResponse: {
    ValidationSuccess: true,
    ValidationIssueList: [
      {
        ErrorType: 'Warning', Message: null, DisplayName: 'Site Map', ComponentId: SITEMAP, ComponentType: 62, ComponentSubType: 0,
        ParentEntityId: '00000000-0000-0000-0000-000000000000', ParentEntityName: '', CRMErrorCode: 0,
        RequiredComponents: [{ DisplayName: 'Health Check', SchemaName: 'zoo_healthcheck', ComponentType: 1, ComponentSubType: 0, ComponentId: HEALTH, ParentEntityId: '00000000-0000-0000-0000-000000000000', ParentEntityName: null }]
      },
      {
        ErrorType: 'Warning', Message: 'Zoo doesn’t reference a form or view. App users will see all forms and views.', DisplayName: null,
        ComponentId: '00000000-0000-0000-0000-000000000000', ComponentType: 0, ComponentSubType: 0, CRMErrorCode: -2147155691, RequiredComponents: []
      }
    ]
  }
};

test('list_app_components with validate names the tables the site map needs', async () => {
  const client = zooDataverse({ validation: SITEMAP_NEEDS_TABLE });
  const result = await tools(client).call('list_app_components', { appUniqueName: 'zoo_ZooManagement', validate: true });
  assert.ok(!result.isError, result.content[0].text);
  assert.deepEqual(client.callsTo('callFunction'), [['ValidateApp', { AppModuleId: APP_ID }]]);
  const text = result.content[0].text;
  assert.match(text, /\nValidateApp \(passed\):\n- Warning: Site Map needs components that are not in the app: Health Check \(zoo_healthcheck, table\)\n- Warning: Zoo doesn’t reference a form or view\. App users will see all forms and views\.\nAdd the missing tables with add_app_components \(tables: \["zoo_healthcheck"\]\)\.\n/);
  assert.deepEqual(payload(result).validation.issues[0], {
    errorType: 'Warning', displayName: 'Site Map', componentType: 62, componentId: SITEMAP,
    requiredComponents: [{ displayName: 'Health Check', schemaName: 'zoo_healthcheck', componentType: 1, componentId: HEALTH }]
  });

  const plain = zooDataverse();
  await tools(plain).call('list_app_components', { appUniqueName: 'zoo_ZooManagement' });
  assert.equal(plain.callsTo('callFunction').length, 0);
});

test('warnings about required components do not stop the publish', async () => {
  const client = zooDataverse({ validation: SITEMAP_NEEDS_TABLE });
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', views: [VIEW], publish: true });
  assert.ok(!result.isError, result.content[0].text);
  assert.equal(actions(client, 'PublishXml').length, 1);
});

test('parseValidation treats a failed validation without issues as blocking information', () => {
  assert.deepEqual(parseValidation({ AppValidationResponse: { ValidationSuccess: false } }), { success: false, issues: [] });
  assert.deepEqual(parseValidation(undefined), { success: false, issues: [] });
});

test('a failed publish is an error that still reports the added components', async () => {
  const client = zooDataverse({ publishError: 'Dataverse API Error: Publish failed. (Code: 0x0)' });
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck'], publish: true });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /^Added 1 component\(s\)/);
  assert.match(result.content[0].text, /Publishing the app failed: Dataverse API Error: Publish failed\./);
  assert.equal(payload(result).published, false);
});

test('add_app_components reports components that appmodulecomponents does not show yet', async () => {
  const client = zooDataverse({ reflectChanges: false });
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck'] });
  assert.ok(!result.isError, result.content[0].text);
  assert.match(result.content[0].text, /appmodulecomponents does not show the change yet for: Table zoo_healthcheck\. Changes to an unpublished app may only show there after the app is published\./);
  assert.deepEqual(payload(result).notYetReflected, [{ type: 'Table', logicalName: 'zoo_healthcheck', objectId: HEALTH }]);
});

test('an unknown table stops add_app_components before any change', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_healthcheck', 'zoo_missing'] });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /^Error adding app components: Table 'zoo_missing' was not found: Dataverse API Error: Could not find an entity/);
  assert.doesNotMatch(result.content[0].text, /HTTP status/);
  assert.equal(client.callsTo('callAction').length, 0);
});

test('add_app_components needs at least one component and valid IDs', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement' });
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /Give at least one component: tables, views, businessProcessFlows, charts, forms, sitemaps\./);
  assert.equal(client.callsTo('callAction').length, 0);

  await assert.rejects(() => tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', forms: ['not-a-guid'] }));
  await assert.rejects(() => tools(client).call('add_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo/../x'] }));
});

test('remove_app_components removes only components that are in the app', async () => {
  const client = zooDataverse();
  const result = await tools(client).call('remove_app_components', { appUniqueName: 'zoo_ZooManagement', tables: ['zoo_zoo', 'zoo_healthcheck'] });
  assert.ok(!result.isError, result.content[0].text);
  assert.deepEqual(actions(client, 'RemoveAppComponents'), [{
    AppId: APP_ID,
    Components: [{ '@odata.type': 'Microsoft.Dynamics.CRM.entity', entityid: ZOO }]
  }]);
  assert.equal(actions(client, 'AddAppComponents').length, 0);
  const body = payload(result);
  assert.deepEqual(body.removed, [{ type: 'Table', logicalName: 'zoo_zoo', objectId: ZOO }]);
  assert.deepEqual(body.notInApp, [{ type: 'Table', logicalName: 'zoo_healthcheck', objectId: HEALTH }]);
  assert.ok(!body.components.some((component) => component.componentType === 1));
  assert.match(result.content[0].text, /^Removed 1 component\(s\) from app 'Zoo Management' \(zoo_ZooManagement\): Table zoo_zoo\.\nNot in the app: Table zoo_healthcheck\./);
});

test('the tools carry MCP annotations', () => {
  const definitions = {};
  const server = { registerTool: (name, definition) => { definitions[name] = definition; } };
  for (const register of [listAppComponentsTool, addAppComponentsTool, removeAppComponentsTool]) register(server, fakeClient());
  assert.equal(definitions.list_app_components.annotations.readOnlyHint, true);
  assert.equal(definitions.add_app_components.annotations.destructiveHint, false);
  assert.equal(definitions.remove_app_components.annotations.destructiveHint, true);
});
