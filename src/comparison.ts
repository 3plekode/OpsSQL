
import { Table, Column, Constraint } from './parser';

export interface DiffResult {
    addedTables: Table[];
    removedTables: Table[];
    modifiedTables: ModifiedTable[];
}

export interface ModifiedTable {
    tableName: string;
    addedColumns: Column[];
    removedColumns: Column[];
    modifiedColumns: { column: string; changes: string[]; newDefinition: Column; oldDefinition: Column }[];
}

export function compareSchemas(sourceTables: Table[], targetTables: Table[], excludePatterns: string[] = []): DiffResult {
    const addedTables: Table[] = [];
    const removedTables: Table[] = [];
    const modifiedTables: ModifiedTable[] = [];

    // Filter tables based on exclude patterns
    const filterFn = (t: Table) => !excludePatterns.some(pattern => t.name.includes(pattern));
    const filteredSource = sourceTables.filter(filterFn);
    const filteredTarget = targetTables.filter(filterFn);

    const sourceMap = new Map(filteredSource.map(t => [t.name, t]));
    const targetMap = new Map(filteredTarget.map(t => [t.name, t]));

    for (const [name, table] of sourceMap) {
        if (!targetMap.has(name)) {
            addedTables.push(table);
        } else {
            const targetTable = targetMap.get(name)!;
            const diff = compareTable(table, targetTable);
            if (diff) modifiedTables.push(diff);
        }
    }

    for (const [name, table] of targetMap) {
        if (!sourceMap.has(name)) {
            removedTables.push(table);
        }
    }

    return { addedTables, removedTables, modifiedTables };
}

function compareTable(source: Table, target: Table): ModifiedTable | null {
    const addedColumns: Column[] = [];
    const removedColumns: Column[] = [];
    const modifiedColumns: { column: string; changes: string[]; newDefinition: Column; oldDefinition: Column }[] = [];

    const sourceCols = new Map(source.columns.map(c => [c.name, c]));
    const targetCols = new Map(target.columns.map(c => [c.name, c]));

    for (const [name, col] of sourceCols) {
        if (!targetCols.has(name)) {
            addedColumns.push(col);
        } else {
            const targetCol = targetCols.get(name)!;
            const changes: string[] = [];

            if (col.type !== targetCol.type) {
                changes.push(`Type changed from ${targetCol.type} to ${col.type}`);
            }
            if (col.nullable !== targetCol.nullable) {
                changes.push(`Nullable changed from ${targetCol.nullable} to ${col.nullable}`);
            }
            // Normalize defaults: removes single quotes
            const d1 = (col.default || '').replace(/^'|'$/g, "");
            const d2 = (targetCol.default || '').replace(/^'|'$/g, "");

            // Be careful with undefined vs empty string vs 'NULL'
            if (d1 !== d2) {
                // Check if both are functionally empty
                if (!d1 && !d2) { }
                else {
                    changes.push(`Default changed from ${targetCol.default} to ${col.default}`);
                }
            }

            if (changes.length > 0) {
                modifiedColumns.push({ column: name, changes, newDefinition: col, oldDefinition: targetCol });
            }
        }
    }

    for (const [name, col] of targetCols) {
        if (!sourceCols.has(name)) {
            removedColumns.push(col);
        }
    }

    if (addedColumns.length === 0 && removedColumns.length === 0 && modifiedColumns.length === 0) {
        return null;
    }

    return {
        tableName: source.name,
        addedColumns,
        removedColumns,
        modifiedColumns
    };
}
