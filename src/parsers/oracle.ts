
import { Table, Column, Constraint } from '../models';
import { SQLParser } from '../interfaces';

export class OracleParser implements SQLParser {
    parse(sql: string): Table[] {
        const tables: Table[] = [];

        // Use a regex to find CREATE TABLE statements globally
        const createTableRegex = /CREATE\s+TABLE\s+(?:"([^"]+)"\.)?"([^"]+)"/gi;
        let match;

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

                if (balance === 0) {
                    endParenIndex = i;
                    break;
                }
            }

            if (endParenIndex === -1) continue;

            const innerContent = sql.substring(startParenIndex + 1, endParenIndex);
            const lines = this.splitByComma(innerContent);

            const columns: Column[] = [];
            const constraints: Constraint[] = [];

            for (const line of lines) {
                // Normalize spaces for regex matching
                const cleanLine = line.replace(/\s+/g, ' ').trim();
                if (!cleanLine) continue;

                if (cleanLine.toUpperCase().startsWith('CONSTRAINT')) {
                    // CONSTRAINT "NAME" TYPE ...
                    let type: Constraint['type'] = 'CHECK';
                    if (cleanLine.toUpperCase().includes(' PRIMARY KEY')) type = 'PRIMARY KEY';
                    else if (cleanLine.toUpperCase().includes(' FOREIGN KEY')) type = 'FOREIGN KEY';
                    else if (cleanLine.toUpperCase().includes(' UNIQUE')) type = 'UNIQUE';

                    // Extract name
                    const nameMatch = cleanLine.match(/CONSTRAINT\s+"([^"]+)"/i);
                    const name = nameMatch ? nameMatch[1] : `SYS_${Math.random().toString(36).substring(7)}`;

                    constraints.push({ name, type, definition: cleanLine });
                } else {
                    // Column
                    if (cleanLine.startsWith('"')) {
                        const closingQuote = cleanLine.indexOf('"', 1);
                        if (closingQuote > 1) {
                            const name = cleanLine.substring(1, closingQuote);
                            let rest = cleanLine.substring(closingQuote + 1).trim();

                            let typeEnd = rest.length;
                            const keywords = [' GENERATED', ' DEFAULT', ' NOT NULL', ' NULL', ' ENABLE', ' DISABLE'];

                            for (const kw of keywords) {
                                const idx = rest.toUpperCase().indexOf(kw);
                                if (idx !== -1 && idx < typeEnd) {
                                    typeEnd = idx;
                                }
                            }

                            const type = rest.substring(0, typeEnd).trim();
                            const attributes = rest.substring(typeEnd);

                            const isNullable = !attributes.toUpperCase().includes(' NOT NULL');
                            const defaultMatch = attributes.match(/DEFAULT\s+(.*?)(\s+(NOT\s+NULL|NULL|ENABLE|DISABLE)|$)/i);
                            let defaultVal: string | undefined = undefined;
                            if (defaultMatch) {
                                defaultVal = defaultMatch[1].trim();
                            }

                            columns.push({ name, type, nullable: isNullable, default: defaultVal });
                        }
                    }
                }
            }

            tables.push({ schema, name: tableName, columns, constraints, raw: sql.substring(match.index, endParenIndex + 1) });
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
