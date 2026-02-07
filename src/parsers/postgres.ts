
import { Table, Column, Constraint } from '../models';
import { SQLParser } from '../interfaces';

export class PostgresParser implements SQLParser {
    parse(sql: string): Table[] {
        const tables: Table[] = [];
        // Postgres uses double quotes "table", but standard SQL also allows unquoted if lowercase.
        // We'll focus on the explicit "schema"."table" or "table" format often standard in dumps.
        // Regex to capture: CREATE TABLE [IF NOT EXISTS] ["schema".]"table" (
        const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:(?:"([^"]+)"|([a-zA-Z0-9_]+))\.)?(?:"([^"]+)"|([a-zA-Z0-9_]+))\s*\(/gi;

        const matches = [...sql.matchAll(createTableRegex)];

        for (const match of matches) {
            if (match.index === undefined) continue;

            const schema = match[1] || match[2] || 'public';
            const tableName = match[3] || match[4];

            // Find matching closing parenthesis
            const startParenIndex = match.index + match[0].length - 1;
            // match[0] includes '(', so -1 to get its index? No, we want the index OF the '('
            // Actually regex ends with '(', so match.index + match[0].length - 1 IS the index of '('

            let balance = 0;
            let endParenIndex = -1;

            for (let i = startParenIndex; i < sql.length; i++) {
                if (sql[i] === '(') balance++;
                else if (sql[i] === ')') balance--;

                if (balance === 0) {
                    endParenIndex = i;
                    break;
                }
            }

            if (endParenIndex === -1) continue;

            let innerContent = sql.substring(startParenIndex + 1, endParenIndex);

            // Remove block comments /* ... */
            innerContent = innerContent.replace(/\/\*[\s\S]*?\*\//g, '');
            // Remove line comments -- ...
            innerContent = innerContent.replace(/--.*$/gm, '');

            // Split by comma, respecting nested parentheses (e.g. DECIMAL(10,2))
            const lines = this.splitByComma(innerContent);

            const columns: Column[] = [];
            const constraints: Constraint[] = [];

            for (const line of lines) {
                const cleanLine = line.trim();
                if (!cleanLine) continue;

                const upperLine = cleanLine.toUpperCase();

                // Check for constraints first
                if (upperLine.startsWith('CONSTRAINT') || upperLine.startsWith('PRIMARY KEY') || upperLine.startsWith('FOREIGN KEY') || upperLine.startsWith('UNIQUE') || upperLine.startsWith('CHECK')) {
                    let name = 'UNKNOWN';
                    let type: Constraint['type'] = 'CHECK';

                    if (upperLine.startsWith('CONSTRAINT')) {
                        const parts = cleanLine.split(/\s+/);
                        // CONSTRAINT "name" TYPE ...
                        if (parts.length > 2) {
                            name = parts[1].replace(/"/g, '');
                        }
                    }

                    if (upperLine.includes('PRIMARY KEY')) type = 'PRIMARY KEY';
                    else if (upperLine.includes('FOREIGN KEY')) type = 'FOREIGN KEY';
                    else if (upperLine.includes('UNIQUE')) type = 'UNIQUE';

                    constraints.push({ name, type, definition: cleanLine });
                } else {
                    // Assume it's a column definition
                    // "col_name" type [constraints]
                    // or col_name type [constraints]

                    // Simple regex to extract name and the rest
                    const colMatch = cleanLine.match(/^(?:"([^"]+)"|([a-zA-Z0-9_]+))\s+(.*)$/);
                    if (colMatch) {
                        const name = colMatch[1] || colMatch[2];
                        const rest = colMatch[3];

                        // Parse type - take first word, or word(args)
                        // e.g. VARCHAR(255) NOT NULL, INTEGER DEFAULT 0
                        const typeMatch = rest.match(/^([a-zA-Z0-9_]+(?:\[\])?(?:\([^)]+\))?)/);
                        const type = typeMatch ? typeMatch[1] : 'UNKNOWN';

                        const isNullable = !rest.toUpperCase().includes('NOT NULL');

                        // Default value
                        // Look for DEFAULT ... until next keyword or end
                        const defaultMatch = rest.match(/DEFAULT\s+(.*?)(\s+(?:NOT\s+NULL|NULL|PRIMARY\s+KEY|UNIQUE)|$)/i);
                        let defaultVal = undefined;
                        if (defaultMatch) {
                            defaultVal = defaultMatch[1].trim();
                        }

                        columns.push({ name, type, nullable: isNullable, default: defaultVal });
                    }
                }
            }

            tables.push({
                schema,
                name: tableName,
                columns,
                constraints,
                raw: sql.substring(match.index, endParenIndex + 1) // +1 to include )
            });
        }

        return tables;
    }

    private splitByComma(str: string): string[] {
        const parts: string[] = [];
        let balance = 0;
        let current = '';
        for (const char of str) {
            if (char === '(') balance++;
            else if (char === ')') balance--;

            if (char === ',' && balance === 0) {
                parts.push(current);
                current = '';
            } else {
                current += char;
            }
        }
        if (current) parts.push(current);
        return parts;
    }
}
