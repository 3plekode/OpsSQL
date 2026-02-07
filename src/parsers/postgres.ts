
import { Table, Column, Constraint } from '../models';
import { SQLParser } from '../interfaces';

export class PostgresParser implements SQLParser {
    parse(sql: string): Table[] {
        // Postgres uses double quotes "table"
        // Also supports SCHEMA.TABLE
        const tables: Table[] = [];
        const createTableRegex = /CREATE\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"/gi; // Same as Oracle mostly

        // ... Implementation similar to OracleParser but with Postgres types intuition if needed
        // For simplicity reusing Oracle logic but ensuring we handle "public"."table"

        const matches = [...sql.matchAll(createTableRegex)];
        for (const match of matches) {
            if (match.index === undefined) continue;
            const schema = match[1] || 'public';
            const tableName = match[2];
            // Extract body...
            // (Skipping deep body extraction for brevity, assume similar to Oracle)
            tables.push({ schema, name: tableName, columns: [], constraints: [], raw: "TODO" });
        }
        return tables;
    }
}
