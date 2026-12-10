import { createRequire } from "node:module";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { DataverseClient } from "./dataverse-client.js";
import {
  createTableTool,
  getTableTool,
  updateTableTool,
  deleteTableTool,
  listTablesTool
} from "./tools/table-tools.js";
import {
  createColumnTool,
  getColumnTool,
  updateColumnTool,
  deleteColumnTool,
  listColumnsTool
} from "./tools/column-tools.js";
import {
  createRelationshipTool,
  getRelationshipTool,
  updateRelationshipTool,
  deleteRelationshipTool,
  listRelationshipsTool
} from "./tools/relationship-tools.js";
import {
  getStatusReasonsTool,
  addStatusReasonTool,
  updateStatusReasonTool,
  deleteStatusReasonTool,
  setStatusReasonDefaultTool
} from "./tools/status-reason-tools.js";
import {
  createAlternateKeyTool,
  getAlternateKeyTool,
  listAlternateKeysTool,
  deleteAlternateKeyTool,
  reactivateAlternateKeyTool
} from "./tools/alternate-key-tools.js";
import {
  createOptionSetTool,
  getOptionSetTool,
  updateOptionSetTool,
  deleteOptionSetTool,
  listOptionSetsTool,
  getOptionSetOptionsTool
} from "./tools/optionset-tools.js";
import {
  createPublisherTool,
  createSolutionTool,
  getSolutionTool,
  getPublisherTool,
  listSolutionsTool,
  listPublishersTool,
  setSolutionContextTool,
  getSolutionContextTool,
  clearSolutionContextTool,
  addSolutionComponentTool
} from "./tools/solution-tools.js";
import {
  createRoleTool,
  getRoleTool,
  updateRoleTool,
  deleteRoleTool,
  listRolesTool,
  addPrivilegesToRoleTool,
  removePrivilegeFromRoleTool,
  replaceRolePrivilegesTool,
  getRolePrivilegesTool,
  assignRoleToUserTool,
  removeRoleFromUserTool,
  assignRoleToTeamTool,
  removeRoleFromTeamTool,
  grantTablePrivilegesTool
} from "./tools/role-tools.js";
import {
  createTeamTool,
  getTeamTool,
  updateTeamTool,
  deleteTeamTool,
  listTeamsTool,
  addMembersToTeamTool,
  removeMembersFromTeamTool,
  getTeamMembersTool,
  convertOwnerTeamToAccessTeamTool
} from "./tools/team-tools.js";
import {
  createBusinessUnitTool,
  getBusinessUnitTool,
  updateBusinessUnitTool,
  deleteBusinessUnitTool,
  listBusinessUnitsTool,
  getBusinessUnitHierarchyTool,
  setBusinessUnitParentTool,
  getBusinessUnitUsersTool,
  getBusinessUnitTeamsTool
} from "./tools/businessunit-tools.js";
import {
  exportSolutionSchemaTool,
  generateMermaidDiagramTool
} from "./tools/schema-tools.js";
import {
  generateWebAPICallTool
} from "./tools/webapi-tools.js";
import {
  generatePowerPagesWebAPICallTool
} from "./tools/powerpages-webapi-tools.js";
import {
  managePowerPagesWebAPIConfigTool
} from "./tools/powerpages-config-tools.js";
import {
  createAutoNumberColumnTool,
  updateAutoNumberFormatTool,
  setAutoNumberSeedTool,
  getAutoNumberColumnTool,
  listAutoNumberColumnsTool,
  convertToAutoNumberTool
} from "./tools/autonumber-tools.js";
import {
  createViewTool,
  getViewTool,
  updateViewTool,
  deleteViewTool,
  listViewsTool
} from "./tools/view-tools.js";
import {
  setViewPowerAppsGridControlTool
} from "./tools/view-grid-control-tools.js";
import {
  createFormTool,
  getFormTool,
  updateFormTool,
  deleteFormTool,
  listFormsTool
} from "./tools/form-tools.js";
import {
  createChartTool,
  getChartTool,
  listChartsTool,
  updateChartTool,
  deleteChartTool
} from "./tools/chart-tools.js";
import {
  publishDataverseCustomizationsTool
} from "./tools/publish-tools.js";
import {
  createBusinessProcessFlowTool,
  getBusinessProcessFlowTool,
  listBusinessProcessFlowsTool,
  updateBusinessProcessFlowTool,
  activateBusinessProcessFlowTool,
  deactivateBusinessProcessFlowTool,
  deleteBusinessProcessFlowTool,
  listBusinessProcessFlowStagesTool,
  buildBusinessProcessFlowXamlTool
} from "./tools/bpf-tools.js";
import {
  createDataverseRecordTool,
  createDataverseRecordsTool,
  updateDataverseRecordsTool,
  deleteDataverseRecordsTool
} from "./tools/record-tools.js";
import {
  getDataverseRecordTool,
  queryDataverseRecordsTool
} from "./tools/record-read-tools.js";
import {
  registerWebAPIResources
} from "./resources/webapi-resources.js";
import {
  registerPowerPagesResources
} from "./resources/powerpages-resources.js";
import {
  listDataverseEnvironmentsTool,
  setDataverseEnvironmentTool,
  getActiveDataverseEnvironmentTool,
  getDataverseAuthStatusTool
} from "./tools/environment-tools.js";
import {
  listAppComponentsTool,
  addAppComponentsTool,
  removeAppComponentsTool
} from "./tools/app-module-tools.js";
import {
  SolutionSync,
  syncSolutionTool
} from "./tools/pac-tools.js";
import {
  PluginDeployer,
  deployPluginsTool,
  exportPluginManifestTool,
  invokeCustomApiTool,
  pushPcfTool,
  deployWebResourcesTool
} from "./tools/plugin-deploy-tools.js";

// Name and version come from package.json (next to build/ in the published package), so the
// handshake always reports the build that is running.
const packageJson = createRequire(import.meta.url)("../package.json") as { name: string; version: string };

export interface ServerDependencies {
  client: DataverseClient;
  solutionSync: SolutionSync;
  /** Optional so existing callers keep working; a default deployer reads DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS. */
  pluginDeployer?: PluginDeployer;
}

/**
 * A fully registered MCP server. Stdio uses one; Streamable HTTP creates one per session.
 * Every server shares the dependencies passed in, so sessions see the same environment,
 * solution context, sign-in and pac profile.
 */
export function createDataverseMcpServer({ client, solutionSync, pluginDeployer }: ServerDependencies): McpServer {
  const server = new McpServer({
    name: packageJson.name,
    version: packageJson.version
  });

  // Register table tools
  createTableTool(server, client);
  getTableTool(server, client);
  updateTableTool(server, client);
  deleteTableTool(server, client);
  listTablesTool(server, client);

  // Register column tools
  createColumnTool(server, client);
  getColumnTool(server, client);
  updateColumnTool(server, client);
  deleteColumnTool(server, client);
  listColumnsTool(server, client);

  // Register relationship tools
  createRelationshipTool(server, client);
  getRelationshipTool(server, client);
  updateRelationshipTool(server, client);
  deleteRelationshipTool(server, client);
  listRelationshipsTool(server, client);

  // Register Status Reason tools
  getStatusReasonsTool(server, client);
  addStatusReasonTool(server, client);
  updateStatusReasonTool(server, client);
  deleteStatusReasonTool(server, client);
  setStatusReasonDefaultTool(server, client);

  // Register alternate key tools
  createAlternateKeyTool(server, client);
  getAlternateKeyTool(server, client);
  listAlternateKeysTool(server, client);
  deleteAlternateKeyTool(server, client);
  reactivateAlternateKeyTool(server, client);

  // Register option set tools
  createOptionSetTool(server, client);
  getOptionSetTool(server, client);
  updateOptionSetTool(server, client);
  deleteOptionSetTool(server, client);
  listOptionSetsTool(server, client);
  getOptionSetOptionsTool(server, client);

  // Register solution and publisher tools
  createPublisherTool(server, client);
  createSolutionTool(server, client);
  getSolutionTool(server, client);
  getPublisherTool(server, client);
  listSolutionsTool(server, client);
  listPublishersTool(server, client);

  // Register solution context tools
  setSolutionContextTool(server, client);
  getSolutionContextTool(server, client);
  clearSolutionContextTool(server, client);
  addSolutionComponentTool(server, client);

  // Register role tools
  createRoleTool(server, client);
  getRoleTool(server, client);
  updateRoleTool(server, client);
  deleteRoleTool(server, client);
  listRolesTool(server, client);

  // Register role privilege tools
  addPrivilegesToRoleTool(server, client);
  removePrivilegeFromRoleTool(server, client);
  replaceRolePrivilegesTool(server, client);
  getRolePrivilegesTool(server, client);
  grantTablePrivilegesTool(server, client);

  // Register role assignment tools
  assignRoleToUserTool(server, client);
  removeRoleFromUserTool(server, client);
  assignRoleToTeamTool(server, client);
  removeRoleFromTeamTool(server, client);

  // Register team tools
  createTeamTool(server, client);
  getTeamTool(server, client);
  updateTeamTool(server, client);
  deleteTeamTool(server, client);
  listTeamsTool(server, client);

  // Register team membership tools
  addMembersToTeamTool(server, client);
  removeMembersFromTeamTool(server, client);
  getTeamMembersTool(server, client);
  convertOwnerTeamToAccessTeamTool(server, client);

  // Register business unit tools
  createBusinessUnitTool(server, client);
  getBusinessUnitTool(server, client);
  updateBusinessUnitTool(server, client);
  deleteBusinessUnitTool(server, client);
  listBusinessUnitsTool(server, client);

  // Register business unit hierarchy and relationship tools
  getBusinessUnitHierarchyTool(server, client);
  setBusinessUnitParentTool(server, client);
  getBusinessUnitUsersTool(server, client);
  getBusinessUnitTeamsTool(server, client);

  // Register schema export tool
  exportSolutionSchemaTool(server, client);

  // Register Mermaid diagram generation tool
  generateMermaidDiagramTool(server, client);

  // Register WebAPI call generator tool
  generateWebAPICallTool(server, client);

  // Register PowerPages WebAPI call generator tool
  generatePowerPagesWebAPICallTool(server, client);

  // Register PowerPages configuration management tool
  managePowerPagesWebAPIConfigTool(server, client);

  // Register AutoNumber column tools
  createAutoNumberColumnTool(server, client);
  updateAutoNumberFormatTool(server, client);
  setAutoNumberSeedTool(server, client);
  getAutoNumberColumnTool(server, client);
  listAutoNumberColumnsTool(server, client);
  convertToAutoNumberTool(server, client);

  // Register WebAPI code generation resources
  registerWebAPIResources(server, client);

  // Register PowerPages code generation resources
  registerPowerPagesResources(server, client);

  // Register Dataverse environment discovery/switching tools
  listDataverseEnvironmentsTool(server, client);
  setDataverseEnvironmentTool(server, client);
  getActiveDataverseEnvironmentTool(server, client);
  getDataverseAuthStatusTool(server, client);

  // Register view tools
  createViewTool(server, client);
  getViewTool(server, client);
  updateViewTool(server, client);
  deleteViewTool(server, client);
  listViewsTool(server, client);
  setViewPowerAppsGridControlTool(server, client);

  // Register form tools
  createFormTool(server, client);
  getFormTool(server, client);
  updateFormTool(server, client);
  deleteFormTool(server, client);
  listFormsTool(server, client);

  // Register chart tools
  createChartTool(server, client);
  getChartTool(server, client);
  listChartsTool(server, client);
  updateChartTool(server, client);
  deleteChartTool(server, client);

  // Register publish tool
  publishDataverseCustomizationsTool(server, client);

  // Register model-driven app component tools
  listAppComponentsTool(server, client);
  addAppComponentsTool(server, client);
  removeAppComponentsTool(server, client);

  // Register business process flow tools
  createBusinessProcessFlowTool(server, client);
  getBusinessProcessFlowTool(server, client);
  listBusinessProcessFlowsTool(server, client);
  updateBusinessProcessFlowTool(server, client);
  activateBusinessProcessFlowTool(server, client);
  deactivateBusinessProcessFlowTool(server, client);
  deleteBusinessProcessFlowTool(server, client);
  listBusinessProcessFlowStagesTool(server, client);
  buildBusinessProcessFlowXamlTool(server, client);

  // Register record tools
  getDataverseRecordTool(server, client);
  queryDataverseRecordsTool(server, client);
  createDataverseRecordTool(server, client);
  createDataverseRecordsTool(server, client);
  updateDataverseRecordsTool(server, client);
  deleteDataverseRecordsTool(server, client);

  // Register the pac-based solution sync tool
  syncSolutionTool(server, client, solutionSync);

  // Register the plug-in and Custom API deployment tool
  const deployer = pluginDeployer ?? new PluginDeployer();
  deployPluginsTool(server, client, deployer);
  exportPluginManifestTool(server, client, deployer);
  invokeCustomApiTool(server, client);
  pushPcfTool(server, client, solutionSync, deployer);
  deployWebResourcesTool(server, client, deployer);

  return server;
}
