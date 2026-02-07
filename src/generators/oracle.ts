
import { DiffResult, Table, ModifiedTable, Column } from '../models';
import { SQLGenerator } from '../interfaces';

export class OracleGenerator implements SQLGenerator {
    generateMigrationScript(diff: DiffResult, direction: 'source_to_target' | 'target_to_source'): string {
        const lines: string[] = [];
        const timestamp = new Date().toISOString();
        lines.push(`-- Migration Script Generated at ${timestamp}`);
        lines.push(`-- Direction: ${direction}`);
        lines.push(`-- Dialect: Oracle`);

        if (direction === 'source_to_target') {
            if (diff.addedTables.length > 0) {
                lines.push(`-- Create tables missing in target`);
                for (const table of diff.addedTables) {
                    lines.push(this.generateCreateTable(table));
                }
            }

            if (diff.removedTables.length > 0) {
                lines.push(`-- Drop tables not present in source`);
                for (const table of diff.removedTables) {
                    lines.push(`DROP TABLE "${table.name}";`);
                }
            }

            if (diff.modifiedTables.length > 0) {
                lines.push(`-- Alter modified tables`);
                for (const mod of diff.modifiedTables) {
                    lines.push(this.generateAlterTable(mod, 'source_to_target'));
                }
            }

        } else {
            if (diff.addedTables.length > 0) {
                lines.push(`-- Drop tables not present in target`);
                for (const table of diff.addedTables) {
                    lines.push(`DROP TABLE "${table.name}";`);
                }
            }

            if (diff.removedTables.length > 0) {
                lines.push(`-- Create tables missing in source`);
                for (const table of diff.removedTables) {
                    lines.push(this.generateCreateTable(table));
                }
            }

            if (diff.modifiedTables.length > 0) {
                lines.push(`-- Alter modified tables`);
                for (const mod of diff.modifiedTables) {
                    lines.push(this.generateAlterTable(mod, 'target_to_source'));
                }
            }
        }

        return lines.join('\n\n');
    }

    private generateCreateTable(table: Table): string {
        let ddl = table.raw;
        const escapedSchema = table.schema.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        ddl = ddl.replace(new RegExp(`"${escapedSchema}"\\.`, 'g'), '');
        return ddl.trim() + (ddl.trim().endsWith(';') ? '' : ';');
    }

    private generateAlterTable(mod: ModifiedTable, direction: 'source_to_target' | 'target_to_source'): string {
        const lines: string[] = [];
        const tableName = mod.tableName;

        if (direction === 'source_to_target') {
            for (const col of mod.addedColumns) {
                lines.push(this.generateAddColumn(tableName, col));
            }
            for (const col of mod.removedColumns) {
                lines.push(`ALTER TABLE "${tableName}" DROP COLUMN "${col.name}";`);
            }
            for (const m of mod.modifiedColumns) {
                const col = m.newDefinition;
                let def = `ALTER TABLE "${tableName}" MODIFY ("${col.name}" ${col.type}`;
                if (col.default) def += ` DEFAULT ${col.default}`;
                if (!col.nullable) def += ` NOT NULL`;
                else def += ` NULL`;
                def += `)`;
                lines.push(`-- Change: ${m.changes.join(', ')}`);
                lines.push(def + ';');
            }
        } else {
            for (const col of mod.addedColumns) {
                lines.push(`ALTER TABLE "${tableName}" DROP COLUMN "${col.name}";`);
            }
            for (const col of mod.removedColumns) {
                lines.push(this.generateAddColumn(tableName, col));
            }
            for (const m of mod.modifiedColumns) {
                const col = m.oldDefinition;
                let def = `ALTER TABLE "${tableName}" MODIFY ("${col.name}" ${col.type}`;
                if (col.default) def += ` DEFAULT ${col.default}`;
                if (!col.nullable) def += ` NOT NULL`;
                else def += ` NULL`;
                def += `)`;
                lines.push(`-- Reverting change: ${m.changes.join(', ')}`);
                lines.push(def + ';');
            }
        }

        return lines.join('\n');
    }

    private generateAddColumn(tableName: string, col: Column): string {
        let def = `ALTER TABLE "${tableName}" ADD "${col.name}" ${col.type}`;
        if (col.default) def += ` DEFAULT ${col.default}`;
        if (!col.nullable) def += ` NOT NULL`;
        return def + ';';
    }
}
