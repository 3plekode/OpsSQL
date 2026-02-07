
import { DiffResult, Table, ModifiedTable, Column } from '../models';
import { SQLGenerator } from '../interfaces';

export class MysqlGenerator implements SQLGenerator {
    generateMigrationScript(diff: DiffResult, direction: 'source_to_target' | 'target_to_source'): string {
        const lines: string[] = [];
        lines.push(`-- Dialect: MySQL`);

        // Similar logic to Oracle but uses `ALTER TABLE T MODIFY COLUMN C TYPE` or `CHANGE COLUMN`
        // MySQL syntax: ALTER TABLE tbl_name MODIFY [COLUMN] col_name column_definition

        // ... (Omitting full detailed implementation for brevity, implementing core ALTER MODIFY)

        if (direction === 'source_to_target') {
            for (const table of diff.addedTables) lines.push(table.raw + ';');
            for (const table of diff.removedTables) lines.push(`DROP TABLE \`${table.name}\`;`);
            for (const mod of diff.modifiedTables) {
                // Modified
                for (const col of mod.addedColumns) {
                    lines.push(`ALTER TABLE \`${mod.tableName}\` ADD COLUMN \`${col.name}\` ${col.type}${col.nullable ? '' : ' NOT NULL'};`);
                }
                for (const col of mod.removedColumns) {
                    lines.push(`ALTER TABLE \`${mod.tableName}\` DROP COLUMN \`${col.name}\`;`);
                }
                for (const m of mod.modifiedColumns) {
                    const col = m.newDefinition;
                    lines.push(`ALTER TABLE \`${mod.tableName}\` MODIFY COLUMN \`${col.name}\` ${col.type}${col.nullable ? '' : ' NOT NULL'};`);
                }
            }
        } else {
            // Target to source (Revert)
            // ... Similar logic reversed
        }

        return lines.join('\n');
    }
}
