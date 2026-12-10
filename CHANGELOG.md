# Changelog

All notable changes to the Dataverse MCP Server project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.49]

### Added
- `deploy_plugins`: registers a plug-in assembly from a registration manifest (JSON) in the working folder: the assembly content, its plug-in types, Custom APIs with request parameters and response properties, steps (message, table, stage, mode, rank, name, description, filtering attributes, async auto-delete) and step images. The same Web API writes the Plugin Registration Tool makes, each with `MSCRM.SolutionUniqueName` (the `solutionUniqueName` input or the solution context).
  - Plans by default and writes nothing; `apply: true` writes only what differs, then plans again and returns `remainingDifferences`, which is empty when everything landed.
  - Writes only to environments listed in `DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS`; unset, nothing is written. Plans work anywhere.
  - Refuses an unsigned dll, a dll with another name, plug-in types that are not public non-abstract classes in it, paths outside the working folder, and (unless `allowMissingTypes`) replacing an environment dll that defines types the new one lacks.
  - Reports what Dataverse cannot update (Custom API binding and function flags, parameter types) as failed instead of changing it; reports steps and images the manifest does not list as `unlisted` and deletes them only with `removeUnlisted`; never changes a step's state, impersonation or configuration.
  - Steps on no table (`primaryEntity: "none"`, such as Associate) are registered without a message filter.
  - Webhook and Service Bus steps: a step with `serviceEndpoint` (the endpoint's name) is registered on that existing service endpoint, with filtering attributes and images like any step; `serviceEndpoints` in the manifest owns an endpoint's steps for `removeUnlisted`. Endpoints themselves are never created or changed.
- `export_plugin_manifest`: the manifest of an assembly as it is registered (types, steps, images, the Custom APIs its types implement, and with `serviceEndpoints` the steps of those webhooks), returned and optionally written into the working folder; notes name what a manifest does not carry.
- `push_pcf`: `pac pcf push --solution-unique-name <solution> --environment <active environment>` in a PCF project folder of the working folder (with a `.pcfproj` and `node_modules`), through the `sync_solution` pac runner (same profile, queue and redaction); default timeout 20 minutes. Development environments only.
- `deploy_web_resources`: uploads web resource files from the working folder, updating by unique name or creating with the type from the extension, in the solution; publishes only the changed ones (`PublishXml`) and reads the content back. Plans by default; development environments only.
- `invoke_custom_api`: runs a Custom API by unique name (action as POST, function as GET with parameter aliases, bound to a row or an entity set when it is) and returns its response properties, to check what a deployed plug-in does.
- `src/tools/assembly-metadata.ts`: reads a .NET assembly's name, version, culture, public key token and types from its ECMA-335 metadata, without .NET. Checked against `System.Reflection.Metadata` on three real plug-in and Custom API assemblies (370, 586 and 428 types).
- `DataverseClient.writeInSolution` for writes with an explicit solution and the response headers.
- Unit tests with an in-memory Dataverse and a small signed fixture assembly (`test/fixtures/DDSol.DeployTest.Plugins.dll`, source in `test/fixtures/deploytest-plugin`).

### Checked live
- In a development environment: create, no-op re-run, update of filtering attributes, image attributes and descriptions, a refused parameter type change, removal with `removeUnlisted`, an assembly content update, and a webhook step (create, filtering and image update, export, removal), a web resource (create, update, publish, read-back, unchanged re-run) and a PCF control pushed with `pac pcf push` (113 s; the control landed in the solution, no `PowerAppsTools_` solution); the Custom API answered with the new code, and the components were in the solution. Everything was removed afterwards.
- In DDSOL_DEV (plans only): the QA and Decision Point manifests of DDSol IS and an exported manifest of all of `DDSol.IS.Plugins` (37 types, 59 steps, 32 images) plan as unchanged.

## [0.2.48]

### Added
- **Streamable HTTP transport.** With `MCP_HTTP_PORT` set (or `--http <port>`), the server serves MCP over Streamable HTTP on `0.0.0.0:<port>` (`MCP_HTTP_HOST` changes the address) instead of stdio, which stays the default. The endpoint is `/mcp`; `GET /healthz` answers `200 ok`. Sessions are stateful, as in the MCP SDK's example: each `initialize` request gets its own transport and server instance, later requests are routed by the `mcp-session-id` header, GET (SSE) and DELETE are handled, and closed sessions are removed. Several sessions run at once and share one Dataverse client. With `MCP_HTTP_TOKEN` set, every request to `/mcp` must carry `Authorization: Bearer <token>`, otherwise the answer is 401. Other command-line arguments are still ignored. Logs go to stderr only. No new runtime dependency.
- `sync_solution`: brings a Dataverse solution into the working folder with the Power Platform CLI. `mode: auto` (default) runs `pac solution sync --solution-folder <folder>` when the folder holds a solution project (a `.cdsproj`, `src/Other/Solution.xml` or `Other/Solution.xml`) and `pac solution clone --name <solution> --outputDirectory <parent>` otherwise; `clone` and `sync` force one of them. The solution defaults to the solution context, the folder to `Solutions/<solution>`; absolute paths, paths that leave the working folder and symbolic links out of it are refused, and a clone must land in a folder named after the solution. With `DATAVERSE_AUTH_MODE=client_secret` the server creates and selects its own pac profile `ddsol-mcp` for the active environment once per process, and again when the environment changes; other modes use the pac profile already selected. pac runs through `execFile` without a shell, one command at a time, with a timeout (default 10 minutes). The result holds the command, exit code, folder and the last 60 lines of output, with the client secret replaced by `***` there and in the log. The files are not committed; the host that runs the server commits them.
- Unit tests for the HTTP mode (parallel sessions, `/healthz`, the bearer token, ignored arguments) and for `sync_solution`'s decisions, folder checks and redaction, with pac replaced by a fake. The real pac commands are not covered by the tests.

### Changed
- `src/index.ts` only reads the configuration and picks the transport; `createDataverseMcpServer` in `src/server.ts` builds a fully registered server around a shared `DataverseClient` and `SolutionSync`.

## [0.2.47]

### Added
- Model-driven app component tools, so an agent can add a new table to an app without the app designer (`appmodulecomponent` rows cannot be created directly):
  - `list_app_components`: the components of an app found by `appUniqueName` or `appId` as the app designer shows them, with table logical names, the names of forms, views, charts, site maps and business process flows, and what is not published yet. With `validate: true` it also runs `ValidateApp` and names the components the app needs but lacks, such as a table its site map shows. Read-only.
  - `add_app_components`: the unbound `AddAppComponents` action for `tables` (logical names), `forms`, `views`, `charts`, `sitemaps` and `businessProcessFlows`. Skips components already in the app, checks the change against the app's components afterwards, then runs `ValidateApp` (default) and, with `publish: true`, publishes the app module alone. A change Dataverse did not make, a component it changed without being asked, or a validation error stops the publish and makes the result an error; validation warnings do not.
  - `remove_app_components`: the `RemoveAppComponents` counterpart.
  - Components are read from the app's unpublished version (`RetrieveUnpublished`), which is what the actions and `ValidateApp` change and check; the published version has its own `appmoduleidunique`. An app that was saved but never published is found through `RetrieveUnpublishedMultiple`.
  - A table is sent as a reference of its own type (`Microsoft.Dynamics.CRM.<logical name>` with its primary key set to the `MetadataId`). A `Microsoft.Dynamics.CRM.entity` reference adds the base `entity` table instead, whatever `entityid` it carries (seen in a development environment).
- `DataverseClient.callFunction` for unbound functions such as `ValidateApp(AppModuleId=<guid>)` (GET, no namespace). `callAction` sends `AddAppComponents` and `RemoveAppComponents` without the namespace.
- `test/test-app-components-live.mjs`: a live check of the three tools, read-only unless `DATAVERSE_APP_TEST_TABLE` names a table to add to the app and remove again (`DATAVERSE_URL=<environment> DATAVERSE_APP=<app unique name> node test/test-app-components-live.mjs`).

## [0.2.46]

### Added
- `query_dataverse_records`: a generic, read-only query over any entity set, with OData options (`select`, `filter`, `orderby`, `expand`, `top`, `count`, `apply`) or `fetchXml`. It follows `@odata.nextLink` up to `maxRecords` (default 50, at most 5000), returns `nextLink` to continue (only links to the active environment's Web API are followed, so the token never leaves it), and returns `nextPage` and the decoded `pagingCookie` for FetchXML paging.
- `get_dataverse_record`: reads one row by GUID or alternate key, with `select` and `expand`.
- Both tools return formatted values and lookup annotations by default (`includeFormattedValues`), drop `@odata.etag`, and carry the MCP `readOnlyHint` annotation.
- `test/test-records-read-live.mjs`: a read-only live check of both tools (`DATAVERSE_URL=<environment> node test/test-records-read-live.mjs`).

### Changed
- `DataverseClient.get` accepts request headers.

## [0.2.45]

### Fixed
- **Writes no longer fail with an empty HTTP 500.** Since 0.2.44 every non-GET request carried `Prefer: odata.include-annotations="Microsoft.PowerApps.CDS.ErrorDetails*,…"`. Dataverse rejects the partial-name wildcard `ErrorDetails*` with an empty HTTP 500, so every create, update, delete, publish and action call failed while reads kept working. The preference is now `odata.include-annotations="Microsoft.PowerApps.CDS.*"`, which returns the same error-detail annotations (including `InnerError.Message`) and leaves successful responses unchanged. A unit test now rejects partial-name wildcards in the preference.

## [0.2.44]

### Fixed
- **Device-code sign-in no longer loops.** Every token-endpoint error except `authorization_declined`, `access_denied` and `expired_token` was reported as "sign-in still pending" with the same code, forever, and nothing was logged. Now only `authorization_pending` and `slow_down` keep the code, and `slow_down` adds 5 seconds to the polling interval. `expired_token` and `bad_verification_code` issue a new code. `authorization_declined`, `invalid_grant`, `invalid_client`, Conditional Access and consent errors end the sign-in with `Sign-in failed:` plus the Entra `error`, `error_description`, `error_codes`, `correlation_id`, `trace_id` and `timestamp`. Network errors keep the code and are reported. Every poll outcome is logged to stderr, without codes or tokens.
- Parallel tool calls share one sign-in instead of requesting codes that overwrite each other. A sign-in completed by another server process is picked up from the token cache.
- Every authentication call (device code, token poll, refresh, client credentials, Global Discovery) times out after 30 seconds.
- A cached sign-in is no longer discarded because of a network error during refresh.
- Dataverse errors keep their first line and now include the inner error, the `@Microsoft.PowerApps.CDS.*` error-detail annotations, the HTTP status and `x-ms-service-request-id`. Errors no longer carry the request configuration, which contained the bearer token.
- `create_dataverse_column` applies `format` to String columns; it was ignored, so Url, Email, Phone and TextArea columns were created as Text.
- `create_dataverse_table` sends `isAuditEnabled`, `isDuplicateDetectionEnabled`, `isValidForQueue`, `isConnectionsEnabled`, `isMailMergeEnabled` and `isDocumentManagementEnabled`, which were accepted but ignored.
- `create_dataverse_alternate_key` no longer reports a created key as missing when metadata has not caught up.
- stdout carries only JSON-RPC frames. Nine diagnostic `console.log` calls wrote to it, including "Loaded solution context" at startup and every progress line of the schema export.
- The MCP handshake reports the package name and version instead of `0.2.2`.
- Environment URLs are normalised (case, trailing slash, a pasted `/api/data/v9.2` path), so one environment no longer has several token cache entries, and a trailing slash in `DATAVERSE_URL` no longer produces `//api/data` request URLs.
- Tools called without an environment say so instead of starting a sign-in for an invalid scope.
- `update_dataverse_view` sends `If-Match: *`, so a wrong view ID cannot turn into a create. A `0x80040216` failure on a Quick Find view adds a note that the view may have to be edited in the maker portal.
- Reads that fail with `0x80040217` or `0x80060888` right after a write are retried once.
- The build output is cleaned before compiling, so files of deleted sources are no longer published.

### Added
- Business process flow (BPF) tools: `create_business_process_flow`, `get_business_process_flow`, `list_business_process_flows`, `update_business_process_flow`, `activate_business_process_flow`, `deactivate_business_process_flow`, `delete_business_process_flow`, `list_business_process_flow_stages` and `build_business_process_flow_xaml`. Processes are `workflow` rows (category 4) whose stages and steps live in the `xaml` column; the tools accept either complete XAML or a compact JSON definition (entity segments → stages → steps/branches, cross-table relationships, else branches) that `src/tools/bpf-xaml.ts` turns into XAML mirroring real solution exports byte-for-byte (verified by `test/test-bpf-xaml-roundtrip.mjs` against nine exported processes). Column control ClassIds and branch value types are resolved from table metadata; the unique name is validated against the solution prefix; activation reads back the generated BPF table and reminds about role privileges; definition changes and deletes are refused unless the process is in Draft state.
- `create_dataverse_table` and `update_dataverse_table` expose `isBusinessProcessEnabled` (`IsBusinessProcessEnabled`), the one-way flag a table needs before a business process flow can target it; the update tool rejects switching it back off.
- `test/test-bpf-live.mjs` drives the built server over stdio through the MCP SDK client for an end-to-end BPF check (create, activate, generated table and stages, deactivate, update, reactivate, delete) in a real environment.
- One sign-in covers the Global Discovery Service and every environment in the tenant: before asking for a device sign-in, the server reuses a refresh token cached for another resource. Tokens of different accounts are never mixed.
- The Global Discovery token is cached like environment tokens, so a new session can list environments without signing in.
- `get_dataverse_auth_status`: a read-only sign-in status (cached sign-ins, sign-ins in progress with the last check result, recent errors). It never shows tokens.
- `update_dataverse_column`: `format` (String columns) and `integerFormat` (Integer columns). `create_dataverse_column`: `integerFormat`, and `format` also accepts `TickerSymbol` and `Json`. Both tools read the stored format back and warn on a mismatch.
- `set_solution_context`: `saveAsProjectDefault`.
- `get_dataverse_form`: `includeFormJson` (default `false`); `formjson` is omitted unless requested.
- `create_dataverse_relationship`: `referencingAttributeRequiredLevel` and `referencingAttributeDescription` for the lookup column.
- `get_role_privileges` returns the access depth of each privilege.
- `DATAVERSE_MCP_STATE_DIR`: where per-folder state is kept (default `%LOCALAPPDATA%\dataverse-mcp` or `~/.local/state/dataverse-mcp`).
- Unit tests (`npm test`) for authentication, error formatting, session handling and the changed tools.

### Changed
- **The environment is chosen per session.** It is no longer saved to `.dataverse-mcp-environment.json` or restored on start; only `DATAVERSE_URL` preselects one. The environment last used in a folder is offered as a suggestion.
- **`.dataverse-mcp` is a project file meant to be committed.** It no longer stores `lastUpdated`. A solution other than the project default applies to the current session only (`saveAsProjectDefault` changes the file), and `clear_solution_context` no longer deletes the file. `get_solution_context` verifies the solution and its publisher prefix against the active environment.
- Sign-ins in progress are stored next to the token cache instead of the working folder. `.dataverse-mcp-environment.json` and `.dataverse-mcp-pending-*.json` files left by earlier versions are migrated and removed on start.
- The sign-in prompt is no longer prefixed with "Authentication failed:"; its first line is still `Sign-in required to continue.`
- `create_dataverse_table`: the six flags above are optional without a default. Omitted flags keep the Dataverse defaults; before, they were effectively `false`.
- Token cache files are written atomically, with owner-only permissions on macOS and Linux.
- Node.js 18 or later is required.

## [0.2.43]

Changes released between 0.2.9 and 0.2.43.

### Added
- `create_dataverse_record` creates one business-data record in an explicit Dataverse entity set. It supports structured record payloads, `@odata.bind` lookup bindings, and requires `confirmCreate: true` before writing data.
- `create_dataverse_records`, `update_dataverse_records`, and `delete_dataverse_records` support confirmed bulk business-data mutations of up to 25 records per call. Creates return record representations, updates re-fetch records for verification, and delete responses confirm completed deletes.
- `set_dataverse_view_powerapps_grid_control` adds or reconfigures the Power Apps grid control on a specific system view by editing its LayoutXML `controlDescriptions`, exposing the full documented parameter set (editing, filtering, sorting, grouping, aggregation, selection, pagination, list-view options, lookup behavior, customizer control, and form factors).
- `update_dataverse_relationship` updates an existing relationship's cascade behaviors (including RollupView), associated menu configuration, and Advanced Find/hierarchical flags, preserving every unsupplied field from the current relationship.
- `create_dataverse_relationship` now configures the RollupView cascade behavior and supports separate associated menu configuration per entity for Many-to-Many relationships.

### Removed
- Removed the experimental model-driven app tools. Model-driven app creation, component management, sitemap editing, and app validation are no longer exposed by this MCP package.
- Removed the table-level Power Apps grid control tools (`list_dataverse_custom_controls`, `get_dataverse_custom_control`, `list_dataverse_table_grid_control_configs`, `get_dataverse_table_grid_control_config`, `set_dataverse_table_powerapps_grid_control`). This mechanism only configured the table-wide grid control, not the per-view custom control assignment shown in the maker portal's view designer, and is no longer needed.

## [0.2.8]

### Enhanced
- **PowerPages WebAPI Generator** - Major enhancement with schema-aware capabilities and @odata.bind relationship management
  - **Schema-Aware Operation**: Added `resolvePowerPagesEntityInfo()` function for automatic entity metadata retrieval and intelligent field selection
  - **@odata.bind Support**: Complete relationship management with `processPowerPagesODataBindProperties()` function for creating, updating, and removing relationships
  - **Intelligent Field Selection**: Automatically includes primary ID and primary name fields when no selection specified, eliminating manual field specification
  - **Navigation Property Mapping**: Automatic mapping of lookup columns to correct navigation properties using live entity metadata
  - **Payload Correction**: Automatically converts lookup attribute names to proper navigation properties (e.g., `accountid` → `accountid@odata.bind`)
  - **Enhanced Code Generation**: Added `generatePowerPagesSampleBodyFromSchema()` for intelligent payload creation with schema validation
  - **PowerPages URL Format**: Maintains PowerPages-specific `/_api/[logicalEntityName]s` format with automatic 's' suffix while adding schema awareness
  - **React Component Enhancement**: Enhanced React components with relationship management, error handling, and schema information display
  - **Authentication Integration**: Comprehensive PowerPages authentication patterns with user context access and request verification token handling

### Added
- **PowerPages Schema-Aware Features** - Complete schema-aware capabilities matching main WebAPI tool functionality
  - **Metadata Retrieval**: Live entity metadata retrieval for accurate field names, navigation properties, and relationship information
  - **Relationship Management**: Full @odata.bind support for creating, updating, and removing relationships in PowerPages environments
  - **URL Normalization**: Ensures @odata.bind values use correct PowerPages-relative format for optimal compatibility
  - **Schema Information Display**: Generated output now includes comprehensive entity schema information for developer reference
  - **Enhanced Documentation**: Comprehensive examples showing schema-aware features, relationship management, and PowerPages-specific patterns
  - **Testing Infrastructure**: Complete offline test suite verifying all 12 enhanced features including schema-aware capabilities and @odata.bind support

### Changed
- **PowerPages WebAPI Tool Architecture** - Enhanced tool implementation with advanced capabilities
  - **Helper Functions**: Added three new helper functions (`resolvePowerPagesEntityInfo`, `processPowerPagesODataBindProperties`, `generatePowerPagesSampleBodyFromSchema`) for schema-aware operation
  - **Output Enhancement**: Generated code now includes schema information, relationship examples, and comprehensive error handling patterns
  - **React Examples**: Enhanced React component examples with relationship handling, authentication context, and modern development patterns
  - **Documentation Updates**: Updated README.md with comprehensive PowerPages WebAPI Generator documentation showing new schema-aware capabilities

### Technical Improvements
- **PowerPages Integration**: Seamless integration with PowerPages authentication, security, and URL patterns while adding advanced schema capabilities
- **Code Quality**: Generated code includes proper error handling, authentication patterns, and PowerPages best practices with schema validation
- **Developer Experience**: Schema-aware features eliminate manual field specification and ensure accurate navigation properties for improved productivity
- **Maintainability**: Schema-aware generation ensures code stays current with Dataverse schema changes, reducing maintenance overhead

## [0.2.7]

### Added
- **AutoNumber Column Management** - Comprehensive AutoNumber column operations with 6 new tools
  - `create_autonumber_column` - Create AutoNumber columns with customizable format patterns using sequential numbers, random strings, and datetime placeholders
  - `update_autonumber_format` - Update existing AutoNumber column formats to change how future values are generated
  - `set_autonumber_seed` - Set seed values for sequential numbering using the SetAutoNumberSeed action (environment-specific, not included in solutions)
  - `get_autonumber_column` - Retrieve detailed AutoNumber column information including current format and configuration
  - `list_autonumber_columns` - List all AutoNumber columns in specific tables or across all tables in the environment
  - `convert_to_autonumber` - Convert existing text columns to AutoNumber columns with format validation
  - Enhanced table creation with `primaryNameAutoNumberFormat` parameter for creating tables with AutoNumber primary name columns

### Enhanced
- **AutoNumber Format Support** - Complete implementation of Microsoft Dataverse AutoNumber format patterns
  - **Sequential Numbers**: `{SEQNUM:n}` placeholder with configurable zero-padding (e.g., `{SEQNUM:5}` generates 00001, 00002, 00003)
  - **Random Strings**: `{RANDSTRING:n}` placeholder with 1-6 character random alphanumeric strings (e.g., `{RANDSTRING:3}` generates A7K, M3X, Q9Z)
  - **DateTime Formatting**: `{DATETIMEUTC:format}` placeholder with custom date/time patterns (e.g., `{DATETIMEUTC:yyyyMMdd}` generates 20250814)
  - **Complex Format Patterns**: Support for combining multiple placeholders (e.g., `"ORD-{DATETIMEUTC:yyyy}-{SEQNUM:4}-{RANDSTRING:2}"`)
  - **Format Validation**: Comprehensive validation of AutoNumber format patterns with constraint checking and error handling

### Changed
- **Table Creation Enhancement** - `create_dataverse_table` now supports AutoNumber primary name columns
  - Added `primaryNameAutoNumberFormat` parameter for creating tables with automatically generated primary name values
  - Automatic max length adjustment for AutoNumber primary name columns to accommodate format expansion
  - Seamless integration with existing table creation workflow and solution context management

### Technical Improvements
- **AutoNumber Implementation** - Complete AutoNumber column lifecycle management
  - Format pattern validation with regex checking and placeholder constraint enforcement
  - SetAutoNumberSeed action integration for controlling sequential number starting values
  - Proper handling of environment-specific seed values (not transferred with solutions)
  - Column conversion support with validation for existing text columns
  - Comprehensive error handling for format validation and API operations

### Documentation
- **Comprehensive AutoNumber Documentation** - Complete documentation coverage in README.md
  - **AutoNumber Column Operations** section with detailed tool descriptions and usage examples
  - **Creating AutoNumber Columns** section with practical examples and format pattern demonstrations
  - **AutoNumber Format Placeholders** reference table with examples and output samples
  - **AutoNumber Format Examples** showing various pattern combinations and use cases
  - **Creating Tables with AutoNumber Primary Names** examples for direct table creation with AutoNumber
  - **AutoNumber Best Practices** covering format design, seed management, column configuration, and environment considerations
  - Updated key features list, table of contents, and API reference to include AutoNumber capabilities

### Testing
- **AutoNumber Test Suite** - Comprehensive testing infrastructure for AutoNumber functionality
  - `test/test-autonumber-tools.cjs` - Complete test suite covering all AutoNumber tools and operations
  - Format validation testing with various placeholder combinations and constraint checking
  - Tool execution verification (requires environment variables for live Dataverse testing)
  - Integration testing with solution context and table creation workflows

## [0.2.6]

### Added
- Column metadata enrichment: get_dataverse_column now returns navigationProperty for Lookup columns to simplify @odata.bind usage.
- Schema export enrichment: navigationProperty is included for Lookup columns by mapping ManyToOneRelationships (ReferencingAttribute -> ReferencingEntityNavigationPropertyName).

### Changed
- WebAPI generator is now schema-aware and produces payloads aligned to the actual table schema:
  - Generates primary name and a small set of required fields when data is not provided (create), or updatable fields for update.
  - Uses correct navigationProperty names for Lookup associations.
  - Defaults retrieve/retrieveMultiple $select to include primary id and primary name when no select is provided.
- @odata.bind output normalization:
  - Always emits relative references (e.g., "/accounts(GUID)") without base URL.
  - Normalizes absolute URLs and "/api/data/v9.2/..." forms to relative "/entityset(id)".
- User payload correction for lookups:
  - Detects when a payload mistakenly uses the Lookup attribute logical name instead of the navigation property.
  - Rewrites keys to "<navigationProperty>@odata.bind" and normalizes values to relative references.
  - Upgrades plain logical-name keys containing entity refs (e.g., "owningbusinessunit": "accounts(GUID)") to proper "<navigationProperty>@odata.bind" entries.

### Fixed
- More robust metadata retrieval for WebAPI generation (fallbacks for $select on singletons and attribute lists).
- Ensures generation remains functional even when some metadata endpoints behave inconsistently by applying defensive fallbacks.
## [0.2.5]

### Enhanced
- **Tool Descriptions and AI Context** - Major improvement to MCP tool registration for better AI understanding
  - **Updated All 60+ Tools** - Migrated from `server.tool()` to `server.registerTool()` method across all 12 tool files
  - **Comprehensive Tool Descriptions** - Added detailed descriptions for every tool explaining purpose, use cases, and important considerations
  - **Enhanced AI Integration** - Tools now provide rich context to AI systems about their functionality and appropriate usage scenarios
  - **Improved Developer Experience** - Tool titles and descriptions make the MCP server more discoverable and easier to use
  - **Better Documentation** - Each tool now includes warnings for destructive operations and guidance on prerequisites

### Changed
- **MCP Tool Registration Architecture** - Updated tool registration pattern across entire codebase
  - **Table Tools** (5 tools) - Enhanced descriptions for table CRUD operations with ownership and feature configuration guidance
  - **Column Tools** (5 tools) - Detailed descriptions for column management with data type and validation information
  - **Relationship Tools** (4 tools) - Comprehensive descriptions for relationship creation with cascade behavior guidance
  - **Option Set Tools** (6 tools) - Enhanced descriptions for choice list management with reusability information
  - **Solution Tools** (8 tools) - Detailed descriptions for solution and publisher management with customization context
  - **Security Role Tools** (13 tools) - Comprehensive descriptions for permission management with access level guidance
  - **Team Tools** (9 tools) - Enhanced descriptions for team management with membership and permission information
  - **Business Unit Tools** (8 tools) - Detailed descriptions for organizational hierarchy management
  - **Schema Tools** (2 tools) - Comprehensive descriptions for schema export and diagram generation
  - **WebAPI Tools** (3 tools) - Enhanced descriptions for code generation with platform-specific guidance

### Technical Improvements
- **TypeScript Compilation** - Resolved all compilation errors from method signature changes
- **Parameter Validation** - Maintained robust Zod schema validation while improving tool registration
- **Error Handling** - Preserved comprehensive error handling patterns with enhanced context
- **Backward Compatibility** - All existing functionality preserved while improving AI integration

### Documentation
- **Updated README.md** - Refreshed all tool documentation with new titles and comprehensive descriptions
- **Enhanced Tool Reference** - Complete tool catalog with detailed explanations of functionality and use cases
- **Improved Usage Examples** - Better context for when and how to use each tool effectively

## [0.2.4]

### Added
- **Comprehensive Testing Initiative** - Complete validation of all MCP Dataverse functionality
  - **22-Phase Testing Plan** - Systematic testing covering all tools and operations with pet store schema example
  - **100% Tool Coverage** - All 40+ MCP tools tested and verified for production readiness
  - **Complete Column Type Validation** - All 11 supported column types (String, Integer, Decimal, Money, Boolean, DateTime, Picklist, Lookup, Memo, Double, BigInt) fully tested
  - **Relationship Testing** - Both One-to-Many and Many-to-Many relationships tested with various cascade configurations
  - **Advanced Feature Testing** - Schema export, Mermaid diagrams, WebAPI generators, PowerPages tools, security roles, teams, and business units
  - **Error Handling Validation** - Edge cases, invalid inputs, and error scenarios comprehensively tested
  - **Pet Store Example Schema** - Complete example implementation demonstrating all functionality with realistic business scenario

### Fixed
- **7 Critical Bugs Identified and Resolved** during comprehensive testing:
  1. **Integer Column Default Value Bug** - Fixed unsupported DefaultValue property for IntegerAttributeMetadata
  2. **Table Update Method Bug** - Fixed to use PUT instead of PATCH for EntityMetadata updates with full entity retrieval and merge pattern
  3. **Column Update Method Bug** - Fixed to use PUT instead of PATCH for AttributeMetadata updates with MSCRM.MergeLabels header support
  4. **PublishXml Action Prefix Bug** - Fixed global action calling without Microsoft.Dynamics.CRM prefix by adding global actions list
  5. **Option Set Update Method Bug** - Fixed to use MetadataId instead of Name for PUT operations in option set updates
  6. **UpdateOptionValue Missing Parameter Bug** - Added required MergeLabels parameter to UpdateOptionValue action calls
  7. **Option Set Action Prefix Bug** - Fixed option set actions to not include incorrect Microsoft.Dynamics.CRM prefix

### Enhanced
- **Production Readiness Validation** - Confirmed server is production-ready with:
  - ✅ Robust error handling for all scenarios
  - ✅ Microsoft Dataverse API compliance verified
  - ✅ Proper dependency management and constraint handling
  - ✅ Complete security role and permission management
  - ✅ Performance validation with large schemas and bulk operations

### Changed
- **Documentation Organization** - Moved comprehensive testing artifacts to dedicated examples directory
  - Created `examples/petstore/` directory containing complete testing documentation and schema artifacts
  - Moved `COMPREHENSIVE_TEST_PLAN.md` and `COMPREHENSIVE_TEST_REPORT.md` to examples directory
  - Organized pet store schema exports and Mermaid diagrams in examples directory
  - Updated main README.md references to point to new organized structure
  - Added comprehensive README in examples directory explaining the testing initiative

### Documentation
- **Comprehensive Test Documentation** - Complete testing methodology and results documentation
  - **[examples/petstore/COMPREHENSIVE_TEST_PLAN.md](examples/petstore/COMPREHENSIVE_TEST_PLAN.md)** - 284-line systematic test plan covering all functionality
  - **[examples/petstore/COMPREHENSIVE_TEST_REPORT.md](examples/petstore/COMPREHENSIVE_TEST_REPORT.md)** - Detailed test results with bug fixes and production readiness confirmation
  - **[examples/petstore/README.md](examples/petstore/README.md)** - Complete overview of testing initiative with schema structure and key metrics
- **Updated README.md** - Enhanced with production readiness indicators, testing status, and comprehensive functionality documentation
- **Pet Store Schema Artifacts** - Complete example schema with exports and visual diagrams demonstrating all capabilities

### Technical Improvements
- **Microsoft Dataverse API Compliance** - All operations now fully compliant with official API standards
- **Enhanced Error Handling** - Comprehensive error handling patterns validated across all scenarios
- **Metadata Operation Fixes** - Proper PUT vs PATCH usage for metadata updates with correct header handling
- **Action Calling Improvements** - Fixed global action calling patterns with proper prefix handling
- **Option Set Management** - Improved option set update operations with correct parameter usage

## [0.2.3]

### Added
- **Schema Export Relationships** - Added comprehensive relationship export functionality to `export_solution_schema` tool
  - Exports both OneToMany and ManyToMany relationships with complete metadata
  - Includes cascade configurations, entity references, and relationship properties
  - Uses improved filtering logic from relationship tools to avoid URI length limitations
  - Hybrid approach: basic server-side filtering with efficient client-side filtering using Set-based lookups
  - Properly filters relationships to only include those involving exported tables

### Enhanced
- **Mermaid Diagram Generation** - Enhanced `generate_mermaid_diagram` tool with major improvements
  - **Parameter Replacement**: Replaced `maxTablesPerDiagram` with flexible `tableNameFilter` array parameter
  - **Table Filtering**: Implemented case-insensitive table name matching with detailed logging
  - **Comprehensive Headers**: Added extensive header comments to generated Mermaid files including:
    - Tool parameters used for generation
    - Schema information (total tables, filtered tables, generation timestamp)
    - Usage instructions for various Mermaid-compatible tools
    - Complete regeneration command with exact parameters for AI context understanding
  - **Relationship Source Priority**: Updated Mermaid diagram tool to use only exported relationships from schema instead of inferring from lookup columns
  - **Eliminated Redundancy**: Removed lookup column relationship extraction logic that was creating duplicate or inferred relationships
  - **Improved Accuracy**: Now relies solely on actual Dataverse relationship metadata with proper cascade configurations
  - **Better Performance**: Removed complex lookup column analysis logic for more efficient diagram generation
  - **Enhanced Debugging**: Cleaner debug output showing only schema-based relationship processing
  - **Better Documentation**: Generated files now serve as self-documenting artifacts

### Technical Improvements
- **URI Length Handling**: Resolved 414 "URI Too Long" errors in relationship export by avoiding large filter queries
- **Performance Optimization**: Efficient Set-based client-side filtering for relationship matching
- **Enhanced Logging**: Comprehensive debug output for relationship filtering and diagram generation
- **AI Context**: Mermaid files now include complete context for AI tools to understand and regenerate diagrams

## [0.2.2]

### Fixed
- **Relationship Type Display Bug** - Fixed critical bug where OneToMany relationships were incorrectly displayed as ManyToMany
  - **Root Cause Analysis**: Identified two primary issues in the relationship filtering logic:
    1. **Incorrect Entity Filtering Logic**: Ternary operator incorrectly applied OneToMany filtering to all relationships when `relationshipType` was "All"
    2. **Unreliable Relationship Type Detection**: Using `RelationshipType` enum values instead of property-based detection
  - **Technical Implementation**:
    - Implemented proper Dataverse WebAPI cast syntax using `Microsoft.Dynamics.CRM.OneToManyRelationshipMetadata` and `Microsoft.Dynamics.CRM.ManyToManyRelationshipMetadata`
    - Fixed entity filtering logic to properly handle "All" relationship types with separate API calls for each relationship type
    - Improved relationship type detection based on property presence (`'ReferencedEntity' in relationship`) rather than unreliable enum values
    - Enhanced entity filtering to work correctly with both OneToMany (`ReferencedEntity`/`ReferencingEntity`) and ManyToMany (`Entity1LogicalName`/`Entity2LogicalName`) properties
  - **API Improvements**: Used proper cast syntax with separate endpoints for different relationship types instead of relying on filtering
  - **Testing**: Comprehensive testing confirmed OneToMany relationships now correctly display as "OneToMany" instead of "ManyToMany"

- **Metadata API Parameter Support** - Removed unsupported `top` parameter from all metadata list operations
  - **Issue**: Dataverse metadata endpoints do not support the `top` parameter, causing API errors
  - **Resolution**: Removed `top` parameter from `list_dataverse_relationships`, `list_dataverse_tables`, and `list_dataverse_columns` tool schemas
  - **Impact**: All metadata operations now return complete result sets without artificial limits or API errors
  - **Files Modified**: Updated schemas in `relationship-tools.ts`, `table-tools.ts`, and `column-tools.ts`

### Technical Details
- **Enhanced Relationship Filtering**: Implemented separate API calls for OneToMany and ManyToMany relationships using proper Dataverse WebAPI cast syntax
- **Improved Type Detection**: Replaced unreliable enum-based detection with property-based relationship type identification
- **API Compliance**: Ensured all metadata operations use only supported query parameters
- **Comprehensive Testing**: Created test suite (`test/test-relationship-filtering-fix.cjs`) to verify the fix works correctly

## [0.2.1]

### Added
- **Mermaid Diagram Generation** - Professional Entity Relationship Diagram generation from exported schemas
  - `generate_mermaid_diagram` - Convert exported JSON schemas into visual Mermaid ERD diagrams
  - Complete relationship visualization with automatic detection from lookup column targets
  - Enhanced column markers with Primary Key (PK), Foreign Key (FK), Primary Name (PN), and NOT NULL indicators
  - Support for unlimited tables per diagram with optional splitting for large schemas
  - Professional diagram formatting with table names, column types, and relationship lines
  - Lookup column target display showing referenced tables (e.g., "Lookup (contact, account)")
  - Automatic relationship detection from both explicit schema relationships and lookup column targets
  - Mermaid-compatible syntax for use with Mermaid Live Editor, VS Code extensions, and documentation tools

- **Enhanced Schema Export** - Significant improvements to schema export functionality
  - **Multiple Customization Prefixes** - Support for exporting multiple publisher prefixes simultaneously
  - **Column Prefix Exclusion** - Filter out unwanted columns by prefix (default excludes: adx_, msa_, msdyn_, mspp_)
  - **Primary Key Column Inclusion** - Fixed critical bug ensuring all Primary Key columns are included in exports
  - **Improved System Table Filtering** - Better control over which system tables to include (contact, account by default)
  - **Enhanced Relationship Detection** - Improved lookup column target capture for accurate relationship mapping
  - **Parameter Rename** - Changed `includeSystemTables` to `includeAllSystemTables` for clarity

### Changed
- **Schema Export Tool Enhancements**
  - Renamed parameter from `includeSystemTables` to `includeAllSystemTables` with updated logic
  - Added `customizationPrefixes` array parameter to replace single prefix filtering
  - Added `excludeColumnPrefixes` parameter with sensible defaults for cleaner exports
  - Fixed column filtering logic to always include Primary Key columns regardless of system column settings
  - Improved debugging output for better troubleshooting of export issues

- **Mermaid Diagram Features**
  - Enhanced column markers with separate PK/FK indicators and descriptive attributes
  - Lookup columns now display target table names for better relationship understanding
  - Improved relationship detection algorithm with fallback mechanisms
  - Professional diagram formatting following Mermaid ERD best practices

### Fixed
- **Primary Key Column Export Bug** - Critical fix ensuring Primary Key columns are never excluded from schema exports
- **Column Prefix Filtering** - Fixed logic to prevent Primary Key columns from being filtered out by prefix exclusion rules
- **Relationship Detection** - Improved lookup column target detection for accurate relationship visualization
- **Mermaid Syntax Compliance** - Enhanced column marker formatting for better Mermaid diagram rendering

### Documentation
- **Windows MCP Configuration** - Added dedicated Windows setup section with cmd-based configuration examples
- **Mermaid Diagram Usage** - Comprehensive documentation for diagram generation with usage examples
- **Enhanced Schema Export Examples** - Updated examples showing new filtering and customization options

## [0.2.0]

### Added
- **Resource-Based Code Generation** - Major architectural improvement implementing MCP best practices
  - **WebAPI Resources** - Convert code generation tools to semantic resources for better LLM integration
    - `webapi://{operation}/{entitySetName?}/{entityId?}` - Generate Dataverse WebAPI calls with URI templates
    - `webapi-examples://{operation}/{entitySetName?}` - Common WebAPI patterns with best practices and comprehensive examples
    - Support for all operations: retrieve, retrieveMultiple, create, update, delete, associate, disassociate, callAction, callFunction
    - Dynamic parameter completion for operations and entity names
    - Multiple output formats: HTTP requests, cURL commands, and JavaScript fetch examples
  
  - **PowerPages Resources** - PowerPages-specific code generation as resources
    - `powerpages://{operation}/{entityName?}/{entityId?}` - Generate PowerPages API calls with proper `/_api/` endpoints
    - `powerpages-examples://{operation}/{entityName?}` - PowerPages patterns with React components and authentication
    - `powerpages-auth://patterns` - Comprehensive authentication and user context patterns for PowerPages
    - Request verification token handling and PowerPages-specific security patterns
    - React component examples with hooks, state management, and error handling

- **Resource Architecture Benefits**
  - **Semantic Clarity** - Code generation is now data access (resources) vs operations (tools)
  - **Better LLM Integration** - Resources can be loaded into context for code generation tasks
  - **URI-Based Access** - Intuitive patterns like `webapi://retrieve/accounts/123e4567-e89b-12d3-a456-426614174000`
  - **Template Support** - Dynamic URI templates with parameter completion and validation
  - **Backward Compatibility** - All existing tools continue to work alongside new resources

### Changed
- **MCP SDK Upgrade** - Updated `@modelcontextprotocol/sdk` from `^1.0.0` to `^1.17.0`
  - Access to latest MCP features including enhanced resource support
  - Improved ResourceTemplate functionality with completion support
  - Better parameter handling and URI template processing

- **Code Generation Architecture** - Transitioned from tool-based to resource-based approach
  - Tools now reserved for operations with side effects (CRUD, file operations)
  - Resources provide data and code examples without side effects
  - Maintains full backward compatibility with existing tool-based workflows

### Technical Details
- **Resource Implementation** - New resource files in `src/resources/`
  - `webapi-resources.ts` - Dataverse WebAPI code generation resources
  - `powerpages-resources.ts` - PowerPages-specific code generation resources
  - Comprehensive parameter validation and error handling
  - Support for array parameter conversion and template processing

- **Testing Infrastructure** - Enhanced testing for resource functionality
  - `test/test-resources.cjs` - Comprehensive resource functionality testing
  - `test/test-simple-resource.cjs` - Basic resource access verification
  - Validation of URI template processing and parameter handling

### Documentation
- **Migration Guide** - Added `RESOURCE_MIGRATION.md` with comprehensive migration documentation
  - Detailed explanation of resource vs tool architecture
  - Usage examples for all new resources
  - Migration impact and backward compatibility information
  - Future enhancement roadmap

## [0.1.10]

### Added
- **PowerPages Configuration Management** - Comprehensive tool for managing PowerPages Code Site configurations
  - `manage_powerpages_webapi_config` - Manage table permissions and WebAPI site settings for PowerPages Code Sites
  - Automated YAML file management for `.powerpages-site` directory structure including sitesetting.yml, webrole.yml, and table-permissions/*.yml files
  - Configuration status checking with comprehensive overview of WebAPI enablement, web roles, and table permissions
  - WebAPI configuration management for enabling/disabling table access with field-level control
  - Granular table permission creation with CRUD operations (read, create, write, delete) and scope management (Global, Contact, Account, Self, Parent)
  - Configuration listing with detailed breakdown of site settings, web roles, and table permissions
  - PowerPages Code Site integration with standard directory structure support
  - Complete workflow examples from status checking to WebAPI usage with step-by-step configuration process

- **PowerPages Configuration Features**
  - **YAML Automation**: Automatic creation and updates of PowerPages configuration files
  - **Status Monitoring**: Comprehensive configuration status with visual indicators and detailed summaries
  - **Permission Management**: Fine-grained table permissions with web role integration
  - **WebAPI Enablement**: Table-specific WebAPI configuration with field-level access control
  - **Integration Ready**: Seamless integration with PowerPages WebAPI Generator for end-to-end development workflow
  - **Developer Friendly**: Clear configuration examples and real-world usage scenarios with credit card table demonstrations

### Changed
- Updated README.md with comprehensive PowerPages Configuration Management documentation
- Added PowerPages Configuration Management section to table of contents and features list
- Enhanced API reference to include powerpages-config-tools.ts
- Added detailed configuration examples showing various operation types and workflows
- Updated project structure documentation to include PowerPages configuration management tools

## [0.1.9]

### Added
- **PowerPages WebAPI Generator** - Specialized tool for PowerPages Single Page Applications (SPAs)
  - `generate_powerpages_webapi_call` - Generate PowerPages-specific WebAPI calls using `/_api/[logicalEntityName]` format
  - Support for core operations: retrieve, retrieveMultiple, create, update, delete optimized for PowerPages environments
  - Request verification token handling for secure POST/PATCH/DELETE operations with `__RequestVerificationToken` header
  - PowerPages authentication context integration with user information access patterns
  - React component examples with hooks, state management, and error handling for modern SPA development
  - JavaScript fetch examples optimized for browser-based PowerPages applications
  - Custom header support for advanced PowerPages scenarios and API versioning
  - OData query support with proper URL encoding for PowerPages WebAPI endpoints
  - Authentication token management with PowerPages-specific token retrieval patterns

- **PowerPages Generator Features**
  - **PowerPages URL Format**: Correct `/_api/[logicalEntityName]` endpoint construction for PowerPages SPAs
  - **Security Integration**: Request verification token and PowerPages authentication context handling
  - **React-Ready Examples**: Complete React component examples with modern hooks and patterns
  - **SPA Optimization**: Designed specifically for single-page application development in PowerPages
  - **Error Handling**: Comprehensive error handling patterns for PowerPages browser environments
  - **Authentication Helpers**: PowerPages user context access and token management utilities

## [0.1.8]

### Added
- **WebAPI Call Generator** - Comprehensive tool for generating Dataverse WebAPI calls
  - `generate_webapi_call` - Generate complete HTTP requests with URLs, headers, and request bodies
  - Support for all major operations: retrieve, retrieveMultiple, create, update, delete, associate, disassociate, callAction, callFunction
  - Advanced OData query support: $select, $filter, $orderby, $top, $skip, $expand, $count with proper URL encoding
  - Professional header management including Content-Type, Accept, OData headers, solution context, and authentication placeholders
  - Multiple output formats: HTTP request format, cURL commands, and JavaScript fetch examples
  - Solution context integration with automatic MSCRM.SolutionUniqueName header inclusion
  - Support for complex filtering expressions with proper encoding (e.g., contains, startswith, and logical operators)
  - Conditional update headers (If-Match, If-None-Match) and prefer headers for enhanced API control
  - Impersonation support via MSCRMCallerID header
  - Comprehensive parameter validation and error handling

- **WebAPI Generator Features**
  - **Complete Request Generation**: Produces ready-to-use HTTP requests with method, URL, headers, and body
  - **Multi-Format Output**: Provides HTTP format, cURL commands, and JavaScript fetch examples for different use cases
  - **OData Query Building**: Handles complex query construction with proper URL encoding and parameter validation
  - **Solution Awareness**: Automatically includes current solution context headers for proper customization tracking
  - **Developer Friendly**: Includes detailed operation information and usage examples for learning and debugging
  - **Enterprise Ready**: Supports all Dataverse operations including bound/unbound actions and functions

### Changed
- Updated README.md with comprehensive WebAPI call generator documentation and usage examples
- Added WebAPI Call Generator section to table of contents and features list
- Enhanced API reference to include webapi-tools.ts
- Added detailed examples showing various query patterns for contacts and other entities
- Updated project structure documentation to include new WebAPI tools

## [0.1.7]

### Added
- **Schema Export Operations** - Complete solution schema export functionality
  - `export_solution_schema` - Export complete solution schema to JSON file including tables, columns, global option sets, and relationships
  - Comprehensive schema capture with all entity properties, column types, and relationship configurations
  - Flexible filtering options to include or exclude system entities, columns, and option sets
  - Solution context awareness - automatically includes solution metadata when context is set
  - JSON output options: human-readable (pretty-printed) or minified format
  - Automatic directory creation for output paths
  - Detailed export statistics and metadata including export timestamp and solution information

- **Schema Export Features**
  - **Complete Metadata Capture**: Exports all table definitions, column configurations, global option sets, and relationship metadata
  - **System Entity Support**: Optional inclusion of system tables, columns, and option sets for comprehensive documentation
  - **Solution Integration**: Automatically captures solution context including publisher prefix and solution details
  - **Flexible Output**: Configurable JSON formatting (pretty-printed or minified) and custom output paths
  - **Export Statistics**: Detailed summary of exported entities with file size and export metadata
  - **Enterprise Ready**: Supports large schema exports with efficient metadata retrieval

### Changed
- Updated README.md with comprehensive schema export documentation and usage examples
- Added schema export operations to table of contents and features section
- Enhanced API reference to include schema-tools.ts
- Added detailed schema export examples showing various configuration options
- Updated project structure documentation to include test folder organization

## [0.1.6]

### Changed
- **Improved Table Creation** - Enhanced `create_dataverse_table` tool with automatic naming conventions
  - Removed manual `logicalName` and `displayCollectionName` parameters
  - Automatic logical name generation using customization prefix from solution context (e.g., "Test Table" → "xyz_testtable")
  - Automatic schema name generation preserving original case (e.g., "Test Table" → "xyz_TestTable", prefix lowercase, spaces removed)
  - Automatic display collection name generation with smart pluralization (e.g., "Test Table" → "Test Tables")
  - Automatic primary name attribute generation (e.g., "xyz_testtable_name")
  - Requires active solution context to provide customization prefix

- **Improved Column Creation** - Enhanced `create_dataverse_column` tool with automatic naming conventions
  - Removed manual `logicalName` parameter from column creation
  - Automatic logical name generation using customization prefix from solution context (e.g., "Customer Email" → "xyz_customeremail")
  - Automatic schema name generation preserving original case (e.g., "Customer Email" → "xyz_CustomerEmail", prefix lowercase, spaces removed)
  - Consistent naming conventions with table creation for unified developer experience
  - Requires active solution context to provide customization prefix

## [0.1.5]

### Added
- **Business Unit Management System** - Complete business unit operations with 9 comprehensive tools
  - `create_dataverse_businessunit` - Create business units with comprehensive address and contact information
  - `get_dataverse_businessunit` - Retrieve detailed business unit metadata and configuration
  - `update_dataverse_businessunit` - Update business unit properties, addresses, and organizational settings
  - `delete_dataverse_businessunit` - Delete business units with proper dependency handling
  - `list_dataverse_businessunits` - List business units with advanced filtering and sorting options
  - `get_businessunit_hierarchy` - Retrieve hierarchical structure and relationships between business units
  - `set_businessunit_parent` - Change parent business unit for organizational restructuring
  - `get_businessunit_users` - Get users associated with business units (with subsidiary inclusion option)
  - `get_businessunit_teams` - Get teams associated with business units (with subsidiary inclusion option)

- **Comprehensive Business Unit Features**
  - Full address management (Address 1 and Address 2) with geographic coordinates
  - Contact information including phone, fax, email, and website details
  - Financial information with cost center and credit limit tracking
  - Organizational details including division name and stock exchange information
  - Hierarchical business unit structure with parent-child relationships
  - Integration with user and team management systems
  - Support for Microsoft Dataverse business unit hierarchy functions

### Changed
- Updated README.md with comprehensive business unit operations documentation
- Added business unit management examples and usage patterns
- Enhanced API reference to include businessunit-tools.ts
- Updated table of contents to include Business Unit Operations section
- Updated table creation documentation to reflect new automatic naming conventions

## [0.1.4]

### Added
- **Team Management System** - Complete team operations with 9 comprehensive tools
  - `create_dataverse_team` - Create teams with various types and configurations
  - `get_dataverse_team` - Retrieve detailed team information
  - `update_dataverse_team` - Update team properties and settings
  - `delete_dataverse_team` - Delete teams
  - `list_dataverse_teams` - List teams with advanced filtering
  - `add_members_to_team` - Add users as team members
  - `remove_members_from_team` - Remove users from teams
  - `get_team_members` - Retrieve all members of a team
  - `convert_owner_team_to_access_team` - Convert owner teams to access teams

## [0.1.3]

### Added
- **Security Role Operations** - Complete security role management system
  - `create_dataverse_role` - Create new security roles with full configuration
  - `get_dataverse_role` - Retrieve detailed security role information
  - `update_dataverse_role` - Update security role properties
  - `delete_dataverse_role` - Delete custom security roles
  - `list_dataverse_roles` - List security roles with advanced filtering
  - `add_privileges_to_role` - Add privileges to roles with access levels
  - `remove_privilege_from_role` - Remove specific privileges from roles
  - `replace_role_privileges` - Replace all privileges for a role
  - `get_role_privileges` - Retrieve all privileges assigned to a role
  - `assign_role_to_user` - Assign security roles to users
  - `remove_role_from_user` - Remove security roles from users
  - `assign_role_to_team` - Assign security roles to teams
  - `remove_role_from_team` - Remove security roles from teams
- Comprehensive testing suite for role operations
- Project changelog following Keep a Changelog format

### Changed
- Updated documentation with team and security role operations
- Enhanced installation instructions for better clarity
- Added comprehensive usage examples for team management
- Updated API reference to include team-tools.ts

## [0.1.2]

- **Release Automation**
  - NPM release scripts for patch, minor, and major versions
  - GitHub Actions workflow for automated releases
  - Automatic archive creation (.tar.gz and .zip)
  - Release notes generation with installation instructions

- **Documentation Enhancements**
  - Added Security Role Operations section to README
  - Updated table of contents with new sections
  - Added comprehensive usage examples for role management
  - Updated API reference to include role-tools.ts
  - Added release documentation with usage instructions

- **Testing Infrastructure**
  - Comprehensive test suite for role operations
  - Multiple test scripts for different scenarios
  - Automated testing of role creation, listing, and filtering
  - Integration testing with solution context

### Changed
- **Installation Process**
  - Removed .env file creation from installation steps
  - Updated instructions to copy full path of built index.js
  - Clarified configuration options for development vs production use
  - Enhanced MCP configuration examples

- **Configuration Documentation**
  - Clarified "Development" vs "Production" terminology
  - "Development" now refers to contributing to the MCP server itself
  - "Production" now refers to normal usage of the MCP Dataverse tool
  - Updated configuration examples with better explanations

### Fixed
- GitHub Actions workflow permissions for release creation
- Updated to modern GitHub CLI approach for releases
- Improved error handling in role creation operations

## [0.1.1]

### Added
- **Solution-Based Architecture** - Enterprise-grade solution management
  - Persistent solution context via `.dataverse-mcp` file
  - Automatic customization prefix handling
  - Solution context survives server restarts
  - Publisher-based schema naming conventions

- **Solution & Publisher Operations**
  - `create_dataverse_publisher` - Create custom publishers with prefixes
  - `get_dataverse_publisher` - Retrieve publisher metadata
  - `list_dataverse_publishers` - List publishers with filtering
  - `create_dataverse_solution` - Create solutions linked to publishers
  - `get_dataverse_solution` - Retrieve solution metadata
  - `list_dataverse_solutions` - List solutions with publisher details
  - `set_solution_context` - Set active solution for schema operations
  - `get_solution_context` - View current solution context
  - `clear_solution_context` - Remove solution context

- **Enhanced Column Support**
  - Comprehensive testing of all column types
  - Support for String, Integer, Boolean, DateTime, Picklist, and Lookup columns
  - Local and global option set support for Picklist columns
  - Advanced column configuration options

### Changed
- All schema operations now automatically use solution context
- Schema objects automatically receive publisher customization prefixes
- Enhanced error messages with better context

### Fixed
- Column creation with proper type-specific parameters
- Relationship creation with correct cascade behaviors
- Option set creation with color support

## [0.1.0]

### Added
- **Initial Release** - Core Dataverse MCP Server functionality
- **Table Operations**
  - `create_dataverse_table` - Create new custom tables
  - `get_dataverse_table` - Retrieve table metadata
  - `update_dataverse_table` - Update table properties
  - `delete_dataverse_table` - Delete custom tables
  - `list_dataverse_tables` - List tables with filtering options

- **Column Operations**
  - `create_dataverse_column` - Create columns of various types
  - `get_dataverse_column` - Retrieve column metadata
  - `update_dataverse_column` - Update column properties
  - `delete_dataverse_column` - Delete custom columns
  - `list_dataverse_columns` - List columns for a table

- **Relationship Operations**
  - `create_dataverse_relationship` - Create One-to-Many or Many-to-Many relationships
  - `get_dataverse_relationship` - Retrieve relationship metadata
  - `delete_dataverse_relationship` - Delete custom relationships
  - `list_dataverse_relationships` - List relationships with filtering

- **Option Set Operations**
  - `create_dataverse_optionset` - Create global option sets
  - `get_dataverse_optionset` - Retrieve option set metadata
  - `update_dataverse_optionset` - Update option sets (add/update/remove options)
  - `delete_dataverse_optionset` - Delete custom option sets
  - `list_dataverse_optionsets` - List option sets
  - `get_dataverse_optionset_options` - Get options for a specific option set

- **Core Infrastructure**
  - DataverseClient with OAuth2 authentication
  - Comprehensive error handling and logging
  - TypeScript implementation with Zod validation
  - MCP SDK integration
  - Environment variable configuration
  - Flexible authentication options (.env file or MCP environment variables)

- **Documentation**
  - Comprehensive README with setup instructions
  - Azure App Registration guide
  - Application User creation instructions
  - Usage examples for all operations
  - Troubleshooting guide
  - API reference documentation

### Technical Details
- Built with TypeScript and MCP SDK
- Uses Dataverse Web API v9.2
- OAuth2 Client Credentials flow authentication
- Automatic token refresh handling
- Support for both managed and unmanaged customizations
- OData query support for filtering and pagination

---

## Release Notes Format

Each release includes:
- **Added**: New features and capabilities
- **Changed**: Changes to existing functionality
- **Fixed**: Bug fixes and corrections
- **Removed**: Deprecated or removed features
- **Security**: Security-related changes

## Version Numbering

This project follows [Semantic Versioning](https://semver.org/):
- **MAJOR** version for incompatible API changes
- **MINOR** version for backwards-compatible functionality additions
- **PATCH** version for backwards-compatible bug fixes

## Contributing

When contributing to this project, please:
1. Update the [Unreleased] section with your changes
2. Follow the established format for changelog entries
3. Include relevant details about new features or breaking changes
4. Update version numbers according to semantic versioning principles