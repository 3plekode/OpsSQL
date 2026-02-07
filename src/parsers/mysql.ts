
import { Table, Column, Constraint } from '../models';
import { SQLParser } from '../interfaces';

export class MysqlParser implements SQLParser {
    parse(sql: string): Table[] {
        const tables: Table[] = [];
        // MySQL uses backticks. 
        // CREATE TABLE `table_name`
        const createTableRegex = /CREATE\s+TABLE\s+(?:`([^`]+)`\.)?`([^`]+)`/gi;

        const matches = [...sql.matchAll(createTableRegex)];

        for (const match of matches) {
            if (match.index === undefined) continue;
            const schema = match[1] || '';
            const tableName = match[2];

            const startParenIndex = sql.indexOf('(', match.index + match[0].length);
            if (startParenIndex === -1) continue;

            let balance = 0;
            let endParenIndex = -1;
            for (let i = startParenIndex; i < sql.length; i++) {
                if (sql[i] === '(') balance++;
                else if (sql[i] === ')') balance--;
                if (balance === 0) { endParenIndex = i; break; }
            }
            if (endParenIndex === -1) continue;

            const innerContent = sql.substring(startParenIndex + 1, endParenIndex);
            const lines = this.splitByComma(innerContent);
            const columns: Column[] = [];
            const constraints: Constraint[] = [];

            for (const line of lines) {
                const cleanLine = line.replace(/\s+/g, ' ').trim();
                if (!cleanLine) continue;

                // Constraints
                if (cleanLine.toUpperCase().startsWith('PRIMARY KEY') || cleanLine.toUpperCase().startsWith('CONSTRAINT')) {
                    // Simplified constraint parsing
                    constraints.push({ name: 'CONSTRAINT', type: 'CHECK', definition: cleanLine });
                } else if (cleanLine.startsWith('`')) {
                    // Column `col` type ...
                    const closingQuote = cleanLine.indexOf('`', 1);
                    if (closingQuote > 1) {
                        const name = cleanLine.substring(1, closingQuote);
                        const rest = cleanLine.substring(closingQuote + 1).trim();
                        // MySQL types can be complex: INT(11), VARCHAR(255)
                        // For simplicity, take first word as type (or type(params))
                        const typeMatch = rest.match(/^([^\s]+)/);
                        const type = typeMatch ? typeMatch[1] : 'UNKNOWN';

                        const isNullable = !rest.toUpperCase().includes('NOT NULL');
                        const defaultMatch = rest.match(/DEFAULT\s+(.*?)(\s+(NOT\s+NULL|NULL|AUTO_INCREMENT)|$)/i);
                        let defaultVal = defaultMatch ? defaultMatch[1].trim() : undefined;

                        columns.push({ name, type, nullable: isNullable, default: defaultVal });
                    }
                }
            }
            tables.push({ schema, name: tableName, columns, constraints, raw: sql.substring(match.index, endParenIndex + 1) });
        }
        return tables;
    }

    private splitByComma(str: string): string[] {
        // Reuse same split logic
        const parts: string[] = [];
        let balance = 0;
        let current = '';
        for (const char of str) {
            if (char === '(') balance++;
            else if (char === ')') balance--;
            if (char === ',' && balance === 0) { parts.push(current); current = ''; } else { current += char; }
        }
        if (current) parts.push(current);
        return parts;
    }
}
