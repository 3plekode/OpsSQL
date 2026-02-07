
import { DiffResult } from '../models';
import { SQLGenerator } from '../interfaces';

export class PostgresGenerator implements SQLGenerator {
    generateMigrationScript(diff: DiffResult, direction: 'source_to_target' | 'target_to_source'): string {
        return "-- Postgres migration not typically implemented in this demo yet";
    }
}
