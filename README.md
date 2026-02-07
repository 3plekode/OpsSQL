# Oracle SQL Comparison and Migration Tool Walkthrough

This tool allows you to compares two Oracle SQL DDL files, identifying differences in tables and columns, storing these differences in a SQLite database, and generating SQL migration scripts (ALTER statements) to synchronize the schemas in either direction.

## Overview

- **Language:** TypeScript (Node.js)
- **Database:** SQLite (for storing diff history)
- **Input:** Two SQL files (e.g., `production.sql` and `testing.sql`)
- **Output:** Migration SQL script (`.sql`) and SQLite database entries (`.sqlite`)

## Project Structure

- `src/parser.ts`: Parses Oracle `CREATE TABLE` statements into structured objects.
- `src/comparison.ts`: Compares two sets of tables to find added/removed tables and modified columns.
- `src/storage.ts`: Stores the difference results in a SQLite database.
- `src/generator.ts`: Generates the migration SQL script based on the differences and desired direction.
- `src/index.ts`: The main CLI entry point.

## How to Run

1.  **Install Dependencies:**
    ```bash
    npm install
    ```

2.  **Run Comparison (Production to Testing):**
    This generates a script to make the *Testing* environment match *Production*.
    ```bash
    npx ts-node src/index.ts compare --production sample/production.sql --testing sample/testing.sql --direction prod-to-test --output migration_prod_to_test.sql
    ```

3.  **Run Comparison (Testing to Production):**
    This generates a script to make the *Production* environment match *Testing*.
    ```bash
    npx ts-node src/index.ts compare --production sample/production.sql --testing sample/testing.sql --direction test-to-prod --output migration_test_to_prod.sql
    ```

4.  **Exclude Tables:**
    You can exclude tables that contain certain words using the `--exclude` (or `-e`) option.
    ```

4.  **Exclude Tables:**
    You can exclude tables that contain certain words using the `--exclude` (or `-e`) option.
    ```bash
    npx ts-node src/index.ts compare ... --exclude TEMP LOGS
    ```

5.  **Specify Dialect:**
    Use `--dialect` to switch between supported databases (default: `oracle`).
    ```bash
    npx ts-node src/index.ts compare ... --dialect mysql
    ```

## Verification Results

We verified the tool using the provided sample files.

### 1. Production to Testing (`migration_prod_to_test.sql`)
- **Expected Behavior:**
    - Drop `TEMP_TXN_ID` (exists in Testing, not Production).
    - Modify `PUBLIC_HOLIDAYS.DATE_` from `DATE` (Testing) to `VARCHAR2` (Production).
- **Actual Output:**
    ```sql
    -- Drop tables not present in source
    DROP TABLE "TEMP_TXN_ID";

    -- Alter modified tables
    -- Change: Type changed from DATE to VARCHAR2(200 CHAR)
    ALTER TABLE "PUBLIC_HOLIDAYS" MODIFY ("DATE_" VARCHAR2(200 CHAR) NOT NULL);
    ```

### 2. Testing to Production (`migration_test_to_prod.sql`)
- **Expected Behavior:**
    - Create `TEMP_TXN_ID` (exists in Testing).
    - Revert `PUBLIC_HOLIDAYS.DATE_` to `DATE`.
- **Actual Output:**
    ```sql
    -- Create tables missing in source
    CREATE TABLE "TEMP_TXN_ID" 
       (	"ID" NUMBER(10,0) NOT NULL ENABLE
       );

    -- Alter modified tables
    -- Reverting change: Type changed from DATE to VARCHAR2(200 CHAR)
    ALTER TABLE "PUBLIC_HOLIDAYS" MODIFY ("DATE_" DATE NOT NULL);
    ```

## SQLite Storage

The tool automatically saves every run's differences into `diffs.sqlite`. You can query this database to see the history of comparisons.

**Schema:**
- `diff_runs`: Stores timestamp and file paths.
- `diff_items`: Stores specific differences (TABLE_ADDED, TABLE_REMOVED, TABLE_MODIFIED) and JSON details.

## Limitations

- **Complex Constraints:** The tool currently focuses on Tables and Columns. Complex constraints (FKs, Checks) are parsed but deeper comparison logic is not fully implemented.
- **Data Migration:** This is a Schema (DDL) tool only. It does not migrate data.
- **Identity Sequences:** Differences in Identity sequence start values are ignored to prevent unnecessary noise.
