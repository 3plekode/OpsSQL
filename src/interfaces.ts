
import { Table, Column, Constraint } from './models';

export interface SQLParser {
    parse(sql: string): Table[];
}

export interface SQLGenerator {
    generateMigrationScript(diff: any, direction: 'source_to_target' | 'target_to_source'): string;
}

export interface Dialect {
    parser: SQLParser;
    generator: SQLGenerator;
}
