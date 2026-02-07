
import { Table, Column } from './parser';
import { DiffResult, ModifiedTable } from './comparison';

export function generateMigrationScript(diff: DiffResult, direction: 'source_to_target' | 'target_to_source'): string {
    const lines: string[] = [];
    const timestamp = new Date().toISOString();
    lines.push(`-- Migration Script Generated at ${timestamp}`);
    lines.push(`-- Direction: ${direction}`);

    if (direction === 'source_to_target') {
        // Apply Source (Prod) state TO Target (Test)
        if (diff.addedTables.length > 0) {
            lines.push(`-- Create tables missing in target`);
            for (const table of diff.addedTables) {
                lines.push(generateCreateTable(table));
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
                lines.push(generateAlterTable(mod, 'source_to_target'));
            }
        }

    } else {
        // Apply Target (Test) state TO Source (Prod)
        if (diff.addedTables.length > 0) {
            lines.push(`-- Drop tables not present in target`);
            for (const table of diff.addedTables) {
                lines.push(`DROP TABLE "${table.name}";`);
            }
        }

        if (diff.removedTables.length > 0) {
            lines.push(`-- Create tables missing in source`);
            for (const table of diff.removedTables) {
                lines.push(generateCreateTable(table));
            }
        }

        if (diff.modifiedTables.length > 0) {
            lines.push(`-- Alter modified tables`);
            for (const mod of diff.modifiedTables) {
                lines.push(generateAlterTable(mod, 'target_to_source'));
            }
        }
    }

    return lines.join('\n\n');
}

function generateCreateTable(table: Table): string {
    let ddl = table.raw;
    const escapedSchema = table.schema.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    ddl = ddl.replace(new RegExp(`"${escapedSchema}"\\.`, 'g'), '');
    return ddl.trim() + (ddl.trim().endsWith(';') ? '' : ';');
}

function generateAlterTable(mod: ModifiedTable, direction: 'source_to_target' | 'target_to_source'): string {
    const lines: string[] = [];
    const tableName = mod.tableName;

    if (direction === 'source_to_target') {
        // Add new columns
        for (const col of mod.addedColumns) {
            lines.push(generateAddColumn(tableName, col));
        }

        // Drop removed columns
        for (const col of mod.removedColumns) {
            lines.push(`ALTER TABLE "${tableName}" DROP COLUMN "${col.name}";`);
        }

        // Modify changed columns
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
        // Target to Source
        // Added (start) -> Drop
        for (const col of mod.addedColumns) {
            lines.push(`ALTER TABLE "${tableName}" DROP COLUMN "${col.name}";`);
        }

        // Removed (start) -> Add back
        for (const col of mod.removedColumns) {
            lines.push(generateAddColumn(tableName, col));
        }

        // Modified -> Revert
        for (const m of mod.modifiedColumns) {
            const col = m.oldDefinition; // Use the OLD definition to revert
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

function generateAddColumn(tableName: string, col: Column): string {
    let def = `ALTER TABLE "${tableName}" ADD "${col.name}" ${col.type}`;
    if (col.default) def += ` DEFAULT ${col.default}`;
    if (!col.nullable) def += ` NOT NULL`;
    return def + ';';
}
