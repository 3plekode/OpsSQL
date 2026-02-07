
export interface Column {
    name: string;
    type: string;
    nullable: boolean;
    default?: string;
}

export interface Constraint {
    name: string;
    type: 'PRIMARY KEY' | 'FOREIGN KEY' | 'UNIQUE' | 'CHECK';
    definition: string;
}

export interface Table {
    schema: string;
    name: string;
    columns: Column[];
    constraints: Constraint[];
    raw: string;
}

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
