# Dataverse MCP Server

A Model Context Protocol (MCP) server for Microsoft Dataverse that enables schema operations including creating and updating tables, columns, relationships, and option sets using the Dataverse Web API.

## 🚀 Key Features

✅ **Manage Tables & Columns** - Create, update, delete, and list custom tables with all column types (String, Integer, Boolean, DateTime, Picklist, Lookup, AutoNumber, etc.)

✅ **Manage Relationships** - Create One-to-Many and Many-to-Many relationships between entities with proper cascade behaviors

✅ **Manage Option Sets** - Create and manage global option sets with custom options, colors, and values

✅ **Solution-Based Architecture** - Enterprise-grade solution management with persistent context and automatic customization prefixes

✅ **Security & Access Control** - Complete security role management, team operations, and business unit hierarchy management

✅ **WebAPI Call Generator** - Generate ready-to-use HTTP requests, cURL commands, and JavaScript code for any Dataverse operation

✅ **PowerPages WebAPI Generator** - Generate PowerPages-specific WebAPI calls using the `/_api/[logicalEntityName]` format with React examples

✅ **PowerPages Configuration Management** - Manage table permissions and WebAPI site settings for PowerPages Code Sites with YAML file automation

✅ **Schema Export & Visualization** - Export complete solution schemas to JSON with advanced filtering, then generate professional Mermaid ERD diagrams with relationship visualization

✅ **Mermaid Diagram Generation** - Convert exported schemas into professional Entity Relationship Diagrams with enhanced column markers, lookup target display, and unlimited table support

✅ **AutoNumber Column Management** - Create and manage AutoNumber columns with customizable format patterns for automatic serial numbers, reference codes, and unique identifiers

✅ **Business Record Creation** - Create individual Dataverse business records with structured payloads and lookup bindings

✅ **Model-Driven App Components** - List, add and remove the tables, forms, views, charts, site map and business process flows of a model-driven app, validate it and publish it

✅ **Solution Sync with pac** - Clone or sync a Dataverse solution into the working folder with the Power Platform CLI (`sync_solution`)
✅ **Plug-in and Custom API Deployment** - Register a plug-in assembly, its types, steps, images, webhook steps and Custom APIs in a development environment from a manifest, and export that manifest from what is registered (`deploy_plugins`, `export_plugin_manifest`, `invoke_custom_api`)
✅ **PCF and Web Resource Deployment** - Push a PCF control into its solution with pac, and upload and publish web resources (`push_pcf`, `deploy_web_resources`)

✅ **Stdio or Streamable HTTP** - Runs over stdio by default, or as a Streamable HTTP server with parallel sessions and an optional bearer token (`MCP_HTTP_PORT`)

✅ **Professional Integration** - OAuth2 authentication, comprehensive error handling, and enterprise-ready deployment

✅ **Production Ready** - Comprehensive testing completed with 7 critical bugs found and fixed, 100% tool coverage achieved

## Table of Contents

- [Features](#features)
  - [Table Operations](#table-operations)
  - [Column Operations](#column-operations)
  - [AutoNumber Column Operations](#autonumber-column-operations)
  - [Relationship Operations](#relationship-operations)
  - [Option Set Operations](#option-set-operations)
  - [Solution & Publisher Operations](#solution--publisher-operations)
  - [Security Role Operations](#security-role-operations)
  - [Team Operations](#team-operations)
  - [Business Unit Operations](#business-unit-operations)
  - [Schema Export Operations](#schema-export-operations)
  - [Business Process Flow Operations](#business-process-flow-operations)
  - [View Grid Control Operations](#view-grid-control-operations)
  - [Model-Driven App Component Operations](#model-driven-app-component-operations)
  - [WebAPI Call Generator](#webapi-call-generator)
  - [PowerPages WebAPI Generator](#powerpages-webapi-generator)
  - [PowerPages Configuration Management](#powerpages-configuration-management)
- [Solution-Based Architecture](#solution-based-architecture)
  - [Key Benefits](#key-benefits)
  - [Solution Workflow](#solution-workflow)
  - [Example: XYZ Organization Setup](#example-xyz-organization-setup)
  - [Project Solution Context (`.dataverse-mcp`)](#project-solution-context-dataverse-mcp)
  - [Solution Sync with pac (`sync_solution`)](#solution-sync-with-pac-sync_solution)
  - [Plug-in and Custom API Deployment (`deploy_plugins`)](#plug-in-and-custom-api-deployment-deploy_plugins)
- [Supported Column Types](#supported-column-types)
  - [Column Type Details](#column-type-details)
  - [Tested Column Scenarios](#tested-column-scenarios)
  - [Column Operations Status](#column-operations-status)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
  - [1. Azure App Registration](#1-azure-app-registration)
  - [2. Create Client Secret](#2-create-client-secret)
  - [3. Create Application User in Dataverse](#3-create-application-user-in-dataverse)
  - [4. Get Required Information](#4-get-required-information)
- [Installation](#installation)
- [Configuration](#configuration)
  - [Windows MCP Configuration](#windows-mcp-configuration)
  - [Option 1: Using .env file (Recommended for MCP Server Development)](#option-1-using-env-file-recommended-for-mcp-server-development)
  - [Option 2: Using MCP environment variables (Recommended for Normal Usage)](#option-2-using-mcp-environment-variables-recommended-for-normal-usage)
  - [Option 3: Hybrid Configuration](#option-3-hybrid-configuration)
  - [Streamable HTTP mode](#streamable-http-mode)
- [Usage Examples](#usage-examples)
  - [Creating a Custom Table](#creating-a-custom-table)
  - [Adding Columns to a Table](#adding-columns-to-a-table)
  - [Creating AutoNumber Columns](#creating-autonumber-columns)
  - [Creating Relationships](#creating-relationships)
  - [Managing Option Sets](#managing-option-sets)
  - [Managing Security Roles](#managing-security-roles)
  - [Managing Teams](#managing-teams)
  - [Managing Business Units](#managing-business-units)
  - [Creating a Business Process Flow](#creating-a-business-process-flow)
  - [Adding a Table to a Model-Driven App](#adding-a-table-to-a-model-driven-app)
  - [Exporting Solution Schema](#exporting-solution-schema)
  - [Mermaid Diagram Generation](#mermaid-diagram-generation)
  - [WebAPI Call Generator](#webapi-call-generator)
  - [PowerPages WebAPI Generator](#powerpages-webapi-generator)
  - [PowerPages Configuration Management](#powerpages-configuration-management)
- [Authentication](#authentication)
  - [Device-code sign-in (`device`)](#device-code-sign-in-device)
  - [Client credentials (`client_secret`)](#client-credentials-client_secret)
  - [Environments and sessions](#environments-and-sessions)
  - [State directory](#state-directory)
- [Error Handling](#error-handling)
- [Security Considerations](#security-considerations)
- [Troubleshooting](#troubleshooting)
  - [Common Issues](#common-issues)
  - [Debug Mode](#debug-mode)
- [API Reference](#api-reference)
- [Solution Management Best Practices](#solution-management-best-practices)
  - [Publisher Configuration](#publisher-configuration)
  - [Solution Context Management](#solution-context-management)
  - [Environment Promotion](#environment-promotion)
  - [Git Integration](#git-integration)
- [Developer Notebook](#developer-notebook)
  - [MCP Configuration Recommendations](#mcp-configuration-recommendations)
  - [Read-Only Tools for alwaysAllow Configuration](#read-only-tools-for-alwaysallow-configuration)
  - [Benefits of This Configuration](#benefits-of-this-configuration)
  - [Common Development Workflows](#common-development-workflows)
  - [Developer Security Considerations](#developer-security-considerations)
  - [Advanced Configuration Tips](#advanced-configuration-tips)
- [Contributing](#contributing)
- [Releasing](#releasing)
  - [Creating a Release](#creating-a-release)
  - [Automated GitHub Releases](#automated-github-releases)
  - [Manual Release Process](#manual-release-process)
- [Changelog](#changelog)
- [License](#license)
- [Support](#support)

## Features

This MCP server provides comprehensive tools for Dataverse schema management:

### Table Operations
- **create_dataverse_table** ✅ **Fully Tested** - **Create Dataverse Table**: Creates a new custom table in Dataverse with the specified configuration. The caller must provide complete table and primary-name identifiers plus the plural display name. `isBusinessProcessEnabled` enables the table for business process flows (one-way). Requires a solution context to be set first.
- **get_dataverse_table** ✅ **Fully Tested** - **Get Dataverse Table**: Retrieves detailed information about a specific Dataverse table including its metadata, properties, and configuration. Use this to inspect table definitions and understand table structure.
- **update_dataverse_table** ✅ **Fully Tested** - **Update Dataverse Table**: Updates the properties and configuration of an existing Dataverse table. Use this to modify table settings like display names, descriptions, or feature enablement (activities, notes, auditing, business process flows via the one-way `isBusinessProcessEnabled`, etc.). Changes are published automatically.
- **delete_dataverse_table** ✅ **Fully Tested** - **Delete Dataverse Table**: Permanently deletes a custom table from Dataverse. WARNING: This action cannot be undone and will remove all data in the table. Use with extreme caution and only for tables that are no longer needed.
- **list_dataverse_tables** ✅ **Fully Tested** - **List Dataverse Tables**: Retrieves a list of tables in the Dataverse environment with filtering options. Use this to discover available tables, find custom tables, or get an overview of the data model. Supports filtering by custom/system tables and managed/unmanaged status.

### Column Operations
- **create_dataverse_column** ✅ **Fully Tested** - **Create Dataverse Column**: Creates a new column (field) in a Dataverse table with the specified data type and configuration. The caller must provide matching, complete `schemaName` and `logicalName` values, including the publisher prefix. Requires a solution context to be set first.
- **get_dataverse_column** ✅ **Fully Tested** - **Get Dataverse Column**: Retrieves detailed information about a specific column in a Dataverse table, including its data type, properties, and configuration settings. Use this to inspect column definitions and understand field structure.
- **update_dataverse_column** ✅ **Fully Tested** - **Update Dataverse Column**: Updates the properties and configuration of an existing column in a Dataverse table. Use this to modify column settings like display names, descriptions, required levels, or audit settings. Note that data type cannot be changed after creation.
- **delete_dataverse_column** ✅ **Fully Tested** - **Delete Dataverse Column**: Permanently deletes a column from a Dataverse table. WARNING: This action cannot be undone and will remove all data stored in this column. Use with extreme caution and only for columns that are no longer needed.
- **list_dataverse_columns** ✅ **Fully Tested** - **List Dataverse Columns**: Retrieves a list of columns in a specific Dataverse table with filtering options. Use this to discover available fields in a table, find custom columns, or get an overview of the table structure. Supports filtering by custom/system columns and managed/unmanaged status.

### AutoNumber Column Operations
- **create_autonumber_column** ✅ **Fully Tested** - **Create AutoNumber Column**: Creates a new AutoNumber column in a Dataverse table with specified format. The caller must provide matching, complete `schemaName` and `logicalName` values. Requires a solution context to be set first.
- **update_autonumber_format** ✅ **Fully Tested** - **Update AutoNumber Format**: Updates the AutoNumberFormat of an existing AutoNumber column. This changes how future values will be generated but does not affect existing records.
- **set_autonumber_seed** ✅ **Fully Tested** - **Set AutoNumber Seed**: Sets the seed value for an AutoNumber column's sequential segment using the SetAutoNumberSeed action. This controls the starting number for future records. Note: Seed values are environment-specific and not included in solutions.
- **get_autonumber_column** ✅ **Fully Tested** - **Get AutoNumber Column**: Retrieves detailed information about an AutoNumber column including its current format, properties, and configuration.
- **list_autonumber_columns** ✅ **Fully Tested** - **List AutoNumber Columns**: Lists all AutoNumber columns in a specific table or across all tables in the environment. Helps identify existing AutoNumber implementations.
- **convert_to_autonumber** ✅ **Fully Tested** - **Convert to AutoNumber**: Converts an existing text column to an AutoNumber column by adding an AutoNumberFormat. The column must be a String type with Text format and should be empty or contain compatible data.

### Relationship Operations
- **create_dataverse_relationship** ✅ **Fully Tested** - **Create Dataverse Relationship**: Creates a relationship between two Dataverse tables. Supports One-to-Many relationships (parent-child with lookup field) and Many-to-Many relationships (junction table). Configures all cascade behaviors (Assign, Delete, Merge, Reparent, Share, Unshare, RollupView) and associated menu settings, including separate menu configuration per entity for Many-to-Many relationships. Use this to establish data connections between tables, enable navigation, and maintain referential integrity.
- **get_dataverse_relationship** ✅ **Fully Tested** - **Get Dataverse Relationship**: Retrieves detailed information about a specific relationship between Dataverse tables, including its configuration, cascade settings, and menu behavior. Use this to inspect relationship definitions and understand table connections.
- **update_dataverse_relationship** - **Update Dataverse Relationship**: Updates an existing relationship's cascade behaviors, associated menu configuration, and Advanced Find/hierarchical flags. Only supplied fields are changed — every other setting is read from the current relationship and preserved unchanged.
- **delete_dataverse_relationship** ✅ **Fully Tested** - **Delete Dataverse Relationship**: Permanently deletes a relationship between Dataverse tables. WARNING: This action cannot be undone and will remove the connection between tables, including any lookup fields for One-to-Many relationships. Use with extreme caution.
- **list_dataverse_relationships** ✅ **Fully Tested** - **List Dataverse Relationships**: Retrieves a list of relationships in the Dataverse environment with filtering options. Use this to discover table connections, find custom relationships, or get an overview of the data model relationships. Supports filtering by entity, relationship type, and managed/unmanaged status.

### Status Reason Operations
- **get_dataverse_status_reasons** - Lists the system Status Reason options on a table, grouped by Active and Inactive state.
- **add_dataverse_status_reason** - Adds a Status Reason to the Active or Inactive state of a table.
- **update_dataverse_status_reason** - Updates a Status Reason label, description, or color.
- **delete_dataverse_status_reason** - Deletes a custom Status Reason by numeric value.
- **set_dataverse_status_reason_default** - Sets the default Status Reason for the Active or Inactive state.

### Chart Operations
- **create_dataverse_chart** - Creates a system or user chart using explicit data and presentation XML.
- **get_dataverse_chart** - Retrieves a system or user chart by GUID.
- **list_dataverse_charts** - Lists system or user charts, optionally filtered by table.
- **update_dataverse_chart** - Updates chart metadata or XML definitions.
- **delete_dataverse_chart** - Deletes a system or user chart by GUID.

### Alternate Key Operations
- **create_dataverse_alternate_key** - Creates an alternate key from one or more existing table columns. Unique-index creation is asynchronous.
- **get_dataverse_alternate_key** - Retrieves an alternate key by metadata ID or schema name, including its index status.
- **list_dataverse_alternate_keys** - Lists alternate keys for a table, including key attributes and index status.
- **delete_dataverse_alternate_key** - Permanently deletes an alternate key by metadata ID.
- **reactivate_dataverse_alternate_key** - Restarts index creation for a failed alternate key.

### Option Set Operations
- **create_dataverse_optionset** ✅ **Fully Tested** - **Create Dataverse Option Set**: Creates a new global option set (choice list) in Dataverse with predefined options. Use this to create reusable choice lists that can be used across multiple tables and columns. Option sets provide consistent data entry options and improve data quality.
- **get_dataverse_optionset** ✅ **Fully Tested** - **Get Dataverse Option Set**: Retrieves detailed information about a specific option set including its metadata, options, and configuration. Use this to inspect option set definitions and understand available choices.
- **update_dataverse_optionset** ✅ **Fully Tested** - **Update Dataverse Option Set**: Updates an existing option set by modifying its properties and managing its options. Use this to add new choices, update existing ones, remove obsolete options, or change the option set's display name and description. Changes affect all columns using this option set.
- **delete_dataverse_optionset** ✅ **Fully Tested** - **Delete Dataverse Option Set**: Permanently deletes an option set from Dataverse. WARNING: This action cannot be undone and will fail if the option set is being used by any columns. Ensure no columns reference this option set before deletion.
- **list_dataverse_optionsets** ✅ **Fully Tested** - **List Dataverse Option Sets**: Retrieves a list of option sets in the Dataverse environment with filtering options. Use this to discover available choice lists, find custom option sets, or get an overview of reusable options. Supports filtering by custom/system and managed/unmanaged status.
- **get_dataverse_optionset_options** ✅ **Fully Tested** - **Get Dataverse Option Set Options**: Retrieves all options (choices) within a specific option set, including their values, labels, descriptions, and colors. Use this to inspect the available choices in an option set and understand their configuration.

### Solution & Publisher Operations
- **create_dataverse_publisher** ✅ **Fully Tested** - **Create Dataverse Publisher**: Creates a new publisher in Dataverse. Publishers are required for creating solutions and provide customization prefixes for schema names. Use this to establish a publisher identity before creating solutions and custom components.
- **get_dataverse_publisher** ✅ **Fully Tested** - **Get Dataverse Publisher**: Retrieves detailed information about a specific publisher including its customization prefix, option value prefix, and configuration. Use this to inspect publisher properties and understand customization settings.
- **list_dataverse_publishers** ✅ **Fully Tested** - **List Dataverse Publishers**: Retrieves a list of publishers in the Dataverse environment with filtering options. Use this to discover available publishers, find custom publishers for solution creation, or get an overview of publisher configurations including customization prefixes.
- **create_dataverse_solution** ✅ **Fully Tested** - **Create Dataverse Solution**: Creates a new unmanaged solution in Dataverse. Solutions are containers for customizations and allow you to package, deploy, and manage custom components. Use this to create a solution before adding tables, columns, and other customizations.
- **get_dataverse_solution** ✅ **Fully Tested** - **Get Dataverse Solution**: Retrieves detailed information about a specific solution including its metadata, version, publisher details, and configuration. Use this to inspect solution properties and understand solution structure.
- **list_dataverse_solutions** ✅ **Fully Tested** - **List Dataverse Solutions**: Retrieves a list of solutions in the Dataverse environment with filtering options. Use this to discover available solutions, find unmanaged solutions for customization, or get an overview of solution packages. Includes publisher information for each solution.
- **set_solution_context** ✅ **Fully Tested** - **Set Solution Context**: Sets the active solution context for all subsequent metadata operations. When a solution context is set, all created tables, columns, relationships, and other components will be automatically added to this solution. This is required before creating any custom components.
- **get_solution_context** ✅ **Fully Tested** - **Get Solution Context**: Retrieves the currently active solution context information. Use this to check which solution is currently set for metadata operations and to verify the customization prefix being used for new components.
- **clear_solution_context** ✅ **Fully Tested** - **Clear Solution Context**: Clears the currently active solution context. After clearing, metadata operations will not be associated with any specific solution. Use this when you want to work without a solution context or before switching to a different solution.
- **sync_solution** - **Sync Dataverse Solution to the Working Folder**: Brings a solution into the working folder with the Power Platform CLI: `pac solution sync` when the folder already holds a solution project, otherwise `pac solution clone`. The files land in the working folder and are not committed; whoever runs the server commits them. See [Solution Sync with pac](#solution-sync-with-pac-sync_solution).
- **deploy_plugins** - **Deploy Plug-ins and Custom APIs to a Development Environment**: Registers a plug-in assembly from a manifest: content, plug-in types, Custom APIs with parameters and properties, steps and step images. Plans by default; `apply: true` writes and reads back. Development environments only (`DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS`). See [Plug-in and Custom API Deployment](#plug-in-and-custom-api-deployment-deploy_plugins).
- **export_plugin_manifest** - **Export a Plug-in Registration Manifest**: The manifest of an assembly as it is registered, to start one or to compare. Read-only in Dataverse; can write the manifest into the working folder.
- **push_pcf** - **Push a PCF Control to a Development Environment**: `pac pcf push --solution-unique-name <solution> --environment <active environment>` in a PCF project folder of the working folder, with the same pac profile as `sync_solution`. Development environments only.
- **deploy_web_resources** - **Deploy Web Resources to a Development Environment**: Uploads web resource files (updates by name, creates missing ones in the solution), publishes only those, reads back. Plans by default. Development environments only.
- **invoke_custom_api** - **Invoke a Custom API**: Runs a Custom API by unique name and returns its response properties (actions as POST, functions as GET, bound ones through their row or entity set). Its plug-in runs with all its effects.

### Security Role Operations
- **create_dataverse_role** ✅ **Fully Tested** - **Create Dataverse Security Role**: Creates a new security role in Dataverse to define permissions and access levels for users and teams. Security roles control what users can see and do within the system. Use this to establish custom permission sets for different user types or job functions.
- **get_dataverse_role** ✅ **Fully Tested** - **Get Dataverse Security Role**: Retrieves detailed information about a specific security role including its properties, business unit association, and configuration settings. Use this to inspect role definitions and understand permission structures.
- **update_dataverse_role** ✅ **Fully Tested** - **Update Dataverse Security Role**: Updates the properties and configuration of an existing security role. Use this to modify role settings like name, description, auto-assignment behavior, or inheritance settings without changing the actual privileges.
- **delete_dataverse_role** ✅ **Fully Tested** - **Delete Dataverse Security Role**: Permanently deletes a security role from Dataverse. WARNING: This action cannot be undone and will fail if the role is assigned to any users or teams. Ensure the role is not in use before deletion.
- **list_dataverse_roles** ✅ **Fully Tested** - **List Dataverse Security Roles**: Retrieves a list of security roles in the Dataverse environment with filtering options. Use this to discover available roles, find custom roles, or get an overview of permission structures. Supports filtering by business unit, custom/system roles, and managed/unmanaged status.
- **add_privileges_to_role** ✅ **Fully Tested** - **Add Privileges to Security Role**: Adds specific privileges with defined access levels to a security role. Use this to grant permissions for specific operations (create, read, write, delete, etc.) on entities or system functions. Each privilege can have different access levels (Basic, Local, Deep, Global).
- **remove_privilege_from_role** ✅ **Fully Tested** - **Remove Privilege from Security Role**: Removes a specific privilege from a security role, revoking the associated permissions. Use this to restrict access by removing specific operation permissions from a role.
- **replace_role_privileges** ✅ **Fully Tested** - **Replace Security Role Privileges**: Completely replaces all existing privileges in a security role with a new set of privileges. WARNING: This removes all current privileges and replaces them with the specified ones. Use this for comprehensive role permission restructuring.
- **get_role_privileges** ✅ **Fully Tested** - **Get Security Role Privileges**: Retrieves all privileges currently assigned to a security role, showing what permissions the role grants. Use this to audit role permissions and understand what access a role provides to users and teams.
- **assign_role_to_user** ✅ **Fully Tested** - **Assign Security Role to User**: Assigns a security role to a specific user, granting them all the permissions defined in that role. Use this to provide users with the appropriate access levels for their job functions and responsibilities.
- **remove_role_from_user** ✅ **Fully Tested** - **Remove Security Role from User**: Removes a security role assignment from a specific user, revoking the permissions granted by that role. Use this when users change roles or no longer need certain access levels.
- **assign_role_to_team** ✅ **Fully Tested** - **Assign Security Role to Team**: Assigns a security role to a team, granting all team members the permissions defined in that role. Use this to provide consistent access levels to groups of users working together on similar tasks.
- **remove_role_from_team** ✅ **Fully Tested** - **Remove Security Role from Team**: Removes a security role assignment from a team, revoking the permissions granted by that role for all team members. Use this when teams no longer need certain access levels or when restructuring team permissions.

### Team Operations
- **create_dataverse_team** ✅ **Fully Tested** - **Create Dataverse Team**: Creates a new team in Dataverse for organizing users and managing permissions. Teams can be owner teams (for record ownership) or access teams (for sharing records). Use this to establish groups of users who work together and need similar access levels.
- **get_dataverse_team** ✅ **Fully Tested** - **Get Dataverse Team**: Retrieves detailed information about a specific team including its properties, administrator, business unit association, and configuration settings. Use this to inspect team definitions and understand team structure.
- **update_dataverse_team** ✅ **Fully Tested** - **Update Dataverse Team**: Updates the properties and configuration of an existing team. Use this to modify team settings like name, description, administrator, or other team properties without changing team membership.
- **delete_dataverse_team** ✅ **Fully Tested** - **Delete Dataverse Team**: Permanently deletes a team from Dataverse. WARNING: This action cannot be undone and will fail if the team owns records or has assigned security roles. Ensure the team is not in use before deletion.
- **list_dataverse_teams** ✅ **Fully Tested** - **List Dataverse Teams**: Retrieves a list of teams in the Dataverse environment with filtering options. Use this to discover available teams, find teams by business unit or type, or get an overview of team organization. Supports filtering by business unit, team type, and system-managed status.
- **add_members_to_team** ✅ **Fully Tested** - **Add Members to Team**: Adds users as members to a team, granting them access to team-owned records and team-based permissions. Use this to expand team membership and provide users with team-level access to resources.
- **remove_members_from_team** ✅ **Fully Tested** - **Remove Members from Team**: Removes users from team membership, revoking their access to team-owned records and team-based permissions. Use this when users no longer need team access or are changing roles.
- **get_team_members** ✅ **Fully Tested** - **Get Team Members**: Retrieves a list of all users who are members of a specific team, including their basic information and status. Use this to audit team membership and understand who has team-based access.
- **convert_owner_team_to_access_team** ✅ **Fully Tested** - **Convert Owner Team to Access Team**: Converts an owner team to an access team, changing how the team can be used for record ownership and sharing. WARNING: This action cannot be undone and affects how records owned by this team are managed.

### Business Unit Operations
- **create_dataverse_businessunit** ✅ **Fully Tested** - **Create Dataverse Business Unit**: Creates a new business unit in Dataverse with comprehensive configuration options including contact information, addresses, and organizational hierarchy. Business units are used to organize users and control data access in Dataverse.
- **get_dataverse_businessunit** ✅ **Fully Tested** - **Get Dataverse Business Unit**: Retrieves detailed information about a specific business unit including all properties, addresses, and related information. Use this to inspect business unit configuration and hierarchy relationships.
- **update_dataverse_businessunit** ✅ **Fully Tested** - **Update Dataverse Business Unit**: Updates the properties and configuration of an existing business unit. Use this to modify business unit information, contact details, addresses, and organizational settings. Only provided fields will be updated.
- **delete_dataverse_businessunit** ✅ **Fully Tested** - **Delete Dataverse Business Unit**: Permanently deletes a business unit from Dataverse. WARNING: This action cannot be undone and may affect users and teams associated with the business unit. Use with extreme caution.
- **list_dataverse_businessunits** ✅ **Fully Tested** - **List Dataverse Business Units**: Retrieves a list of business units in the Dataverse environment with filtering and sorting options. Use this to discover available business units, understand organizational hierarchy, and find specific business units by criteria.
- **get_businessunit_hierarchy** ✅ **Fully Tested** - **Get Business Unit Hierarchy**: Retrieves the complete organizational hierarchy for a specific business unit, showing parent-child relationships and the full organizational structure. Use this to understand business unit relationships and organizational structure.
- **set_businessunit_parent** ✅ **Fully Tested** - **Set Business Unit Parent**: Changes the parent business unit for a given business unit, effectively moving it within the organizational hierarchy. Use this to reorganize business unit structure and reporting relationships.
- **get_businessunit_users** ✅ **Fully Tested** - **Get Business Unit Users**: Retrieves all users associated with a specific business unit, with option to include users from subsidiary business units. Use this to understand user assignments and organizational membership.
- **get_businessunit_teams** ✅ **Fully Tested** - **Get Business Unit Teams**: Retrieves all teams associated with a specific business unit, with option to include teams from subsidiary business units. Use this to understand team organization and business unit relationships.

### Schema Export Operations
- **export_solution_schema** ✅ **Fully Tested** - **Export Solution Schema**: Exports a comprehensive JSON schema of Dataverse tables, columns, relationships, and option sets. Use this to document your data model, generate diagrams, or analyze solution structure. Supports filtering by prefixes, system/custom components, and specific tables.
- **generate_mermaid_diagram** ✅ **Fully Tested** - **Generate Mermaid Diagram**: Generates a Mermaid entity relationship diagram from an exported schema JSON file. Creates visual documentation of your data model with tables, columns, and relationships. Perfect for documentation, presentations, and understanding data structure.

### Business Record Operations
- **get_dataverse_record** - **Get Dataverse Record**: Reads one row of any table by `recordId` (GUID) or `alternateKey` (for example `{ "accountnumber": "A-1001" }`), with optional `select` and `expand`. Read-only.
- **query_dataverse_records** - **Query Dataverse Records**: Reads rows of any entity set (business tables and system tables such as `systemusers`, `solutions`, `workflows`, `sdkmessageprocessingsteps`) with OData options (`select`, `filter`, `orderby`, `expand`, `top`, `count`, `apply`) or a `fetchXml` query. Follows Dataverse paging up to `maxRecords` (default 50, at most 5000) and returns a `nextLink` to continue; FetchXML results return `nextPage` and `pagingCookie` for the fetch element's `page` and `paging-cookie` attributes. Read-only; a `nextLink` is only followed to the active environment.

Both read tools include formatted values and lookup annotations (`<column>@OData.Community.Display.V1.FormattedValue`, `lookuplogicalname`, `associatednavigationproperty`) unless `includeFormattedValues` is `false`, and drop `@odata.etag`.

- **create_dataverse_record** - **Create Dataverse Record**: Creates one record in an explicit plural entity set. Provide structural column logical names in `record`; use case-sensitive navigation-property names for lookup `@odata.bind` keys, such as `new_AccountId@odata.bind: "/accounts(<guid>)"`. Choice values are integers. The caller must set `confirmCreate: true` before the tool writes business data.
- **create_dataverse_records** - **Create Dataverse Records**: Creates up to 25 records in one explicit entity set. Each returned Dataverse representation verifies its record was created. Requires `confirmWrite: true`.
- **update_dataverse_records** - **Update Dataverse Records**: Updates up to 25 identified records in one explicit entity set and re-fetches every record to verify the write. Requires `confirmWrite: true`.
- **delete_dataverse_records** - **Delete Dataverse Records**: Deletes up to 25 identified records in one explicit entity set. A successful Dataverse delete response confirms each deletion. Requires `confirmDelete: true`; deletion cannot be undone.

Bulk tools process records sequentially. If a batch fails partway through, the error response includes the records confirmed as completed before the failure so callers can reconcile the partial result.

### Business Process Flow Operations
- **create_business_process_flow** - **Create Business Process Flow**: Creates a BPF definition as a Draft `workflow` row (category 4, type 1, scope Organization) from either a compact JSON `definition` (entity segments → stages → steps/branches; column types and display names are resolved from the table metadata) or complete BPF `xaml`. Checks that the unique name starts with the solution's customization prefix, that the primary table is BPF-enabled and that the unique name is free, embeds the `workflowid` in the XAML `x:Class`, sends the `MSCRM.SolutionUniqueName` header and adds the process (component type 29) to the solution context.
- **get_business_process_flow** - **Get Business Process Flow**: Retrieves a process by `workflowid` or unique name with its XAML, state, primary entity and process order, plus a stage/step/branch summary parsed from the XAML.
- **list_business_process_flows** - **List Business Process Flows**: Lists BPF definitions (`category eq 4 and type eq 1`), optionally filtered by primary table and managed state.
- **update_business_process_flow** - **Update Business Process Flow**: Updates name, description, process order or the definition (`xaml` or compact `definition`). Definition changes need Draft state: the tool refuses them on an active process and tells you to deactivate first; the XAML class is rewritten to the target `workflowid`.
- **activate_business_process_flow** - **Activate Business Process Flow**: Sets statecode 1 / statuscode 2. Dataverse then generates the BPF table named after the unique name (the `processstage` rows already exist from the saved definition); the tool reads the generated table back (`EntityDefinitions` with `IsBPFEntity eq true`, polling up to 90 s because table metadata can lag behind the activation) and reminds you that only System Administrator and System Customizer get privileges on it (use `grant_table_privileges` for the other roles).
- **deactivate_business_process_flow** - **Deactivate Business Process Flow**: Sets the process back to Draft (statecode 0 / statuscode 1) so it can be edited or deleted.
- **delete_business_process_flow** - **Delete Business Process Flow**: Deletes a Draft process (requires `confirmDelete: true`); Dataverse removes the generated BPF table with it.
- **list_business_process_flow_stages** - **List Business Process Flow Stages**: Lists the `processstage` rows of a process (`stagename`, `stagecategory`, `primaryentitytypecode`), ordered like the definition when the XAML can be read.
- **build_business_process_flow_xaml** - **Build Business Process Flow XAML**: Deterministically generates the full BPF XAML from the compact definition without writing anything; returns the XAML, the embedded `workflowid` and the generated stage ids.

A table must be enabled for business process flows before a process can target it: pass `isBusinessProcessEnabled: true` to `create_dataverse_table` or `update_dataverse_table`. The flag is one-way; Dataverse never lets you switch it off again, so the update tool rejects `false` on an enabled table.

The XAML generator mirrors real solution exports exactly (one `EntityComposite` per stage, `StageComposite`/`StepComposite`/`mcwb:Control`, `StageRelationshipCollectionComposite` for cross-table transitions, `ConditionSequence` branches with `mcwc:SetNextStage`); `test/test-bpf-xaml-roundtrip.mjs` rebuilds exported processes byte-for-byte. Control ClassIds confirmed in BPF exports: boolean `67fac785-…`, choice `3ef39988-…`, status reason `5d68b988-…`, lookup `270bd3db-…`, text `4273edbd-…`, multiline text `e0dece4b-…`, whole number `c6d124ca-…`, decimal `c3efe0c3-…`, date `5b773807-…`; money and URL come from the FormXML control table and are flagged with a warning. Other column types need an explicit `classId` on the step. Limits enforced from the Microsoft docs: at most 5 tables, 30 stages per table and 30 steps per stage. Branch conditions support `Equal`, `NotEqual`, `GreaterThan`, `GreaterEqual`, `LessThan`, `LessEqual`, `Contains` and `DoesNotContain` against a choice, status, state, boolean, number or text literal, or against another column (`compareToColumn`); `Null`/`NotNull` and lookup/money/date literals have no confirmed export sample and are not generated.

### View Grid Control Operations
- **set_dataverse_view_powerapps_grid_control** - **Set Dataverse View Power Apps Grid Control**: Adds, replaces, or reconfigures the Power Apps grid control (`Microsoft.PowerApps.PowerAppsOneGrid`) on a specific system view by editing its LayoutXML — the same per-view assignment shown in the maker portal's view designer "Components" panel, distinct from the table-wide grid control setting. Exposes the full documented parameter set (editing, filtering/sorting/grouping/aggregation, selection, jump bar, pagination, choice colors, status/type icons, navigation types, reflow behavior, list-view options, lookup filter behavior, customizer control, and which of web/mobile/tablet form factors show the control). Requires `confirmUpdate: true`; publishing remains separate via `publish_dataverse_customizations`.

### Model-Driven App Component Operations
- **list_app_components** - **List Model-Driven App Components**: Lists the components of an app found by `appUniqueName` (for example `zoo_ZooManagement`) or `appId` (`appmoduleid`) as the app designer shows them: tables with their logical names, forms, views, charts, the site map and business process flows, with names where they can be read, and what is not published yet (`notPublishedYet`). With `validate: true` it also runs `ValidateApp`, which names components the app needs but does not contain, such as a table its site map shows. Read-only.
- **add_app_components** - **Add Model-Driven App Components**: Adds `tables` (logical names), `forms`, `views`, `charts`, `sitemaps` and `businessProcessFlows` (IDs) with the unbound `AddAppComponents` action. Components already in the app are skipped. The change is then checked against the app's components: a requested change Dataverse did not make, or a component it added or removed without being asked, makes the result an error. Then runs `ValidateApp` (`validate`, default `true`) and, with `publish: true`, publishes this app module only (`PublishXml` with `<importexportxml><appmodules><appmodule>…`). Publishing is skipped, and the result is an error, when the check fails or validation reports errors; warnings do not stop it. Returns the app's components afterwards.
- **remove_app_components** - **Remove Model-Driven App Components**: The same for the `RemoveAppComponents` action. The components themselves are not deleted; components not in the app are skipped.

`appmodulecomponent` rows cannot be created or deleted directly: these tools are how an agent adds a new table to an app instead of asking someone to use the app designer. How Dataverse behaves (checked in a development environment):

- An app has a published version and, once changed, an unpublished version, each with its own `appmoduleidunique`; components link to one of them through `_appmoduleidunique_value`. The actions and `ValidateApp` work on the unpublished version, so the tools read components from the version `RetrieveUnpublished` returns and compare it with the published one. `appmodulecomponents` filtered on the published `appmoduleidunique`, and `RetrieveAppComponents`, show the published app only. The actions and `ValidateApp` take the `appmoduleid`, which both versions share. An app that was saved but never published is found through `RetrieveUnpublishedMultiple`.
- A table is added by a reference of the table's own type: `{ "@odata.type": "Microsoft.Dynamics.CRM.zoo_healthcheck", "zoo_healthcheckid": "<MetadataId>" }`. A reference of type `Microsoft.Dynamics.CRM.entity` adds the base `entity` table, whatever `entityid` it carries; if that happens, `remove_app_components` with `tables: ["entity"]` removes it again. The component's `objectid` is the table's `MetadataId`.
- Views and forms use the references from the Microsoft documentation (`savedquery` with `savedqueryid`, `systemform` with `formid`); charts (`savedqueryvisualization`), site maps (`sitemap`) and business process flows (`workflow`) follow the same pattern but have not been tried against Dataverse yet. The check after each change catches a reference Dataverse handles differently.

### WebAPI Call Generator
- **generate_webapi_call** ✅ **Fully Tested** - **Generate Dataverse WebAPI Call**: Generate HTTP requests, curl commands, and JavaScript examples for Dataverse WebAPI operations. Supports all CRUD operations, associations, actions, and functions with proper OData query parameters and headers.

### PowerPages WebAPI Generator
- **generate_powerpages_webapi_call** ✅ **Fully Tested** - **Generate PowerPages WebAPI Call**: Generate PowerPages-specific API calls, JavaScript examples, and React components for Dataverse operations through PowerPages portals. Features schema-aware metadata retrieval, @odata.bind relationship management, automatic field inference, and PowerPages-specific authentication patterns.

### PowerPages Configuration Management
- **manage_powerpages_webapi_config** ✅ **Fully Tested** - **Manage PowerPages WebAPI Configuration**: Manage PowerPages WebAPI configurations and table permissions. Add/remove WebAPI access for tables, configure table permissions, and check configuration status for PowerPages portals.

## Solution-Based Architecture

The MCP server implements enterprise-grade solution management following Microsoft Dataverse best practices.

### Key Benefits

- **Professional Schema Naming**: Uses publisher-based customization prefixes
- **Solution Association**: All schema changes are automatically associated with the active solution
- **ALM Support**: Enables proper solution packaging and deployment across environments
- **Project Context**: The solution context is stored in `.dataverse-mcp`, a project file meant to be committed
- **Enterprise Governance**: Supports multiple publishers and solutions with proper isolation

### Solution Workflow

1. **Create Publisher**: Define your organization's customization prefix
2. **Create Solution**: Link solution to publisher for schema organization
3. **Set Context**: Activate solution for subsequent operations
4. **Create Schema**: All tables, columns, and option sets use the publisher's prefix automatically
5. **Deploy**: Export solution for deployment to other environments

### Example: XYZ Organization Setup

```typescript
// 1. Create publisher with "xyz" prefix
await use_mcp_tool("dataverse", "create_dataverse_publisher", {
  friendlyName: "XYZ Test Publisher",
  uniqueName: "xyzpublisher",
  customizationPrefix: "xyz",
  customizationOptionValuePrefix: 20000,
  description: "Publisher for XYZ organization"
});

// 2. Create solution linked to publisher
await use_mcp_tool("dataverse", "create_dataverse_solution", {
  friendlyName: "XYZ Test Solution",
  uniqueName: "xyzsolution",
  publisherUniqueName: "xyzpublisher",
  description: "Main solution for XYZ customizations"
});

// 3. Set solution context (persisted across server restarts)
await use_mcp_tool("dataverse", "set_solution_context", {
  solutionUniqueName: "xyzsolution"
});

// 4. Create schema objects. Read get_solution_context to obtain the publisher prefix.
await use_mcp_tool("dataverse", "create_dataverse_table", {
  displayName: "XYZ Project",
  displayCollectionName: "XYZ Projects",
  logicalName: "xyz_project",
  schemaName: "xyz_project",
  primaryNameDisplayName: "XYZ Project",
  primaryNameLogicalName: "xyz_projectname",
  primaryNameSchemaName: "xyz_projectname"
});

await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Description",
  schemaName: "xyz_description",
  logicalName: "xyz_description",
  columnType: "Memo"
});
```

### Project Solution Context (`.dataverse-mcp`)

The solution context lives in a `.dataverse-mcp` file in the working folder. It belongs to the project: commit it, so that every clone and worktree uses the same solution and publisher prefix.

```json
{
  "solutionUniqueName": "xyzsolution",
  "solutionDisplayName": "XYZ Test Solution",
  "publisherUniqueName": "xyzpublisher",
  "publisherDisplayName": "XYZ Test Publisher",
  "customizationPrefix": "xyz"
}
```

- `set_solution_context` creates the file when it does not exist. When it exists, choosing another solution applies to the current session only; pass `saveAsProjectDefault: true` to change the file. The server does not rewrite the file otherwise and stores no timestamps in it.
- `clear_solution_context` clears the context for the current session; the file stays.
- `get_solution_context` reports whether the context is the project default or a session override and, when an environment is selected, verifies that the solution exists there and that its publisher prefix matches `customizationPrefix`.
- The environment is not part of the file: it is chosen per session (see [Environments and sessions](#environments-and-sessions)).

Earlier versions recommended git-ignoring `.dataverse-mcp` and wrote a `lastUpdated` timestamp into it. Existing files keep working; remove the `.gitignore` entry and commit the file to share it.

### Solution Sync with pac (`sync_solution`)

`sync_solution` brings a Dataverse solution into the working folder of the server with the [Power Platform CLI](https://learn.microsoft.com/power-platform/developer/cli/introduction) (`pac`), which must be on `PATH` where the server runs. The files land in the working folder; the tool does not commit them. The host that runs the server (or you) commits them.

| Input | Default | Meaning |
|---|---|---|
| `solutionUniqueName` | the solution context (`set_solution_context` or `.dataverse-mcp`) | The solution to bring in. Without either, the tool returns an error. |
| `folder` | `Solutions/<solutionUniqueName>` | The solution project folder, relative to the working folder. Absolute paths, paths that leave the working folder and symbolic links that lead out of it are refused. |
| `mode` | `auto` | `auto`: `pac solution sync --solution-folder <folder>` when the folder holds a solution project (a `.cdsproj`, `src/Other/Solution.xml` or `Other/Solution.xml`), otherwise `pac solution clone --name <solution> --outputDirectory <parent of folder>`. `clone` refuses an existing project, `sync` a missing one. |
| `timeoutMinutes` | `10` | pac is stopped after this time. |

- `pac solution clone` names the project folder after the solution, so for a clone `folder` must end in the solution's unique name. If pac writes another folder (for example with different capitals), the tool says which one.
- Both commands get `--environment <active environment>` when the session has one, so pac works on the environment the other tools use.
- **Authentication.** With `DATAVERSE_AUTH_MODE=client_secret` the server creates its own pac profile `ddsol-mcp` for the active environment once per process (`pac auth delete`, `pac auth create --applicationId … --clientSecret … --tenant … --environment …`, `pac auth select`) and creates it again when the environment changes. pac accepts the client secret only as an argument; the secret is replaced by `***` in everything the tool returns or logs. In other authentication modes pac uses the profile already selected (`pac auth create` once, yourself).
- pac runs without a shell, one command line at a time per server process, with the server's environment variables.
- The result names the command (secret redacted), its exit code, the folder and the last 60 lines of pac's output. A missing `pac` is reported as such.

### Plug-in and Custom API Deployment (`deploy_plugins`)

`deploy_plugins` makes the Web API writes the Plugin Registration Tool makes (`pluginassemblies`, `plugintypes`, `customapis`, `customapirequestparameters`, `customapiresponseproperties`, `sdkmessageprocessingsteps`, `sdkmessageprocessingstepimages`), from a registration manifest in the working folder. Every write carries `MSCRM.SolutionUniqueName`, so new components land in the solution and its export carries them on. The server needs no .NET: the dll's name, version, culture, public key token and types are read from its metadata (ECMA-335); nothing is loaded or run. Build the dll first, where the working folder is shared.

| Input | Default | Meaning |
|---|---|---|
| `manifestPath` | (required) | The manifest, relative to the working folder. |
| `assemblyPath` | `assembly.path` of the manifest, relative to the manifest | The built dll, relative to the working folder. |
| `solutionUniqueName` | the solution context | The unmanaged solution that receives new components. |
| `apply` | `false` | `false`: read the environment and return the plan; nothing is written. `true`: deploy, then read everything back. |
| `removeUnlisted` | `false` | Delete steps (with their images) of the listed plug-in types that the manifest does not list, and unlisted images of listed steps. Never Custom APIs, plug-in types or the assembly. |
| `allowMissingTypes` | `false` | Replace the assembly although the dll in the environment defines types the new dll lacks. |

- **Development environments only.** `apply: true` writes only when the active environment's host is listed in `DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS` (hosts or URLs, separated by commas; `org.api.crm4.dynamics.com` and `org.crm4.dynamics.com` are the same). Unset, nothing is written anywhere. A plan works in any environment.
- **Idempotent.** The assembly is matched by name, plug-in types by type name, Custom APIs and their parameters by unique name, steps by plug-in type, message and table, images by name. Only what differs is written; a second run reports everything `unchanged`. After an applied run the tool plans again and returns `remainingDifferences`, which must be empty.
- **Safety checks.** The dll must be strong-named, carry the manifest's assembly name and define every listed plug-in type as a public, non-abstract class. Before the assembly content is replaced, the dll registered in the environment is read: when it defines a type the new dll lacks, the environment runs code from another branch and the run stops (a plan reports it and goes on). A change of the assembly's major.minor version is warned about: Dataverse treats it as a new assembly.
- **What Dataverse cannot update** is reported as `failed`, never changed: a Custom API's binding, bound table, function flag, step type and workflow flag, and a parameter's or property's type, table and optional flag. Delete and re-create those by hand.
- **Steps.** `stage` 10, 20 or 40; asynchronous steps must be 40. `primaryEntity` `none` registers a step on no table (Associate, Disassociate), without a message filter. When `name` or `rank` are left out, an existing step keeps its own and a new one gets `<type>: <message> of <table>` and rank 1. A step's enabled or disabled state, its impersonation and its configuration are never changed (the result warns about disabled and impersonating steps).
- **Webhook and Service Bus steps.** A step with `serviceEndpoint` (the endpoint's name) instead of `pluginType` is registered on that service endpoint, which must already exist (it holds a URL and a key; the tool never creates or changes endpoints). List endpoints in `serviceEndpoints` to own their steps for `removeUnlisted` even when the manifest has none left. `export_plugin_manifest` takes `serviceEndpoints` to include their steps.
- **Images.** Matched by name; an update sends every field and the link to the step, because Dataverse refuses a partial update of a step image ("An unexpected error occurred."). The message property is `id` for Create and `Target` otherwise. A Create step has no Pre Image, a Delete step no Post Image.
- Plug-in registrations take effect at once; no publish is needed. One deployment runs at a time per server process.

Manifest:

```json
{
  "assembly": { "name": "Contoso.Plugins", "path": "bin/Release/net462/Contoso.Plugins.dll", "isolationMode": "Sandbox", "sourceType": "Database" },
  "pluginTypes": [ { "typeName": "Contoso.Plugins.AccountPreOperationPlugin" }, { "typeName": "Contoso.Plugins.RecalculateApi" } ],
  "customApis": [ {
    "uniqueName": "cnt_Recalculate", "displayName": "Recalculate", "description": "Recalculates an account.",
    "pluginType": "Contoso.Plugins.RecalculateApi", "bindingType": "Entity", "boundEntityLogicalName": "account",
    "isFunction": false, "isPrivate": false, "allowedCustomProcessingStepType": "None",
    "requestParameters": [ { "uniqueName": "cnt_Force", "type": "Boolean", "isOptional": true } ],
    "responseProperties": [ { "uniqueName": "cnt_Total", "type": "Money" } ]
  } ],
  "steps": [ {
    "id": "A1", "pluginType": "Contoso.Plugins.AccountPreOperationPlugin", "message": "Update", "primaryEntity": "account",
    "stage": 20, "mode": "Synchronous", "rank": 10, "filteringAttributes": [ "ownerid" ],
    "images": [ { "name": "PreImage", "entityAlias": "PreImage", "imageType": "PreImage", "attributes": [ "ownerid", "statecode" ] } ]
  } ]
}
```

Values: `isolationMode` None/Sandbox/External; `sourceType` Database/Disk/Normal/AzureWebApp/FileStore; `mode` Synchronous/Asynchronous; `imageType` PreImage/PostImage/Both; `bindingType` Global/Entity/EntityCollection; `allowedCustomProcessingStepType` None/AsyncOnly/SyncAndAsync; parameter `type` Boolean, DateTime, Decimal, Entity, EntityCollection, EntityReference, Float, Integer, Money, Picklist, String, StringArray, Guid. Optional on a step: `name`, `description`, `rank`, `asyncAutoDelete`.

### PCF controls and web resources (`push_pcf`, `deploy_web_resources`)

- `push_pcf` (`folder`, optional `solutionUniqueName`, `incremental`, `timeoutMinutes`, default 20) runs `pac pcf push --solution-unique-name <solution> --environment <active environment>` with the project folder as working directory, through the same pac runner as `sync_solution`: the server's own profile `ddsol-mcp` with client-secret authentication (otherwise the selected profile), one pac command at a time, the secret redacted. The folder must hold a `.pcfproj` and `node_modules` (run `npm ci` first); pac builds the control with npm and MSBuild, so the server's host needs .NET, npm and NuGet access. Bump the control version in `ControlManifest.Input.xml` before each push, or forms keep the old bundle. The control is added to the solution, never to a temporary `PowerAppsTools_<prefix>` solution.
- `deploy_web_resources` (`webResources: [{ path, name, displayName?, description? }]`, optional `solutionUniqueName`, `apply`) matches web resources by unique name (with the publisher prefix), updates content (and the display name or description when given) that differs, creates missing ones with the type taken from the file extension (`.js`, `.html`, `.css`, `.xml`, `.png`, `.jpg`, `.gif`, `.svg`, `.ico`, `.xsl`, `.resx`, `.xap`) and the solution header, publishes only the changed ones with `PublishXml`, and reads their content back.
- Both write only to environments in `DATAVERSE_PLUGIN_DEPLOY_ENVIRONMENTS`.

`invoke_custom_api` runs a Custom API (`uniqueName`, `parameters` as Web API values, `entitySetName` and `recordId` when it is bound) and returns its response properties. Plug-in traces can be read with `query_dataverse_records` on `plugintracelogs` when the environment logs them.

`export_plugin_manifest` returns the manifest of an assembly as registered (`assemblyName`; optional `assemblyPath` to write into it, `outputPath` to save it in the working folder, `overwrite`). Its notes list what a manifest does not carry: disabled steps, impersonation and step configuration.

## Supported Column Types

The MCP server supports all major Dataverse column types with comprehensive configuration options. The following table shows implementation status and comprehensive testing verification:

| Column Type | Status | Tested | Description | Key Parameters |
|-------------|--------|--------|-------------|----------------|
| **String** | ✅ Implemented | ✅ **Fully Verified** | Text fields with format options | `maxLength`, `format` (Email, Text, TextArea, Url, Phone) |
| **Integer** | ✅ Implemented | ✅ **Fully Verified** | Whole numbers with constraints | `minValue`, `maxValue` (defaultValue not supported) |
| **Decimal** | ✅ Implemented | ✅ **Fully Verified** | Decimal numbers with precision | `precision`, `minValue`, `maxValue`, `defaultValue` |
| **Money** | ✅ Implemented | ✅ **Fully Verified** | Currency values | `precision`, `minValue`, `maxValue` |
| **Boolean** | ✅ Implemented | ✅ **Fully Verified** | True/false with custom labels | `trueOptionLabel`, `falseOptionLabel`, `defaultValue` |
| **DateTime** | ✅ Implemented | ✅ **Fully Verified** | Date and time fields | `dateTimeFormat` (DateOnly, DateAndTime), `dateTimeBehavior` (UserLocal, TimeZoneIndependent, DateOnly) |
| **Picklist** | ✅ Implemented | ✅ **Fully Verified** | Choice fields (local & global) | `options` (for local), `optionSetName` (for global) |
| **Lookup** | ✅ Implemented | ✅ **Fully Verified** | References to other tables | `targetEntity` |
| **Memo** | ✅ Implemented | ✅ **Fully Verified** | Long text fields, including rich text | `maxLength`, `memoFormat` (PlainText, RichText) |
| **Double** | ✅ Implemented | ✅ **Fully Verified** | Floating-point numbers | `precision`, `minValue`, `maxValue` |
| **BigInt** | ✅ Implemented | ✅ **Fully Verified** | Large integer values | None |

### Column Type Details

#### String Columns ✅ Fully Tested
- **Formats**: Email, Text, TextArea, Url, TickerSymbol, Phone, Json (`format` on `create_dataverse_column` and `update_dataverse_column`; the stored format is read back and reported)
- **Max Length**: Configurable (default: 100)
- **Default Values**: Supported
- **Example**: Employee name, email address, phone number

#### Integer Columns ✅ Fully Tested
- **Constraints**: Min/max value validation
- **Formats**: None, Duration, TimeZone, Language, Locale (`integerFormat`)
- **Default Values**: Not supported (Dataverse limitation)
- **Example**: Age, quantity, score with range 0-100

#### Boolean Columns ✅ Fully Tested
- **Custom Labels**: Configurable true/false option labels
- **Default Values**: Supported
- **Example**: "Active/Inactive", "Yes/No", "Enabled/Disabled"

#### DateTime Columns ✅ Fully Tested
- **DateOnly**: Date without time component (e.g., hire date, birthday)
- **DateAndTime**: Full timestamp with timezone handling (e.g., last login, created date)
- **Behavior**: Defaults to `UserLocal`; use `TimeZoneIndependent` when an entered time must not be adjusted for each user's time zone.

#### Picklist Columns ✅ Fully Tested
- **Local Option Sets**: Create inline options with the column
- **Global Option Sets**: Reference existing global option sets by name
- **Color Support**: Options can have associated colors
- **Example**: Status (Active, Inactive), Priority (High, Medium, Low)

#### Lookup Columns ✅ Fully Tested
- **Target Entity**: Specify which table to reference
- **Relationships**: Automatically creates underlying relationship
- **Example**: Customer lookup, Account reference

### Tested Column Scenarios

The following specific scenarios have been successfully tested and verified in comprehensive testing:

1. **String Column Creation** ✅ **Verified**
   - Basic text field with default settings
   - Email format validation
   - Custom max length constraints

2. **Integer Column Creation** ✅ **Verified**
   - Numeric field with min/max constraints (0-100 range)
   - Default value handling (not supported - properly handled)

3. **Boolean Column Creation** ✅ **Verified**
   - Custom true/false labels ("Active"/"Inactive")
   - Default value configuration

4. **DateTime Column Creation** ✅ **Verified**
   - DateOnly format for hire dates
   - DateAndTime format for login timestamps

5. **Picklist Column Creation** ✅ **Verified**
   - Local option set with custom options
   - Global option set reference using existing option sets

6. **Lookup Column Creation** ✅ **Verified**
   - Cross-table reference creation
   - Automatic relationship creation

7. **Decimal Column Creation** ✅ **Verified**
   - Precision and scale configuration
   - Min/max value constraints

8. **Money Column Creation** ✅ **Verified**
   - Currency field with precision
   - Proper money data type handling

9. **Memo Column Creation** ✅ **Verified**
   - Long text field configuration
   - Max length settings

10. **Double Column Creation** ✅ **Verified**
    - Floating-point number handling
    - Precision configuration

11. **BigInt Column Creation** ✅ **Verified**
    - Large integer value support
    - Proper data type handling

### Column Operations Status

| Operation | Status | Description |
|-----------|--------|-------------|
| **Create** | ✅ **Fully Tested** | All column types with type-specific parameters |
| **Read** | ✅ **Fully Tested** | Retrieve column metadata and configuration |
| **Update** | ✅ **Fully Tested** | Modify display name, description, required level |
| **Delete** | ✅ **Fully Tested** | Remove custom columns from tables (with dependency checking) |
| **List** | ✅ **Fully Tested** | List all columns for a table with filtering |

## Testing & Quality Assurance

This MCP server has undergone comprehensive testing to ensure production readiness:

### Test Coverage
- ✅ **22 Major Test Phases Completed**
- ✅ **100% Tool Coverage** - All 40+ tools tested
- ✅ **All Column Types Verified** - Complete testing of all 11 supported column types
- ✅ **All Relationship Types Tested** - One-to-Many and Many-to-Many relationships
- ✅ **Complete CRUD Operations** - Create, Read, Update, Delete for all entity types
- ✅ **Error Handling Validated** - Edge cases and invalid input handling
- ✅ **Microsoft Dataverse API Compliance** - Full compliance with official API standards

### Bugs Found and Fixed
During comprehensive testing, **7 critical bugs** were identified and resolved:

1. **Integer Column Default Value Bug** - Fixed unsupported DefaultValue property for IntegerAttributeMetadata
2. **Table Update Method Bug** - Fixed to use PUT instead of PATCH for EntityMetadata updates
3. **Column Update Method Bug** - Fixed to use PUT instead of PATCH for AttributeMetadata updates
4. **PublishXml Action Prefix Bug** - Fixed global action calling without Microsoft.Dynamics.CRM prefix
5. **Option Set Update Method Bug** - Fixed to use MetadataId instead of Name for PUT operations
6. **UpdateOptionValue Missing Parameter Bug** - Added required MergeLabels parameter
7. **Option Set Action Prefix Bug** - Fixed option set actions to not include incorrect prefix

### Test Documentation
- **[Pet Store Example](examples/petstore/)** - Complete testing documentation with pet store schema example
- **[COMPREHENSIVE_TEST_PLAN.md](examples/petstore/COMPREHENSIVE_TEST_PLAN.md)** - Complete 284-line systematic test plan
- **[COMPREHENSIVE_TEST_REPORT.md](examples/petstore/COMPREHENSIVE_TEST_REPORT.md)** - Detailed test results and bug fixes

### Production Readiness
- ✅ **Robust Error Handling** - Comprehensive error handling for all scenarios
- ✅ **Dependency Management** - Proper handling of entity dependencies and constraints
- ✅ **Security Compliance** - Full security role and permission management
- ✅ **Performance Validated** - Tested with large schemas and bulk operations
- ✅ **Microsoft Standards Compliant** - Follows all Microsoft Dataverse best practices

## Prerequisites

1. **Dataverse Environment** - You need access to a Microsoft Dataverse environment
2. **Azure App Registration** - An Azure AD app registration with appropriate permissions
3. **Client Credentials** - Client ID, Client Secret, and Tenant ID for authentication

## Setup

### 1. Azure App Registration

1. Go to the [Azure Portal](https://portal.azure.com)
2. Navigate to **Azure Active Directory** > **App registrations**
3. Click **New registration**
4. Provide a name (e.g., "Dataverse MCP Server")
5. Select **Accounts in this organizational directory only**
6. Click **Register**

### 2. Create Client Secret

1. Go to **Certificates & secrets**
2. Click **New client secret**
3. Provide a description and expiration
4. Click **Add**
5. **Copy the secret value immediately** (you won't be able to see it again)

### 3. Create Application User in Dataverse

**Critical Step**: You must create an Application User in your Dataverse environment and assign appropriate permissions.

1. **Navigate to Dataverse Admin Center**
   - Go to [Power Platform Admin Center](https://admin.powerplatform.microsoft.com)
   - Select your environment
   - Go to **Settings** > **Users + permissions** > **Application users**

2. **Create Application User**
   - Click **+ New app user**
   - Click **+ Add an app**
   - Search for and select your Azure app registration (by Client ID)
   - Enter a **Business unit** (usually the root business unit)
   - Click **Create**

3. **Assign Security Roles**
   - Select the newly created application user
   - Click **Manage roles**
   - Assign appropriate security roles based on your needs:
     - **System Administrator**: Full access (recommended for development/testing)
     - **System Customizer**: Schema operations without data access
     - **Custom Role**: Create specific permissions for production use

4. **Verify Application User Status**
   - Ensure the application user is **Enabled**
   - Verify it shows as **Application** type (not **User**)
   - Note the **Application ID** matches your Azure app registration Client ID

### 4. Get Required Information

You'll need:
- **Tenant ID**: Found in Azure AD > Overview
- **Client ID**: Found in your app registration > Overview
- **Client Secret**: The secret you just created
- **Dataverse URL**: Your Dataverse environment URL (e.g., `https://yourorg.crm.dynamics.com`)

## Installation

1. Install dependencies:
```bash
npm install
```

2. Build the server:
```bash
npm run build
```

3. Copy the full path to the built `index.js` file:
   - The server will be built to the `build/` directory
   - Copy the complete file path (e.g., `/Users/yourname/path/to/dataverse-mcp/build/index.js`)
   - You'll use this path in your MCP configuration file

4. Configure the MCP server in your MCP settings file using the copied path (see [Configuration](#configuration) section below for details)

## Configuration

The server supports flexible environment variable configuration with the following precedence (highest to lowest):

1. **MCP environment variables** (highest priority)
2. **System environment variables**
3. **`.env` file variables** (lowest priority)

### Windows MCP Configuration

For Windows users, the MCP configuration requires using `cmd` with the `/c` flag to properly execute the Node.js server:

```json
{
  "mcpServers": {
    "dataverse": {
      "command": "cmd",
      "args": [
        "/c",
        "node",
        "C:\\DEV\\projects\\dataverse-mcp\\build\\index.js"
      ],
      "env": {
        "DATAVERSE_URL": "https://yourorg.crm.dynamics.com",
        "DATAVERSE_CLIENT_ID": "your-client-id",
        "DATAVERSE_CLIENT_SECRET": "your-client-secret",
        "DATAVERSE_TENANT_ID": "your-tenant-id"
      },
      "disabled": false,
      "alwaysAllow": [],
      "disabledTools": [],
      "timeout": 900
    }
  }
}
```

**Important Windows Notes:**
- Use `cmd` as the command with `/c` flag
- Use full Windows paths with double backslashes (`\\`) or forward slashes (`/`)
- The `timeout` setting is increased to 900 seconds (15 minutes) for longer operations
- Environment variables can be configured directly in the MCP settings as shown above

**⚠️ Security Warning**: If you store your MCP settings file in your project directory (rather than in a global MCP configuration location), make sure to add it to your `.gitignore` file to prevent accidentally committing sensitive credentials:

```gitignore
# MCP configuration with sensitive credentials
mcp-settings.json
.mcp-settings.json
mcp.json
```

### Option 1: Using .env file (Recommended for MCP Server Development)

The server automatically loads environment variables from a `.env` file in the project root. This is the recommended approach when contributing to or modifying the MCP server itself.

1. Create your `.env` file:
```bash
cp .env.example .env
```

2. Add the following configuration to your MCP settings file:
```json
{
  "mcpServers": {
    "dataverse": {
      "command": "node",
      "args": ["/path/to/dataverse-mcp/build/index.js"],
      "disabled": false,
      "alwaysAllow": [],
      "disabledTools": [],
      "timeout": 900
    }
  }
}
```

**Note**: The `timeout` setting is increased to 900 seconds (15 minutes) to accommodate longer-running operations like schema export, which may need to process large amounts of metadata.

### Option 2: Using MCP environment variables (Recommended for Normal Usage)

You can configure environment variables directly in the MCP settings. This is the recommended approach for normal usage when using the MCP Dataverse tool for development activities. These will override any values in the `.env` file:

```json
{
  "mcpServers": {
    "dataverse": {
      "command": "node",
      "args": ["/path/to/dataverse-mcp/build/index.js"],
      "env": {
        "DATAVERSE_URL": "https://yourorg.crm.dynamics.com",
        "DATAVERSE_CLIENT_ID": "your-client-id",
        "DATAVERSE_CLIENT_SECRET": "your-client-secret",
        "DATAVERSE_TENANT_ID": "your-tenant-id"
      },
      "disabled": false,
      "alwaysAllow": [],
      "disabledTools": [],
      "timeout": 900
    }
  }
}
```

**⚠️ Security Warning**: If you store your MCP settings file in your project directory (rather than in a global MCP configuration location), make sure to add it to your `.gitignore` file to prevent accidentally committing sensitive credentials:

```gitignore
# MCP configuration with sensitive credentials
mcp-settings.json
.mcp-settings.json
mcp.json
```

### Option 3: Hybrid Configuration

You can also use a combination approach where common settings are in `.env` and sensitive or environment-specific settings are overridden via MCP:

**.env file:**
```
DATAVERSE_URL=https://dev-org.crm.dynamics.com
DATAVERSE_TENANT_ID=common-tenant-id
```

**MCP settings (overrides for production):**
```json
{
  "mcpServers": {
    "dataverse": {
      "command": "node",
      "args": ["/path/to/dataverse-mcp/build/index.js"],
      "env": {
        "DATAVERSE_URL": "https://prod-org.crm.dynamics.com",
        "DATAVERSE_CLIENT_ID": "prod-client-id",
        "DATAVERSE_CLIENT_SECRET": "prod-client-secret"
      },
      "disabled": false,
      "alwaysAllow": [],
      "disabledTools": [],
      "timeout": 900
    }
  }
}
```

### Streamable HTTP mode

By default the server talks MCP over stdio. Set `MCP_HTTP_PORT` (or pass `--http <port>`) to serve [Streamable HTTP](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports#streamable-http) instead, for example from a container that MCP clients reach over the network:

| Variable | Meaning |
|---|---|
| `MCP_HTTP_PORT` | Port to listen on. `--http <port>` overrides it; other command-line arguments are ignored. `0` picks a free port. |
| `MCP_HTTP_HOST` | Address to listen on (default `0.0.0.0`). |
| `MCP_HTTP_TOKEN` | Optional. When set, every request to `/mcp` must carry `Authorization: Bearer <token>`; otherwise the server answers 401. |

- The MCP endpoint is `/mcp` (POST, GET for the SSE stream, DELETE to end a session). `GET /healthz` answers `200 ok` without a token.
- Sessions are stateful: each `initialize` request gets its own session (`mcp-session-id` header) and server instance, and several sessions can run at once. All sessions of one process share one Dataverse client, so the environment, the solution context, the sign-in and the pac profile are the same for all of them.
- Logs go to stderr; the server writes nothing to stdout.
- The startup line on stderr names the address, for example `Dataverse MCP server listening on http://0.0.0.0:8080/mcp (Streamable HTTP, bearer token required)`.

```bash
DATAVERSE_AUTH_MODE=client_secret DATAVERSE_URL=https://yourorg.crm.dynamics.com DATAVERSE_CLIENT_ID=... DATAVERSE_CLIENT_SECRET=... DATAVERSE_TENANT_ID=... MCP_HTTP_PORT=8080 MCP_HTTP_TOKEN=... node build/index.js
```

A Claude Code MCP configuration for such a server:

```json
{
  "mcpServers": {
    "dataverse": {
      "type": "http",
      "url": "http://dataverse:8080/mcp",
      "headers": { "Authorization": "Bearer ${DATAVERSE_MCP_TOKEN}" }
    }
  }
}
```

## Usage Examples

### Creating a Custom Table

```typescript
// Create a new custom table with agent-provided identifiers.
await use_mcp_tool("dataverse", "create_dataverse_table", {
  displayName: "Project",
  displayCollectionName: "Projects",
  logicalName: "xyz_project",
  schemaName: "xyz_project",
  primaryNameDisplayName: "Project",
  primaryNameLogicalName: "xyz_projectname",
  primaryNameSchemaName: "xyz_projectname",
  description: "Custom table for managing projects",
  ownershipType: "UserOwned",
  hasActivities: true,
  hasNotes: true
});

// Every schema identifier and the plural display name are explicit.
await use_mcp_tool("dataverse", "create_dataverse_table", {
  displayName: "Customer Feedback",
  displayCollectionName: "Customer Feedback",
  logicalName: "xyz_customerfeedback",
  schemaName: "xyz_customerfeedback",
  primaryNameDisplayName: "Customer Feedback",
  primaryNameLogicalName: "xyz_customerfeedbackname",
  primaryNameSchemaName: "xyz_customerfeedbackname"
});
```
**Important**: Before creating tables, set a solution context and read it with `get_solution_context` to obtain the publisher prefix. The caller applies the prefix and provides every required table identifier explicitly.
**Important**: Before creating tables, ensure you have set a solution context using `set_solution_context` to provide the customization prefix. The system automatically uses the prefix from the active solution's publisher.

### Adding Columns to a Table

```typescript
// String column with agent-provided names.
// The caller reads the prefix from get_solution_context and applies its naming convention.
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Contact Email",
  schemaName: "xyz_contactemail",
  logicalName: "xyz_contactemail",
  columnType: "String",
  format: "Email",
  maxLength: 100,
  requiredLevel: "ApplicationRequired"
});

// Integer column with constraints
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Priority Score",
  schemaName: "xyz_priorityscore",
  logicalName: "xyz_priorityscore",
  columnType: "Integer",
  minValue: 1,
  maxValue: 10,
  defaultValue: 5
});

// Boolean column with custom labels
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Is Active",
  schemaName: "xyz_isactive",
  logicalName: "xyz_isactive",
  columnType: "Boolean",
  trueOptionLabel: "Active",
  falseOptionLabel: "Inactive",
  defaultValue: true
});

// DateTime column (date only)
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Start Date",
  schemaName: "xyz_startdate",
  logicalName: "xyz_startdate",
  columnType: "DateTime",
  dateTimeFormat: "DateOnly",
  requiredLevel: "ApplicationRequired"
});

// DateTime column (date and time)
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Last Modified",
  schemaName: "xyz_lastmodifiedon",
  logicalName: "xyz_lastmodifiedon",
  columnType: "DateTime",
  dateTimeFormat: "DateAndTime"
});

// DateTime column whose entered time is not adjusted for the viewing user's time zone
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Venue Opens On",
  schemaName: "xyz_venueopenson",
  logicalName: "xyz_venueopenson",
  columnType: "DateTime",
  dateTimeBehavior: "TimeZoneIndependent",
  dateTimeFormat: "DateAndTime"
});

// Picklist column with local options
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Status",
  schemaName: "xyz_statuscode",
  logicalName: "xyz_statuscode",
  columnType: "Picklist",
  options: [
    { value: 1, label: "Planning" },
    { value: 2, label: "In Progress" },
    { value: 3, label: "On Hold" },
    { value: 4, label: "Completed" }
  ],
  defaultOptionValue: 1
});

// Picklist column using global option set
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Project Color",
  schemaName: "xyz_projectcolorcode",
  logicalName: "xyz_projectcolorcode",
  columnType: "Picklist",
  optionSetName: "xyz_colors"
});

// Lookup column
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Account",
  schemaName: "xyz_accountid",
  logicalName: "xyz_accountid",
  columnType: "Lookup",
  targetEntity: "account"
});

// Memo column for long text
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Description",
  schemaName: "xyz_description",
  logicalName: "xyz_description",
  columnType: "Memo",
  maxLength: 2000,
  requiredLevel: "Recommended"
});

// Rich-text Memo column. Dataverse stores formatted HTML in this field.
await use_mcp_tool("dataverse", "create_dataverse_column", {
  entityLogicalName: "xyz_project",
  displayName: "Formatted Notes",
  schemaName: "xyz_formattednotes",
  logicalName: "xyz_formattednotes",
  columnType: "Memo",
  memoFormat: "RichText",
  maxLength: 10000
});

// Convert an existing Memo column to rich text.
await use_mcp_tool("dataverse", "update_dataverse_column", {
  entityLogicalName: "xyz_project",
  logicalName: "xyz_description",
  memoFormat: "RichText"
});
```

### Creating AutoNumber Columns

AutoNumber columns automatically generate unique alphanumeric strings using customizable format patterns. They're perfect for creating serial numbers, reference codes, and other automatically generated identifiers.

```typescript
// Create an AutoNumber column with sequential numbering
await use_mcp_tool("dataverse", "create_autonumber_column", {
  entityLogicalName: "xyz_project",
  displayName: "Project Number",
  schemaName: "xyz_projectno",
  logicalName: "xyz_projectno",
  autoNumberFormat: "PRJ-{SEQNUM:5}",
  maxLength: 20,
  requiredLevel: "SystemRequired"
});
// Generates: PRJ-00001, PRJ-00002, PRJ-00003, etc.

// Create an AutoNumber column with date and random string
await use_mcp_tool("dataverse", "create_autonumber_column", {
  entityLogicalName: "xyz_invoice",
  displayName: "Invoice Reference",
  schemaName: "xyz_invoiceno",
  logicalName: "xyz_invoiceno",
  autoNumberFormat: "INV-{DATETIMEUTC:yyyyMMdd}-{RANDSTRING:4}",
  maxLength: 30,
  description: "Auto-generated invoice reference number"
});
// Generates: INV-20250814-A7K9, INV-20250814-M3X2, etc.

// Create a complex AutoNumber format with multiple placeholders
await use_mcp_tool("dataverse", "create_autonumber_column", {
  entityLogicalName: "xyz_order",
  displayName: "Order Code",
  schemaName: "xyz_orderno",
  logicalName: "xyz_orderno",
  autoNumberFormat: "ORD-{DATETIMEUTC:yyyy}-{SEQNUM:4}-{RANDSTRING:2}",
  maxLength: 25,
  requiredLevel: "ApplicationRequired"
});
// Generates: ORD-2025-0001-AB, ORD-2025-0002-XY, etc.

// Update an existing AutoNumber format
await use_mcp_tool("dataverse", "update_autonumber_format", {
  entityLogicalName: "xyz_project",
  columnLogicalName: "xyz_projectnumber",
  autoNumberFormat: "PROJECT-{DATETIMEUTC:yyyy}-{SEQNUM:6}",
  displayName: "Updated Project Number"
});

// Set the seed value for sequential numbering (starts next sequence from 10000)
await use_mcp_tool("dataverse", "set_autonumber_seed", {
  entityLogicalName: "xyz_project",
  columnLogicalName: "xyz_projectnumber",
  seedValue: 10000
});

// Convert an existing text column to AutoNumber
await use_mcp_tool("dataverse", "convert_to_autonumber", {
  entityLogicalName: "xyz_customer",
  columnLogicalName: "xyz_customercode",
  autoNumberFormat: "CUST-{SEQNUM:5}",
  maxLength: 15
});

// Get AutoNumber column information
await use_mcp_tool("dataverse", "get_autonumber_column", {
  entityLogicalName: "xyz_project",
  columnLogicalName: "xyz_projectnumber"
});

// List all AutoNumber columns in a table
await use_mcp_tool("dataverse", "list_autonumber_columns", {
  entityLogicalName: "xyz_project",
  customOnly: true
});

// List all AutoNumber columns across all tables
await use_mcp_tool("dataverse", "list_autonumber_columns", {
  customOnly: true,
  includeManaged: false
});
```

### AutoNumber Format Placeholders

AutoNumber columns support the following format placeholders:

| Placeholder | Description | Example | Output |
|-------------|-------------|---------|--------|
| `{SEQNUM:n}` | Sequential number with n digits (zero-padded) | `{SEQNUM:4}` | 0001, 0002, 0003 |
| `{RANDSTRING:n}` | Random string with n characters (1-6) | `{RANDSTRING:3}` | A7K, M3X, Q9Z |
| `{DATETIMEUTC:format}` | UTC date/time with custom format | `{DATETIMEUTC:yyyyMMdd}` | 20250814 |
| | | `{DATETIMEUTC:yyyy-MM}` | 2025-08 |
| | | `{DATETIMEUTC:yyMMddHHmm}` | 2508141430 |

### AutoNumber Format Examples

```typescript
// Simple sequential numbering
"TICKET-{SEQNUM:5}"
// Output: TICKET-00001, TICKET-00002, TICKET-00003

// Date-based with sequence
"INV-{DATETIMEUTC:yyyyMM}-{SEQNUM:4}"
// Output: INV-202508-0001, INV-202508-0002

// Complex format with all placeholders
"REF-{DATETIMEUTC:yyyy}-{SEQNUM:3}-{RANDSTRING:2}"
// Output: REF-2025-001-AB, REF-2025-002-XY

// Year and random string only
"PROJ-{DATETIMEUTC:yy}{RANDSTRING:4}"
// Output: PROJ-25A7K9, PROJ-25M3X2

// Daily sequence reset pattern
"DAILY-{DATETIMEUTC:yyyyMMdd}-{SEQNUM:3}"
// Output: DAILY-20250814-001, DAILY-20250814-002
```

### Creating Tables with AutoNumber Primary Names

You can create tables with AutoNumber primary name columns directly:

```typescript
// Create a table with AutoNumber primary name
await use_mcp_tool("dataverse", "create_dataverse_table", {
  displayName: "Support Ticket",
  displayCollectionName: "Support Tickets",
  logicalName: "xyz_supportticket",
  schemaName: "xyz_supportticket",
  primaryNameDisplayName: "Support Ticket #",
  primaryNameLogicalName: "xyz_supportticketno",
  primaryNameSchemaName: "xyz_supportticketno",
  description: "Customer support tickets with auto-generated ticket numbers",
  primaryNameAutoNumberFormat: "TICKET-{DATETIMEUTC:yyyyMM}-{SEQNUM:4}",
  hasActivities: true,
  hasNotes: true
});
// Creates table with primary name column that generates: TICKET-202508-0001, TICKET-202508-0002, etc.

// Create a project table with year-based numbering
await use_mcp_tool("dataverse", "create_dataverse_table", {
  displayName: "Project",
  displayCollectionName: "Projects",
  logicalName: "xyz_project",
  schemaName: "xyz_project",
  primaryNameDisplayName: "Project #",
  primaryNameLogicalName: "xyz_projectno",
  primaryNameSchemaName: "xyz_projectno",
  description: "Projects with auto-generated project codes",
  primaryNameAutoNumberFormat: "PRJ-{DATETIMEUTC:yyyy}-{SEQNUM:5}",
  ownershipType: "UserOwned"
});
// Creates: PRJ-2025-00001, PRJ-2025-00002, etc.
```

### AutoNumber Best Practices

**Format Design:**
- Keep formats concise but descriptive
- Use consistent prefixes across related entities
- Consider date formats for time-based organization
- Plan for sufficient sequence digits to avoid overflow

**Seed Management:**
- Set seed values in development to avoid conflicts
- Remember that seeds are environment-specific
- Use higher seed values in production (e.g., 10000+)
- Document seed values for environment promotion

**Column Configuration:**
- Set appropriate maxLength to accommodate format expansion
- Use SystemRequired for critical identifier columns
- Consider audit requirements for tracking changes
- Test format patterns before production deployment

**Environment Considerations:**
- Seed values don't transfer with solutions
- Test AutoNumber generation in target environments
- Plan for data migration scenarios
- Consider backup and restore implications

### Creating Relationships

```typescript
// Create a One-to-Many relationship
await use_mcp_tool("dataverse", "create_dataverse_relationship", {
  relationshipType: "OneToMany",
  schemaName: "new_account_project",
  referencedEntity: "account",
  referencingEntity: "new_project",
  referencingAttributeLogicalName: "new_accountid",
  referencingAttributeSchemaName: "new_accountid",
  referencingAttributeDisplayName: "Account",
  cascadeDelete: "RemoveLink"
});
```

### Managing Option Sets

```typescript
// Create a global option set
await use_mcp_tool("dataverse", "create_dataverse_optionset", {
  name: "new_priority",
  displayName: "Priority Levels",
  options: [
    { value: 1, label: "Low", color: "#00FF00" },
    { value: 2, label: "Medium", color: "#FFFF00" },
    { value: 3, label: "High", color: "#FF0000" }
  ]
});
```

### Managing Security Roles

```typescript
// Create a new security role
await use_mcp_tool("dataverse", "create_dataverse_role", {
  name: "Project Manager",
  description: "Role for project managers with specific permissions",
  appliesTo: "Project management team members",
  isAutoAssigned: false,
  isInherited: "1",
  summaryOfCoreTablePermissions: "Read/Write access to project-related tables"
});

// Get security role information
await use_mcp_tool("dataverse", "get_dataverse_role", {
  roleId: "role-guid-here"
});

// List security roles
await use_mcp_tool("dataverse", "list_dataverse_roles", {
  customOnly: true,
  includeManaged: false,
  top: 20
});

// Add privileges to a role
await use_mcp_tool("dataverse", "add_privileges_to_role", {
  roleId: "role-guid-here",
  privileges: [
    { privilegeId: "privilege-guid-1", depth: "Global" },
    { privilegeId: "privilege-guid-2", depth: "Local" }
  ]
});

// Assign role to a user
await use_mcp_tool("dataverse", "assign_role_to_user", {
  roleId: "role-guid-here",
  userId: "user-guid-here"
});

// Assign role to a team
await use_mcp_tool("dataverse", "assign_role_to_team", {
  roleId: "role-guid-here",
  teamId: "team-guid-here"
});

// Get role privileges
await use_mcp_tool("dataverse", "get_role_privileges", {
  roleId: "role-guid-here"
});
```

### Managing Teams

```typescript
// Create a new team
await use_mcp_tool("dataverse", "create_dataverse_team", {
  name: "Development Team",
  description: "Team for software development activities",
  administratorId: "admin-user-guid-here",
  teamType: "0", // Owner team
  membershipType: "0", // Members and guests
  emailAddress: "devteam@company.com"
});

// Get team information
await use_mcp_tool("dataverse", "get_dataverse_team", {
  teamId: "team-guid-here"
});

// List teams with filtering
await use_mcp_tool("dataverse", "list_dataverse_teams", {
  teamType: "0", // Owner teams only
  excludeDefault: true,
  top: 20
});

// Add members to a team
await use_mcp_tool("dataverse", "add_members_to_team", {
  teamId: "team-guid-here",
  memberIds: ["user-guid-1", "user-guid-2", "user-guid-3"]
});

// Get team members
await use_mcp_tool("dataverse", "get_team_members", {
  teamId: "team-guid-here"
});

// Remove members from a team
await use_mcp_tool("dataverse", "remove_members_from_team", {
  teamId: "team-guid-here",
  memberIds: ["user-guid-1", "user-guid-2"]
});

// Update team properties
await use_mcp_tool("dataverse", "update_dataverse_team", {
  teamId: "team-guid-here",
  name: "Updated Development Team",
  description: "Updated description for the development team",
  emailAddress: "newdevteam@company.com"
});

// Convert owner team to access team
await use_mcp_tool("dataverse", "convert_owner_team_to_access_team", {
  teamId: "owner-team-guid-here"
});
```

### Managing Business Units

```typescript
// Create a new business unit with comprehensive information
await use_mcp_tool("dataverse", "create_dataverse_businessunit", {
  name: "Sales Division",
  description: "Business unit for sales operations",
  divisionName: "Sales",
  emailAddress: "sales@company.com",
  costCenter: "SALES-001",
  creditLimit: 100000,
  parentBusinessUnitId: "parent-bu-guid-here",
  // Address information
  address1_name: "Sales Office",
  address1_line1: "123 Business Street",
  address1_city: "New York",
  address1_stateorprovince: "NY",
  address1_postalcode: "10001",
  address1_country: "United States",
  address1_telephone1: "+1-555-0123",
  address1_fax: "+1-555-0124",
  // Website and other details
  webSiteUrl: "https://sales.company.com",
  stockExchange: "NYSE",
  tickerSymbol: "COMP"
});

// Get business unit information
await use_mcp_tool("dataverse", "get_dataverse_businessunit", {
  businessUnitId: "business-unit-guid-here"
});

// List business units with filtering
await use_mcp_tool("dataverse", "list_dataverse_businessunits", {
  filter: "isdisabled eq false",
  orderby: "name asc",
  top: 20
});

// Update business unit properties
await use_mcp_tool("dataverse", "update_dataverse_businessunit", {
  businessUnitId: "business-unit-guid-here",
  name: "Updated Sales Division",
  description: "Updated description for sales operations",
  emailAddress: "newsales@company.com",
  creditLimit: 150000,
  // Update address information
  address1_line1: "456 New Business Avenue",
  address1_telephone1: "+1-555-9999"
});

// Get business unit hierarchy
await use_mcp_tool("dataverse", "get_businessunit_hierarchy", {
  businessUnitId: "business-unit-guid-here"
});

// Change business unit parent (reorganization)
await use_mcp_tool("dataverse", "set_businessunit_parent", {
  businessUnitId: "child-bu-guid-here",
  parentBusinessUnitId: "new-parent-bu-guid-here"
});

// Get users in a business unit
await use_mcp_tool("dataverse", "get_businessunit_users", {
  businessUnitId: "business-unit-guid-here",
  includeSubsidiaryUsers: false // Set to true to include users from child business units
});

// Get teams in a business unit
await use_mcp_tool("dataverse", "get_businessunit_teams", {
  businessUnitId: "business-unit-guid-here",
  includeSubsidiaryTeams: true // Include teams from subsidiary business units
});

// Delete a business unit (ensure no dependencies exist)
await use_mcp_tool("dataverse", "delete_dataverse_businessunit", {
  businessUnitId: "business-unit-guid-here"
});
```

### Creating a Business Process Flow

Enable the table first (one-way), then create the process from a compact definition. Stage references (`nextStage`, branch targets, `elseStage`, `relationship.sourceStage`) use stage names, or stage ids when names repeat. `nextStage` defaults to the next stage in the list; set it explicitly for stages that sit on a side path and rejoin the main path later.

```json
// 1. Enable the table for business process flows
{
  "logicalName": "ddsol_svc_case",
  "isBusinessProcessEnabled": true
}

// 2. create_business_process_flow
{
  "name": "Case Resolution Process",
  "uniqueName": "ddsol_caseresolutionprocess",
  "primaryEntity": "ddsol_svc_case",
  "processOrder": 100,
  "definition": {
    "segments": [
      {
        "entity": "ddsol_svc_case",
        "stages": [
          {
            "name": "New",
            "category": "Identify",
            "steps": [{ "column": "ddsol_bpfcheck_issubmissioncomplete", "required": true }]
          },
          {
            "name": "Key User Review",
            "category": "Qualify",
            "nextStage": "Customer Review",
            "steps": [{ "column": "ddsol_responsiblepartycode" }],
            "branches": [
              { "column": "ddsol_responsiblepartycode", "value": 275040000, "nextStage": "Resolution", "label": "IF Handled by Customer" }
            ],
            "elseStage": "Issue Resolution"
          },
          {
            "name": "Resolution",
            "category": "Resolve",
            "nextStage": "Customer Review",
            "steps": [{ "column": "ddsol_resolution" }, { "column": "ddsol_resolutioncategorycode", "required": true }]
          }
        ]
      },
      {
        "entity": "msdyn_projectissue",
        "stages": [
          {
            "name": "Issue Resolution",
            "category": "Resolve",
            "nextStage": "Customer Review",
            "relationship": {
              "sourceStage": "Key User Review",
              "relationshipName": "ddsol_msdyn_projectissue_sourcecaseid_ddsol_svc_case",
              "attributeName": "ddsol_sourcecaseid"
            },
            "steps": [{ "column": "ddsol_bpfstagecode", "label": "Issue BPF Stage", "required": true }]
          }
        ]
      },
      {
        "entity": "ddsol_svc_case",
        "stages": [
          { "name": "Customer Review", "category": "Approval", "steps": [{ "column": "ddsol_reviewresultcode" }] },
          { "name": "Closure", "category": "Close", "steps": [{ "column": "statuscode" }] }
        ]
      }
    ]
  }
}

// 3. activate_business_process_flow → generates table ddsol_caseresolutionprocess (processstage rows exist since the create)
{ "workflowId": "<workflowid returned by create>" }

// 4. grant_table_privileges on ddsol_caseresolutionprocess for every role that runs the process

// Later: deactivate_business_process_flow → update_business_process_flow (definition or xaml) → activate_business_process_flow
```

Step `type`/`controlDisplayName` and branch `valueType` are looked up from the column metadata; pass them yourself (or `classId`) with `resolveColumnsFromMetadata: false` when working offline. `build_business_process_flow_xaml` returns the generated XAML without writing anything, and `get_business_process_flow` returns the stored XAML of an existing process so it can be cloned.

### Adding a Table to a Model-Driven App

A new table does not appear in an app until it is one of the app's components, even when the site map already links to it. `ValidateApp` reports such a table as a component the site map needs.

```json
// 1. list_app_components: what the app contains, and what its site map needs
{ "appUniqueName": "zoo_ZooManagement", "validate": true }
// → ValidateApp (passed):
//   - Warning: Site Map needs components that are not in the app: Health Check (zoo_healthcheck, table)
//   Add the missing tables with add_app_components (tables: ["zoo_healthcheck"]).

// 2. add_app_components: add the table, validate the app and publish it
{ "appUniqueName": "zoo_ZooManagement", "tables": ["zoo_healthcheck"], "publish": true }
```

A table added without forms or views shows all of them; add specific `forms` and `views` (IDs from `list_dataverse_forms` and `list_dataverse_views`) to limit what the app shows. Leave `publish` out to keep the change unpublished, for example to review it in the app designer first: `list_app_components` then shows it under `notPublishedYet`.

### Exporting Solution Schema

```typescript
// Export custom schema only (default settings)
// Exports tables, columns, option sets, and relationships to JSON
await use_mcp_tool("dataverse", "export_solution_schema", {
  outputPath: "my-solution-schema.json"
});

// Export with system entities included for comprehensive documentation
await use_mcp_tool("dataverse", "export_solution_schema", {
  outputPath: "complete-schema.json",
  includeAllSystemTables: true,
  includeSystemColumns: true,
  includeSystemOptionSets: true
});

// Export multiple customization prefixes simultaneously
await use_mcp_tool("dataverse", "export_solution_schema", {
  outputPath: "multi-prefix-schema.json",
  customizationPrefixes: ["xyz", "abc", "its"],
  systemTablesToInclude: ["contact", "account", "opportunity"]
});

// Export with column prefix exclusion (removes unwanted columns)
await use_mcp_tool("dataverse", "export_solution_schema", {
  outputPath: "clean-schema.json",
  excludeColumnPrefixes: ["adx_", "msa_", "msdyn_", "mspp_", "old_"],
  includeSystemColumns: false
});

// Export minified JSON for production use
await use_mcp_tool("dataverse", "export_solution_schema", {
  outputPath: "schema-minified.json",
  prettify: false
});

// Export only tables matching solution customization prefix (legacy approach)
await use_mcp_tool("dataverse", "export_solution_schema", {
  outputPath: "prefix-only-schema.json",
  prefixOnly: true,
  prettify: true
});
```

**Schema Export Features:**
- **Schema Capture**: Exports tables, columns, and global option sets (relationships not yet implemented)
- **Flexible Filtering**: Choose to include or exclude system entities
- **Solution Context Aware**: Automatically includes solution metadata when context is set
- **Comprehensive Metadata**: Captures all entity properties and column types
- **JSON Format**: Human-readable or minified output options
- **Directory Creation**: Automatically creates output directories if they don't exist

**Example Output Structure:**
```json
{
  "metadata": {
    "exportedAt": "2025-07-26T17:30:00.000Z",
    "solutionUniqueName": "xyzsolution",
    "solutionDisplayName": "XYZ Test Solution",
    "publisherPrefix": "xyz",
    "includeSystemTables": false,
    "includeSystemColumns": false,
    "includeSystemOptionSets": false
  },
  "tables": [
    {
      "logicalName": "xyz_project",
      "displayName": "Project",
      "schemaName": "xyz_Project",
      "ownershipType": "UserOwned",
      "isCustomEntity": true,
      "columns": [
        {
          "logicalName": "xyz_name",
          "displayName": "Name",
          "attributeType": "String",
          "maxLength": 100,
          "isPrimaryName": true
        }
      ]
    }
  ],
  "globalOptionSets": [
    {
      "name": "xyz_priority",
      "displayName": "Priority Levels",
      "isGlobal": true,
      "options": [
        { "value": 1, "label": "Low" },
        { "value": 2, "label": "High" }
      ]
    }
  ]
}
```

**Enhanced Features:**
- **Multiple Customization Prefixes**: Export tables from multiple publishers simultaneously
- **Column Prefix Exclusion**: Filter out unwanted columns (default excludes: adx_, msa_, msdyn_, mspp_)
- **Primary Key Inclusion**: All Primary Key columns are automatically included regardless of system column settings
- **Improved System Table Filtering**: Better control over which system tables to include with sensible defaults

## Mermaid Diagram Generation

The Mermaid Diagram Generation tool converts exported JSON schemas into professional Entity Relationship Diagrams using Mermaid syntax. This provides visual documentation of your Dataverse schema with relationships, column details, and professional formatting.

### Key Features

- **Professional ERD Generation**: Creates publication-ready Entity Relationship Diagrams
- **Schema-Based Relationships**: Uses only exported relationship metadata for accurate representation
- **Enhanced Column Markers**: Visual indicators for Primary Keys (PK), Foreign Keys (FK), Primary Names (PN), and required fields
- **Lookup Target Display**: Shows which tables each lookup column references (e.g., "Lookup (contact, account)")
- **Table Filtering**: Filter diagrams to specific tables using `tableNameFilter` parameter
- **Comprehensive Headers**: Generated files include complete context and regeneration instructions
- **Mermaid Compatibility**: Works with Mermaid Live Editor, VS Code extensions, GitHub, and documentation tools

### Usage Examples

```typescript
// Generate a complete diagram from exported schema
await use_mcp_tool("dataverse", "generate_mermaid_diagram", {
  schemaPath: "my-solution-schema.json",
  outputPath: "schema-diagram.mmd",
  includeColumns: true,
  includeRelationships: true
});

// Generate diagram without column details for overview
await use_mcp_tool("dataverse", "generate_mermaid_diagram", {
  schemaPath: "complete-schema.json",
  outputPath: "overview-diagram.mmd",
  includeColumns: false,
  includeRelationships: true
});

// Generate diagram for specific tables only
await use_mcp_tool("dataverse", "generate_mermaid_diagram", {
  schemaPath: "large-schema.json",
  outputPath: "filtered-diagram.mmd",
  tableNameFilter: ["its_customer", "its_bill", "its_payment"],
  includeColumns: true,
  includeRelationships: true
});

// Generate relationship-only diagram for architecture overview
await use_mcp_tool("dataverse", "generate_mermaid_diagram", {
  schemaPath: "schema-export.json",
  outputPath: "relationships-only.mmd",
  includeColumns: false,
  includeRelationships: true,
  tableNameFilter: ["contact", "account", "opportunity"]
});
```

### Example Output

The tool generates professional Mermaid ERD syntax like this:

```mermaid
erDiagram
    its_customer {
        uuid its_customerid PK "NOT NULL"
        string its_customername "Primary Name NOT NULL"
        string its_email "NOT NULL"
        string its_phone
        boolean its_isactive "NOT NULL"
    }
    
    its_bill {
        uuid its_billid PK "NOT NULL"
        string its_billnumber "Primary Name NOT NULL"
        uuid its_customerid FK "Lookup (its_customer) NOT NULL"
        decimal its_amount "NOT NULL"
        datetime its_duedate "NOT NULL"
        int its_status "NOT NULL"
    }
    
    its_customer ||--o{ its_bill : "Customer Bills"
```

### Column Markers Explained

- **PK**: Primary Key columns (unique identifiers)
- **FK**: Foreign Key columns (lookup references)
- **Primary Name**: The display name column for records
- **NOT NULL**: Required fields
- **Lookup (table1, table2)**: Shows which tables the lookup column can reference

### Diagram Features

- **Table Visualization**: Each table shows its logical name and all columns
- **Column Details**: Data types, constraints, and special markers
- **Relationship Lines**: Visual connections between related tables
- **Cardinality Indicators**: Shows one-to-many (||--o{) and many-to-many (}o--o{) relationships
- **Professional Formatting**: Clean, readable diagrams suitable for documentation

### Integration with Documentation Tools

Generated Mermaid diagrams work seamlessly with:

- **Mermaid Live Editor** (https://mermaid.live) - Online diagram editor and viewer
- **VS Code Mermaid Preview** - Real-time diagram preview in your editor
- **GitHub/GitLab** - Native Mermaid support in markdown files
- **Documentation Sites** - Gitiles, MkDocs, and other documentation platforms
- **Confluence** - Via Mermaid plugins for enterprise documentation

### Workflow Example

1. **Export Schema**: Use `export_solution_schema` to create JSON schema file
2. **Generate Diagram**: Use `generate_mermaid_diagram` to create visual ERD
3. **Review Relationships**: Verify all lookup columns show correct target tables
4. **Documentation**: Include diagrams in project documentation or wiki
5. **Team Sharing**: Share visual schema with stakeholders and developers

This tool is essential for documenting complex Dataverse schemas and communicating data relationships to both technical and non-technical stakeholders.

### WebAPI Call Generator

The WebAPI Call Generator tool helps developers construct proper Dataverse WebAPI calls by generating complete HTTP requests with correct URLs, headers, and request bodies. This is particularly useful for:

- **Learning WebAPI syntax** - See how different operations translate to HTTP calls
- **Debugging API issues** - Generate reference calls to compare against your implementation
- **Documentation** - Create examples for team members or API documentation
- **Testing** - Get ready-to-use cURL commands and JavaScript fetch examples

```typescript
// Generate a simple retrieve operation
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "retrieve",
  entitySetName: "accounts",
  entityId: "12345678-1234-1234-1234-123456789012",
  // When no select is provided, the generator includes primary id and primary name by default
});

// Generate a retrieve multiple with filtering and sorting
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "retrieveMultiple",
  entitySetName: "contacts",
  select: ["fullname", "emailaddress1"],
  filter: "statecode eq 0 and contains(fullname,'John')",
  orderby: "fullname asc",
  top: 10,
  count: true
});

// Generate a create operation with return preference
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "create",
  entitySetName: "accounts",
  data: {
    name: "Test Account",
    emailaddress1: "test@example.com",
    telephone1: "555-1234"
  },
  prefer: ["return=representation"],
  includeAuthHeader: true
});

// Generate an update operation with conditional headers
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "update",
  entitySetName: "accounts",
  entityId: "12345678-1234-1234-1234-123456789012",
  data: {
    name: "Updated Account Name",
    telephone1: "555-5678"
  },
  ifMatch: "*"
});

// Generate an associate operation for relationships
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "associate",
  entitySetName: "accounts",
  entityId: "12345678-1234-1234-1234-123456789012",
  relationshipName: "account_primary_contact",
  relatedEntitySetName: "contacts",
  relatedEntityId: "87654321-4321-4321-4321-210987654321"
});

// Generate a bound action call
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "callAction",
  actionOrFunctionName: "WinOpportunity",
  entitySetName: "opportunities",
  entityId: "11111111-1111-1111-1111-111111111111",
  parameters: {
    Status: 3,
    Subject: "Won Opportunity"
  }
});

// Generate an unbound function call
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "callFunction",
  actionOrFunctionName: "WhoAmI",
  includeAuthHeader: true
});

// Generate a function call with parameters
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "callFunction",
  actionOrFunctionName: "GetTimeZoneCodeByLocalizedName",
  parameters: {
    LocalizedStandardName: "Pacific Standard Time",
    LocaleId: 1033
  }
});
```

**Output Features:**
- **Complete HTTP Request**: Method, URL, headers, and body
- **cURL Command**: Ready-to-execute command-line example
- **JavaScript Fetch**: Copy-paste JavaScript code
- **Solution Context**: Automatically includes current solution headers
- **Authentication Placeholder**: Optional Bearer token placeholder
- **OData Query Building**: Proper encoding of complex filter expressions
- **@odata.bind Normalization**: Emits relative references (e.g., "/accounts(GUID)"), strips base URLs, upgrades mistaken logical-name keys to "<navigationProperty>@odata.bind"
- **Schema Awareness**: Uses live metadata to infer primaryName, required fields, and correct navigation properties for lookups

**Example Output:**
```
HTTP Method: GET
URL: https://yourorg.crm.dynamics.com/api/data/v9.2/accounts(12345678-1234-1234-1234-123456789012)?$select=name,emailaddress1,telephone1

Headers:
  Content-Type: application/json
  Accept: application/json
  OData-MaxVersion: 4.0
  OData-Version: 4.0
  MSCRM.SolutionUniqueName: xyzsolution

--- Additional Information ---
Operation Type: retrieve
Entity Set: accounts
Entity ID: 12345678-1234-1234-1234-123456789012

Curl Command:
curl -X GET \
  "https://yourorg.crm.dynamics.com/api/data/v9.2/accounts(12345678-1234-1234-1234-123456789012)?$select=name,emailaddress1,telephone1" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json" \
  -H "OData-MaxVersion: 4.0" \
  -H "OData-Version: 4.0" \
  -H "MSCRM.SolutionUniqueName: xyzsolution"

JavaScript Fetch Example:
fetch('https://yourorg.crm.dynamics.com/api/data/v9.2/accounts(12345678-1234-1234-1234-123456789012)?$select=name,emailaddress1,telephone1', {
  method: 'GET',
  headers: {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "OData-MaxVersion": "4.0",
    "OData-Version": "4.0",
    "MSCRM.SolutionUniqueName": "xyzsolution"
  }
})
.then(response => response.json())
.then(data => console.log(data));
```

**Supported Operations:**
- **retrieve** - Get a single record by ID
- **retrieveMultiple** - Query multiple records with OData
- **create** - Create new records
- **update** - Update existing records (PATCH)
- **delete** - Delete records
- **associate** - Create relationships between records
- **disassociate** - Remove relationships between records
- **callAction** - Execute Dataverse actions (bound/unbound)
- **callFunction** - Execute Dataverse functions (bound/unbound)

**Advanced Features:**
- **OData Query Options**: $select, $filter, $orderby, $top, $skip, $expand, $count
- **Prefer Headers**: return=representation, odata.include-annotations=*
- **Conditional Updates**: If-Match, If-None-Match headers
- **Impersonation**: MSCRMCallerID header support
- **Solution Context**: Automatic MSCRM.SolutionUniqueName header inclusion

### PowerPages WebAPI Generator

The PowerPages WebAPI Generator creates API calls specifically for PowerPages Single Page Applications (SPAs) using the PowerPages WebAPI format `/_api/[logicalEntityName]s`. This tool is designed for developers building modern React, Angular, or Vue applications within PowerPages environments.

**Key Features:**
- **Schema-Aware Operation**: Automatically retrieves entity metadata for intelligent field selection and validation
- **@odata.bind Support**: Full relationship management with automatic navigation property mapping and payload correction
- **Intelligent Field Selection**: Automatically selects primary fields (ID and primary name) when no fields are specified
- **URL Format**: Uses `/_api/[logicalEntityName]s` instead of `/api/data/v9.2/[entitySetName]` (note: 's' suffix is automatically added)
- **Authentication**: Integrates with PowerPages authentication context and request verification tokens
- **Client-Side Focus**: Optimized for browser-based applications with React component examples
- **PowerPages Security**: Respects PowerPages table permissions and web roles
- **Enhanced Documentation**: Comprehensive examples and schema information in generated output

```typescript
// Generate a PowerPages retrieve multiple operation with schema-aware field selection
await use_mcp_tool("dataverse", "generate_powerpages_webapi_call", {
  operation: "retrieveMultiple",
  logicalEntityName: "cr7ae_creditcardses",
  select: ["cr7ae_name", "cr7ae_type", "cr7ae_features"],
  filter: "cr7ae_type eq 'Premium'",
  orderby: "cr7ae_name asc",
  top: 10,
  baseUrl: "https://contoso.powerappsportals.com",
  includeAuthContext: true
});

// Generate a PowerPages create operation with @odata.bind relationship management
await use_mcp_tool("dataverse", "generate_powerpages_webapi_call", {
  operation: "create",
  logicalEntityName: "cr7ae_creditcardses",
  data: {
    cr7ae_name: "New Premium Card",
    cr7ae_type: "Premium",
    cr7ae_features: "Cashback, Travel Insurance",
    // @odata.bind automatically maps to correct navigation property
    "cr7ae_accountid@odata.bind": "/accounts(12345678-1234-1234-1234-123456789012)"
  },
  baseUrl: "https://contoso.powerappsportals.com",
  requestVerificationToken: true
});

// Generate a PowerPages retrieve single record with automatic field inference
await use_mcp_tool("dataverse", "generate_powerpages_webapi_call", {
  operation: "retrieve",
  logicalEntityName: "contacts",
  entityId: "12345678-1234-1234-1234-123456789012",
  // When no select is provided, automatically includes primary ID and primary name
  baseUrl: "https://yoursite.powerappsportals.com"
});

// Generate an update operation with relationship management
await use_mcp_tool("dataverse", "generate_powerpages_webapi_call", {
  operation: "update",
  logicalEntityName: "cr7ae_creditcardses",
  entityId: "87654321-4321-4321-4321-210987654321",
  data: {
    cr7ae_name: "Updated Premium Card",
    // Associate with a different account
    "cr7ae_accountid@odata.bind": "/accounts(11111111-1111-1111-1111-111111111111)",
    // Disassociate from contact by setting to null
    "cr7ae_contactid@odata.bind": null
  },
  baseUrl: "https://contoso.powerappsportals.com",
  requestVerificationToken: true
});

// Generate with custom headers for advanced scenarios
await use_mcp_tool("dataverse", "generate_powerpages_webapi_call", {
  operation: "retrieveMultiple",
  logicalEntityName: "contacts",
  select: ["fullname", "emailaddress1"],
  filter: "contains(fullname,'John')",
  customHeaders: {
    "X-Custom-Header": "PowerPages-API",
    "X-Client-Version": "1.0"
  }
});
```

**Output Features:**
- **Schema-Aware Generation**: Automatically retrieves entity metadata for intelligent code generation
- **@odata.bind Processing**: Full relationship management with navigation property mapping and payload correction
- **Intelligent Field Selection**: Automatically includes primary ID and primary name when no fields specified
- **PowerPages URL Format**: Correct `/_api/[logicalEntityName]s` endpoint construction (automatic 's' suffix)
- **Request Verification Token**: Automatic token handling for POST/PATCH/DELETE operations
- **JavaScript Examples**: Ready-to-use fetch code with error handling and relationship management
- **React Components**: Complete React hook examples for data fetching with schema information
- **Authentication Context**: PowerPages user context and token management
- **OData Query Support**: Full OData query parameter support with proper encoding
- **Enhanced Documentation**: Comprehensive schema information and relationship examples in output

**Example Output:**
```javascript
// PowerPages WebAPI Call with Schema-Aware Features
const fetchData = async () => {
  // Get the request verification token
  const token = document.querySelector('input[name="__RequestVerificationToken"]')?.value;

  try {
    const response = await fetch('/_api/cr7ae_creditcardses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        '__RequestVerificationToken': token
      },
      body: JSON.stringify({
        "cr7ae_name": "New Premium Card",
        "cr7ae_type": "Premium",
        "cr7ae_features": "Cashback, Travel Insurance",
        // @odata.bind automatically mapped to correct navigation property
        "cr7ae_accountid@odata.bind": "/accounts(12345678-1234-1234-1234-123456789012)"
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const createdRecord = await response.json();
    console.log('Created record:', createdRecord);
    return createdRecord;
  } catch (error) {
    console.error('Error:', error);
    throw error;
  }
};

// Schema Information (automatically included in output)
/*
Entity: cr7ae_creditcardses
Primary ID: cr7ae_creditcardsesid
Primary Name: cr7ae_name
Navigation Properties:
- cr7ae_accountid -> accounts (Many-to-One)
- cr7ae_contactid -> contacts (Many-to-One)
*/
```

**React Component Example with Schema-Aware Features:**
```javascript
// React Hook Example with Schema-Aware Field Selection
import React, { useState, useEffect } from 'react';

const CreditCardsList = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchRecords = async () => {
      try {
        // Schema-aware: automatically includes primary ID and name when no $select specified
        const response = await fetch('/_api/cr7ae_creditcardses?$select=cr7ae_name,cr7ae_type,cr7ae_accountid');
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        setRecords(data.value);
      } catch (error) {
        console.error('Error fetching records:', error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchRecords();
  }, []);

  const createRecord = async (recordData) => {
    const token = document.querySelector('input[name="__RequestVerificationToken"]')?.value;
    
    try {
      const response = await fetch('/_api/cr7ae_creditcardses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          '__RequestVerificationToken': token
        },
        body: JSON.stringify({
          cr7ae_name: recordData.name,
          cr7ae_type: recordData.type,
          // @odata.bind for relationship management
          "cr7ae_accountid@odata.bind": recordData.accountId ? `/accounts(${recordData.accountId})` : null
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const createdRecord = await response.json();
      setRecords(prev => [...prev, createdRecord]);
      return createdRecord;
    } catch (error) {
      console.error('Error creating record:', error);
      throw error;
    }
  };

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div>
      <h2>Credit Cards</h2>
      {records.map((record, index) => (
        <div key={record.cr7ae_creditcardsesid || index}>
          <h3>{record.cr7ae_name}</h3>
          <p>Type: {record.cr7ae_type}</p>
          {record.cr7ae_accountid && (
            <p>Account ID: {record.cr7ae_accountid}</p>
          )}
        </div>
      ))}
    </div>
  );
};

// Schema Information automatically provided:
/*
Entity: cr7ae_creditcardses
Primary ID: cr7ae_creditcardsesid
Primary Name: cr7ae_name
Navigation Properties:
- cr7ae_accountid -> accounts (Many-to-One)
- cr7ae_contactid -> contacts (Many-to-One)
*/
```

**Authentication Context Integration:**
```javascript
// Access user information in PowerPages
const user = window["Microsoft"]?.Dynamic365?.Portal?.User;
const userName = user?.userName || "";
const firstName = user?.firstName || "";
const lastName = user?.lastName || "";
const isAuthenticated = userName !== "";

// Get authentication token (if needed)
const getToken = async () => {
  try {
    const token = await window.shell.getTokenDeferred();
    return token;
  } catch (error) {
    console.error('Error fetching token:', error);
    return null;
  }
};
```

**PowerPages-Specific Features:**
- **Schema-Aware Operation**: Automatically retrieves and uses entity metadata for intelligent code generation
- **@odata.bind Relationship Management**: Full support for creating, updating, and removing relationships with automatic navigation property mapping
- **Intelligent Field Selection**: Automatically includes primary ID and primary name fields when no selection specified
- **Payload Correction**: Automatically corrects lookup attribute names to proper navigation properties
- **Request Verification Token**: Automatic `__RequestVerificationToken` header handling for secure operations
- **Authentication Integration**: Built-in PowerPages user context access with comprehensive examples
- **React-Ready**: Complete React component examples with hooks, state management, and relationship handling
- **Error Handling**: Comprehensive error handling patterns for PowerPages environments
- **Security Compliance**: Respects PowerPages table permissions and web role security
- **SPA Optimization**: Designed for single-page application development patterns
- **Enhanced Documentation**: Comprehensive schema information and relationship examples in generated output

**Supported Operations:**
- **retrieve** - Get a single record by ID with automatic field selection
- **retrieveMultiple** - Query multiple records with OData filtering and schema-aware field inference
- **create** - Create new records with @odata.bind relationship management and request verification token
- **update** - Update existing records (PATCH) with relationship management and token handling
- **delete** - Delete records with proper authentication

**Advanced Relationship Management:**
- **@odata.bind Support**: Full relationship management with automatic navigation property mapping
- **Payload Correction**: Automatically converts lookup attribute names to navigation properties
- **Relationship Examples**: Comprehensive examples for creating, updating, and removing relationships
- **Schema Validation**: Uses live entity metadata to validate navigation properties and field names

This tool is essential for PowerPages developers building modern SPAs that need to interact with Dataverse data while maintaining PowerPages security and authentication patterns. The schema-aware capabilities ensure generated code is always accurate and up-to-date with your Dataverse schema.

## PowerPages Configuration Management

The `manage_powerpages_webapi_config` tool helps manage table permissions and WebAPI site settings for PowerPages Code Sites. It automates the configuration of YAML files in the `.powerpages-site` directory structure, making it easier to set up and maintain WebAPI access for your PowerPages applications.

### Key Features

- **Automated YAML Management**: Creates and updates sitesetting.yml, webrole.yml, and table permission files
- **WebAPI Configuration**: Enables WebAPI access with proper site settings
- **Table Permissions**: Manages granular permissions for specific tables and web roles
- **Status Checking**: Provides comprehensive status of current configurations
- **PowerPages Code Site Integration**: Works seamlessly with the `.powerpages-site` directory structure

### Usage Examples

#### Check Configuration Status
```json
{
  "operation": "status"
}
```

**Sample Output:**
```
PowerPages WebAPI Configuration Status:

WebAPI Configuration:
✅ WebAPI is enabled (Webapi/cr7ae_creditcardses/Enabled = true)
✅ WebAPI fields are configured (Webapi/cr7ae_creditcardses/Fields = cr7ae_name,cr7ae_type,cr7ae_limit)

Web Roles:
✅ Authenticated Users role exists
✅ Anonymous Users role exists

Table Permissions:
✅ cr7ae_creditcardses permissions configured for Authenticated Users
  - Read: ✅, Create: ✅, Write: ✅, Delete: ❌
  - Scope: Global
```

#### Enable WebAPI for a Table
```json
{
  "operation": "configure-webapi",
  "tableName": "cr7ae_creditcardses",
  "fields": ["cr7ae_name", "cr7ae_type", "cr7ae_limit", "cr7ae_isactive"],
  "enabled": true
}
```

**Result:**
- Updates `.powerpages-site/sitesetting.yml` with WebAPI settings
- Enables WebAPI access for the specified table
- Configures allowed fields for WebAPI operations

#### Create Table Permissions
```json
{
  "operation": "create-table-permission",
  "tableName": "cr7ae_creditcardses",
  "webRoleName": "Authenticated Users",
  "permissions": {
    "read": true,
    "create": true,
    "write": true,
    "delete": false
  },
  "scope": "Global"
}
```

**Result:**
- Creates `.powerpages-site/table-permissions/cr7ae_creditcardses_authenticated_users.yml`
- Configures specific CRUD permissions for the web role
- Sets appropriate scope (Global, Contact, Account, Self, Parent, etc.)

#### List Current Configurations
```json
{
  "operation": "list-configurations"
}
```

**Sample Output:**
```
Current PowerPages Configurations:

Site Settings (3 total):
- Webapi/cr7ae_creditcardses/Enabled = true
- Webapi/cr7ae_creditcardses/Fields = cr7ae_name,cr7ae_type,cr7ae_limit
- Authentication/Registration/Enabled = true

Web Roles (2 total):
- Authenticated Users (ID: 12345678-1234-1234-1234-123456789012)
- Anonymous Users (ID: 87654321-4321-4321-4321-210987654321)

Table Permissions (1 total):
- cr7ae_creditcardses_authenticated_users.yml
  Table: cr7ae_creditcardses, Role: Authenticated Users
  Permissions: Read ✅, Create ✅, Write ✅, Delete ❌
  Scope: Global
```

### Operations

#### status
Provides a comprehensive overview of the current PowerPages WebAPI configuration including:
- WebAPI enablement status for tables
- Configured fields and permissions
- Web role definitions
- Table permission summaries

#### configure-webapi
Enables or configures WebAPI access for specific tables:
- **tableName** (required): Logical name of the table
- **fields** (optional): Array of field names to allow in WebAPI calls
- **enabled** (optional): Boolean to enable/disable WebAPI access

#### create-table-permission
Creates granular table permissions for web roles:
- **tableName** (required): Logical name of the table
- **webRoleName** (required): Name of the web role
- **permissions** (required): Object with read, create, write, delete boolean values
- **scope** (optional): Permission scope (Global, Contact, Account, Self, Parent, etc.)

#### list-configurations
Lists all current configurations including:
- Site settings with their values
- Web roles with IDs
- Table permissions with detailed permission breakdown

### PowerPages Code Site Integration

This tool is designed to work with PowerPages Code Sites that follow the standard directory structure:

```
your-powerpages-project/
├── .powerpages-site/
│   ├── sitesetting.yml          # WebAPI and other site settings
│   ├── webrole.yml             # Web role definitions
│   └── table-permissions/      # Individual permission files
│       ├── cr7ae_creditcardses_authenticated_users.yml
│       └── contact_anonymous_users.yml
├── src/                        # Your React components
└── package.json
```

### Example Workflow

1. **Check Current Status**:
   ```json
   {"operation": "status"}
   ```

2. **Enable WebAPI for Your Custom Table**:
   ```json
   {
     "operation": "configure-webapi",
     "tableName": "cr7ae_creditcardses",
     "fields": ["cr7ae_name", "cr7ae_type", "cr7ae_limit"],
     "enabled": true
   }
   ```

3. **Create Table Permissions**:
   ```json
   {
     "operation": "create-table-permission",
     "tableName": "cr7ae_creditcardses",
     "webRoleName": "Authenticated Users",
     "permissions": {
       "read": true,
       "create": true,
       "write": true,
       "delete": false
     },
     "scope": "Global"
   }
   ```

4. **Verify Configuration**:
   ```json
   {"operation": "list-configurations"}
   ```

5. **Use with PowerPages WebAPI Generator**:
   ```json
   {
     "operation": "retrieveMultiple",
     "logicalEntityName": "cr7ae_creditcardses",
     "select": ["cr7ae_name", "cr7ae_type", "cr7ae_limit"]
   }
   ```

This workflow ensures your PowerPages Code Site is properly configured to handle WebAPI calls for your custom tables with appropriate security permissions.

## Authentication

The server supports two modes, chosen with `DATAVERSE_AUTH_MODE`. Without a client secret the default is `device`.

### Device-code sign-in (`device`)

Configure `DATAVERSE_CLIENT_ID` (an app registration that allows public client flows), optionally `DATAVERSE_TENANT_ID` (default `organizations`, the signing-in user's home tenant) and optionally `DATAVERSE_URL`.

**Signing in.** When a tool needs a token and none is cached, it returns:

```
Sign-in required to continue.

Open this URL: https://login.microsoft.com/device
Enter code: ABCD12345

(A browser window was opened automatically and the code was copied to your clipboard.)

Run this tool again after completing sign-in.
```

Complete the sign-in within 15 minutes, then run the tool again. A call that finds a sign-in in progress keeps checking with Microsoft Entra for up to 20 seconds before reporting it as still pending; the repeated prompt shows when the code expires and what the last check returned.

**One sign-in covers everything.** Microsoft Entra refresh tokens belong to the user and the app, not to one resource. After one sign-in the server obtains tokens silently for the Global Discovery Service (`list_dataverse_environments`) and for every environment you can access in the tenant. A new sign-in is needed only when Entra refuses: the refresh token was revoked or expired (for example after a password reset, or 90 days without use), a Conditional Access policy requires a fresh sign-in for an environment, or the environment belongs to another tenant. Cached tokens of different accounts are never mixed; you are asked to sign in instead.

**Where tokens are cached.** One file per resource in `%LOCALAPPDATA%` (Windows) or `$HOME` (macOS, Linux), named `dataverse-mcp-auth-<hex of tenant:clientId:resource>.json`. The Global Discovery token uses the resource `https://globaldisco.crm.dynamics.com`. Files are written atomically and, on macOS and Linux, are readable only by you. Sign-ins in progress are stored next to them as `dataverse-mcp-pending-<hash>.json`, named by tenant, client and scope, so servers with different configurations never share one. Delete these files to sign out.

**When sign-in fails,** the error is reported instead of the code being shown again:

```
Sign-in failed: Microsoft Entra did not issue a token for https://contoso.api.crm4.dynamics.com.
error: invalid_grant
error_description: AADSTS53003: Access has been blocked by Conditional Access policies. ...
error_codes: 53003
correlation_id: 00000000-0000-0000-0000-000000000000
trace_id: 00000000-0000-0000-0000-000000000000
timestamp: 2026-01-01 00:00:00Z
The sign-in code was discarded. Resolve the cause above, then run the tool again to get a new code.
```

- `authorization_pending` and `slow_down` keep the code (`slow_down` adds 5 seconds to the polling interval).
- `expired_token` and `bad_verification_code` issue a new code, and the prompt says why.
- `authorization_declined` and every other Entra error discard the code and are reported as above.
- Network errors and timeouts keep the code and are reported as such; every authentication call times out after 30 seconds.
- A cached sign-in that cannot be refreshed because of a network problem is kept. One that Entra rejects is discarded, and the new prompt states the reason.

Each check is also logged to stderr on one line, without codes or tokens. Because some MCP clients do not keep a server's stderr, **`get_dataverse_auth_status`** reports the same information on demand: cached sign-ins and their expiry, sign-ins in progress with their code, expiry and last check result, and recent errors. It never shows tokens.

### Client credentials (`client_secret`)

Server-to-server authentication with a client secret: set `DATAVERSE_CLIENT_ID`, `DATAVERSE_CLIENT_SECRET`, `DATAVERSE_TENANT_ID` and `DATAVERSE_URL` (see [Setup](#setup)). There is no user interaction; the application user needs a security role in the environment. `list_dataverse_environments` still needs a device sign-in, because the Global Discovery Service lists environments per user.

### Environments and sessions

The environment is chosen per session. A new server process starts without one, unless `DATAVERSE_URL` is set, and tools answer `No Dataverse environment is selected for this session...` until `set_dataverse_environment` is called, so confirm the environment with the user at the start of each session. The environment last used in a working folder is remembered only as a suggestion, shown in that message and by `get_active_dataverse_environment`; it is never selected automatically.

Environment URLs are normalised to their origin: `https://Contoso.api.crm4.dynamics.com/api/data/v9.2/` and `https://contoso.api.crm4.dynamics.com` are the same environment. Both the API URL (`https://<org>.api.<region>.dynamics.com`) and the browser URL (`https://<org>.<region>.dynamics.com`) work; each has its own token cache entry.

### State directory

`DATAVERSE_MCP_STATE_DIR` (optional) is where the server keeps per-folder state outside your repositories, currently the last-used environment suggestion, in one subdirectory per working folder. Default: `%LOCALAPPDATA%\dataverse-mcp` on Windows, otherwise `$XDG_STATE_HOME/dataverse-mcp` or `~/.local/state/dataverse-mcp`. The Claude Code plugin will set it to its plugin data directory.

Earlier versions wrote `.dataverse-mcp-environment.json` and `.dataverse-mcp-pending-*.json` into the working folder. On start these are migrated (the environment becomes the folder's suggestion) and removed.

## Error Handling

Dataverse errors keep their familiar first line, followed by every detail Dataverse returns:

```
Dataverse API Error: An unexpected error occurred. (Code: 0x80040216)
Inner error: ...
ErrorDetails.OperationStatus: 0
ErrorDetails.SubErrorCode: -2146233088
HelpLink: http://go.microsoft.com/fwlink/?LinkID=398563&error=Microsoft.Crm.CrmException%3a80040216&client=platform
InnerError.Message: ...
HTTP status: 500 Internal Server Error
x-ms-service-request-id: 00000000-0000-0000-0000-000000000000
```

- The first line is unchanged, so anything that parses it keeps working.
- Write requests ask Dataverse for its error-detail annotations (`Prefer: odata.include-annotations="Microsoft.PowerApps.CDS.*"`), which it only returns on request; successful responses are unaffected.
- Each field is truncated to 2,000 characters. Request bodies and headers, other than the request ID, are never included.
- Failures without a Dataverse error body read `Dataverse request failed with HTTP <status>.`, `Dataverse request failed: <network error>` or `Dataverse request timed out`.
- A read that fails with "does not exist" (`0x80040217` or `0x80060888`) within a minute of a write is retried once after 3 seconds, because new components can take a moment to become visible.
- Sign-in errors are described under [Authentication](#authentication).

## Security Considerations

1. **Store secrets securely** - Never commit client secrets to version control
2. **Use environment variables** - Configure secrets through environment variables
3. **Principle of least privilege** - Grant only necessary permissions
4. **Monitor usage** - Track API calls and authentication attempts
5. **Rotate secrets regularly** - Update client secrets periodically

## Troubleshooting

### Common Issues

1. **Authentication Failed**
   - Verify client ID, secret, and tenant ID
   - Check that the app registration is properly configured

2. **Permission Denied**
   - **Verify Application User Exists**: Check that an application user has been created in Dataverse for your app registration
   - **Check Security Roles**: Ensure the application user has appropriate security roles:
     - **System Administrator**: Required for full schema operations
     - **System Customizer**: Minimum for table/column operations
     - **Environment Maker**: May be needed for solution operations
   - **Verify User Status**: Ensure the application user is enabled and not disabled
   - **Check Business Unit**: Verify the application user is assigned to the correct business unit
   - **Validate Client ID**: Confirm the Application ID in Dataverse matches your Azure app registration Client ID

3. **Entity Not Found**
   - Verify entity logical names are correct
   - Check if entities exist in the target environment

4. **Invalid Column Type**
   - Review supported column types in the documentation
   - Verify required parameters for specific column types

### Debug Mode

Set environment variable `DEBUG=true` for verbose logging:

```bash
DEBUG=true node build/index.js
```

## API Reference

For detailed parameter information for each tool, refer to the tool definitions in the source code:

- [`src/tools/table-tools.ts`](src/tools/table-tools.ts) - Table operations
- [`src/tools/column-tools.ts`](src/tools/column-tools.ts) - Column operations
- [`src/tools/autonumber-tools.ts`](src/tools/autonumber-tools.ts) - AutoNumber column operations
- [`src/tools/relationship-tools.ts`](src/tools/relationship-tools.ts) - Relationship operations
- [`src/tools/optionset-tools.ts`](src/tools/optionset-tools.ts) - Option set operations
- [`src/tools/solution-tools.ts`](src/tools/solution-tools.ts) - Solution and publisher operations
- [`src/tools/role-tools.ts`](src/tools/role-tools.ts) - Security role operations
- [`src/tools/team-tools.ts`](src/tools/team-tools.ts) - Team operations
- [`src/tools/businessunit-tools.ts`](src/tools/businessunit-tools.ts) - Business unit operations
- [`src/tools/schema-tools.ts`](src/tools/schema-tools.ts) - Schema export operations
- [`src/tools/webapi-tools.ts`](src/tools/webapi-tools.ts) - WebAPI call generator operations
- [`src/tools/powerpages-webapi-tools.ts`](src/tools/powerpages-webapi-tools.ts) - PowerPages WebAPI call generator operations
- [`src/tools/powerpages-config-tools.ts`](src/tools/powerpages-config-tools.ts) - PowerPages configuration management operations

## Solution Management Best Practices

### Publisher Configuration

When creating publishers, follow these guidelines:

- **Unique Prefixes**: Use 2-8 character prefixes that identify your organization
- **Option Value Ranges**: Use non-overlapping ranges (e.g., 10000-19999 for one publisher, 20000-29999 for another)
- **Descriptive Names**: Use clear, professional names for publishers and solutions

### Solution Context Management

```typescript
// Check current context
await use_mcp_tool("dataverse", "get_solution_context", {});

// Switch to different solution
await use_mcp_tool("dataverse", "set_solution_context", {
  solutionUniqueName: "anothersolution"
});

// Clear context (removes persistence file)
await use_mcp_tool("dataverse", "clear_solution_context", {});
```

### Environment Promotion

1. **Development**: Create and test schema changes in dev environment with solution context
2. **Export**: Use Power Platform CLI or admin center to export solution
3. **Import**: Deploy solution to test/production environments
4. **Validation**: Verify all customizations use proper prefixes

### Git Integration

Commit `.dataverse-mcp`: it names the project's solution and publisher prefix and contains no secrets, environment URLs or timestamps. Nothing else the server writes lives in the repository: tokens and sign-ins in progress are kept in the user's token cache, and the last-used environment suggestion in `DATAVERSE_MCP_STATE_DIR`.

## Developer Notebook

### MCP Configuration Recommendations

This section provides real-world recommendations for configuring the Dataverse MCP server to accelerate development workflows.

#### Read-Only Tools for `alwaysAllow` Configuration

For faster development cycles, consider adding these read-only tools to your MCP server's `alwaysAllow` configuration. Since these tools only read data and don't make any changes to your Dataverse environment, they're safe to auto-approve and won't cause any side effects.

**Recommended `alwaysAllow` configuration:**

```json
{
  "mcpServers": {
    "dataverse": {
      "command": "cmd",
      "args": ["/c", "node", "C:\\path\\to\\dataverse-mcp\\build\\index.js"],
      "env": {
        "DATAVERSE_URL": "https://yourorg.crm.dynamics.com",
        "DATAVERSE_CLIENT_ID": "your-client-id",
        "DATAVERSE_CLIENT_SECRET": "your-client-secret",
        "DATAVERSE_TENANT_ID": "your-tenant-id"
      },
      "alwaysAllow": [
        "get_dataverse_table",
        "list_dataverse_tables",
        "get_dataverse_column",
        "list_dataverse_columns",
        "get_dataverse_relationship",
        "list_dataverse_relationships",
        "get_dataverse_optionset",
        "list_dataverse_optionsets",
        "get_dataverse_optionset_options",
        "get_dataverse_solution",
        "get_dataverse_publisher",
        "list_dataverse_solutions",
        "list_dataverse_publishers",
        "get_solution_context",
        "get_dataverse_role",
        "list_dataverse_roles",
        "get_role_privileges",
        "get_dataverse_team",
        "list_dataverse_teams",
        "get_team_members",
        "get_dataverse_businessunit",
        "list_dataverse_businessunits",
        "get_businessunit_hierarchy",
        "get_businessunit_users",
        "get_businessunit_teams",
        "export_solution_schema",
        "generate_mermaid_diagram",
        "generate_webapi_call",
        "generate_powerpages_webapi_call",
        "list_app_components"
      ],
      "timeout": 900
    }
  }
}
```

#### Benefits of This Configuration

**🚀 Accelerated Development:**
- No approval prompts for schema exploration
- Instant access to table and column information
- Quick solution and publisher lookups
- Immediate schema documentation generation

**🔒 Zero Risk:**
- All listed tools are read-only operations
- No data modification or schema changes
- Safe for production environment connections
- No side effects or unintended consequences

**📊 Enhanced Productivity:**
- Faster debugging and troubleshooting
- Instant schema validation and exploration
- Quick relationship and dependency analysis
- Seamless documentation generation workflow

#### Common Development Workflows

**Schema Exploration:**
```typescript
// These will execute immediately without approval prompts
await use_mcp_tool("dataverse", "list_dataverse_tables", { customOnly: true });
await use_mcp_tool("dataverse", "get_dataverse_table", { logicalName: "xyz_project" });
await use_mcp_tool("dataverse", "list_dataverse_columns", { entityLogicalName: "xyz_project" });
```

**Solution Analysis:**
```typescript
// Instant solution context and publisher information
await use_mcp_tool("dataverse", "get_solution_context", {});
await use_mcp_tool("dataverse", "list_dataverse_solutions", { includeManaged: false });
await use_mcp_tool("dataverse", "get_dataverse_publisher", { uniqueName: "xyzpublisher" });
```

**Documentation Generation:**
```typescript
// Generate schema documentation without approval delays
await use_mcp_tool("dataverse", "export_solution_schema", {
  outputPath: "current-schema.json"
});
await use_mcp_tool("dataverse", "generate_mermaid_diagram", {
  schemaPath: "current-schema.json",
  outputPath: "schema-diagram.mmd"
});
```

**WebAPI Code Generation:**
```typescript
// Generate API calls instantly for development
await use_mcp_tool("dataverse", "generate_webapi_call", {
  operation: "retrieveMultiple",
  entitySetName: "xyz_projects",
  select: ["xyz_name", "xyz_status"]
});
```

#### Developer Security Considerations

While these tools are read-only and safe, consider these security practices:

- **Environment Separation**: Use different MCP configurations for dev/test/prod environments
- **Credential Management**: Store sensitive credentials in secure environment variables
- **Access Monitoring**: Regularly review which tools are in `alwaysAllow` lists
- **Team Guidelines**: Establish team standards for MCP configuration management

#### Advanced Configuration Tips

**Selective Tool Enabling:**
If you prefer more granular control, start with the most commonly used read-only tools:

```json
"alwaysAllow": [
  "get_dataverse_table",
  "list_dataverse_tables",
  "get_dataverse_column",
  "list_dataverse_columns",
  "get_solution_context",
  "export_solution_schema"
]
```

This configuration approach significantly improves the developer experience while maintaining security through the separation of read-only and write operations.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## Changelog

For a detailed history of changes, new features, and bug fixes, see the [CHANGELOG.md](CHANGELOG.md) file.

### Recent Updates

- **v0.2.6**: Schema-aware WebAPI generator, @odata.bind normalization, and lookup auto-correction
- **v0.1.2**: Added comprehensive Security Role Management system with 13 new tools
- **v0.1.1**: Introduced Solution-Based Architecture with persistent context
- **v0.1.0**: Initial release with core table, column, relationship, and option set operations

The changelog follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) format and includes:
- **Added**: New features and capabilities
- **Changed**: Modifications to existing functionality
- **Fixed**: Bug fixes and corrections
- **Security**: Security-related updates

## Releasing

This project includes automated release scripts for maintainers:

### Creating a Release

```bash
# Patch release (0.1.0 -> 0.1.1)
npm run release

# Minor release (0.1.0 -> 0.2.0)
npm run release:minor

# Major release (0.1.0 -> 1.0.0)
npm run release:major
```

These scripts will:
1. Build the project
2. Bump the version in `package.json`
3. Create a git tag
4. Push the changes and tag to GitHub

### Automated GitHub Releases

When a tag is pushed to GitHub, the GitHub Actions workflow will automatically:
1. Build the project
2. Create release archives (`.tar.gz` and `.zip`)
3. Create a GitHub release with the archives attached
4. Include installation instructions in the release notes

### Manual Release Process

If you prefer to create releases manually:

1. Build the project: `npm run build`
2. Update version: `npm version [patch|minor|major]`
3. Push changes: `git push && git push --tags`
4. The GitHub Actions workflow will handle the rest



## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review Dataverse Web API documentation
3. Create an issue in the repository