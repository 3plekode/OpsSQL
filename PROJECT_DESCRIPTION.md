# Database Schema Dictionary & Migration Tool

## Overview
This cross-platform implementation is a powerful Command Line Interface (CLI) tool designed to simplify database schema management. It enables developers and DBAs to compare SQL schema dumps (DDL) from different environments (e.g., Production vs. Testing) and automatically generate precise migration scripts to synchronize them.

Built with **TypeScript** and **Node.js**, the tool offers a robust solution for tracking schema evolution without requiring a live database connection for comparison—it works directly with SQL file exports.

## Key Features

### 🚀 Multi-Dialect Support
Seamlessly handles schema parsing and generation for major database systems:
- **Oracle Database**: Full support for complex `CREATE TABLE` syntax, including specialized types.
- **MySQL**: Handles backtick quoting, `AUTO_INCREMENT`, and MySQL-specific data types.
- **PostgreSQL**: Supports schema-qualified tables (`"schema"."table"`), `SERIAL` types, and standard SQL constraints.

### 🔍 Intelligent Schema Comparison
- **Granular Diffing**: Detects added/removed tables, column modifications, type changes, and nullability/default value updates.
- **Noise Reduction**: Intelligent filtering options (e.g., `--exclude`) to ignore irrelevant tables like logs or temporary structures.
- **Robust Parsing**: Advanced regex-based parsers strip comments and handle nested checks to ensure accuracy even with complex DDL.

### 🛠 Automated Migration Generation
- **Bi-Directional Sync**: Generate scripts to promote changes from *Testing to Production* OR revert *Production to Testing*.
- **Safe DDL Generation**: Produces ready-to-execute SQL scripts (`ALTER TABLE`, `CREATE`, `DROP`) tailored to the specific dialect's syntax.

### 📊 History & auditing
- **SQLite Backend**: Every comparison run is logged uniquely in a local SQLite database (`diffs.sqlite`).
- **Audit Trail**: Track how schemas have drifted over time and review past generated diffs.

## How It Works

1.  **Input**: Provide two SQL dump files (Source and Target/Testing).
2.  **Compare**: The tool parses both files into an internal object model types.
3.  **Diff**: It computes a structured difference tree (Tables Added, Removed, Modified).
4.  **Generate**: It outputs:
    - A migration `.sql` file to resolve the differences.
    - A record in the local history database.

## Quick Start

```bash
# Compare Production schema against Testing schema (Oracle default)
npm start -- compare --production production.sql --testing testing.sql

# Generate migration for Postgres
npm start -- compare -p prod.sql -t test.sql --dialect postgres --output migrate_pg.sql

# Exclude specific tables
npm start -- compare ... --exclude LOGS_TABLE TEMP_DATA
```
