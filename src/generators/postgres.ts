
import { DiffResult } from '../models';
import { SQLGenerator } from '../interfaces';

export class PostgresGenerator implements SQLGenerator {
    generateMigrationScript(diff: DiffResult, direction: 'source_to_target' | 'target_to_source'): string {
        const statements: string[] = [];

        // Assuming diff is always calculated as Source vs Target
        // If direction is source_to_target:
        //   addedTables in diff (exist in Source, not Target) -> CREATE TABLE
        //   removedTables (exist in Target, not Source) -> DROP TABLE
        //   modified -> ALTER

        // If direction is target_to_source:
        //   addedTables (Source has it, Target doesn't) -> DROP TABLE (to match Source state? No wait)
        //   Let's clarify:
        //   compare(A, B) -> added: in A not B.
        //   source_to_target (make B look like A):
        //     create tables in 'added'
        //     drop tables in 'removed' (in B not A)

        //   target_to_source (make A look like B):
        //     This is confusing naming. Let's assume standard "Migrate DB to match Code"
        //     If direction is 'apply_changes_to_target':
        //       Create added, Drop removed.

        if (direction === 'source_to_target') {
            // Create tables that are in Source but not Target
            for (const table of diff.addedTables) {
                statements.push(table.raw + ';');
            }

            // Drop tables that are in Target but not Source
            for (const table of diff.removedTables) {
                statements.push(`DROP TABLE IF EXISTS "${table.schema}"."${table.name}";`);
            }

            // Modifications
            for (const mod of diff.modifiedTables) {
                const alters: string[] = [];
                const tableName = `"${mod.tableName}"`; // Schema? Assuming public or in name

                for (const col of mod.addedColumns) {
                    let def = `ADD COLUMN "${col.name}" ${col.type}`;
                    if (!col.nullable) def += ' NOT NULL';
                    if (col.default) def += ` DEFAULT ${col.default}`;
                    alters.push(def);
                }

                for (const col of mod.removedColumns) {
                    alters.push(`DROP COLUMN "${col.name}"`);
                }

                for (const change of mod.modifiedColumns) {
                    const col = change.newDefinition;
                    const oldCol = change.oldDefinition;

                    // Postgres ALTER COLUMN syntax is granular
                    if (col.type !== oldCol.type) {
                        // USING clause might be needed, but omitting for now
                        alters.push(`ALTER COLUMN "${col.name}" TYPE ${col.type}`);
                    }

                    if (col.nullable !== oldCol.nullable) {
                        if (col.nullable) {
                            alters.push(`ALTER COLUMN "${col.name}" DROP NOT NULL`);
                        } else {
                            alters.push(`ALTER COLUMN "${col.name}" SET NOT NULL`);
                        }
                    }

                    const d1 = (col.default || '').replace(/^'|'$/g, "");
                    const d2 = (oldCol.default || '').replace(/^'|'$/g, "");

                    if (d1 !== d2) {
                        if (!col.default) {
                            alters.push(`ALTER COLUMN "${col.name}" DROP DEFAULT`);
                        } else {
                            alters.push(`ALTER COLUMN "${col.name}" SET DEFAULT ${col.default}`);
                        }
                    }
                }

                if (alters.length > 0) {
                    statements.push(`ALTER TABLE ${tableName} \n    ${alters.join(',\n    ')};`);
                }
            }
        } else {
            // target_to_source implies making Source look like Target? 
            // Or making DB (Target) go back to previous state (Source was previous)?
            // Usually 'undo'.

            // If we went A -> B. Diff says what A has that B doesn't.
            // If we want A -> B (apply diff): Create A-extras.
            // If we want B -> A (revert B to A? No, usually B is new state).

            // Let's stick to simple logic:
            // addedTables = A has, B doesn't.
            // target_to_source = Remove those tables from A ?? 
            // Actually, if we want to make 'Source' look like 'Target':
            //   We need to ADD what is in 'removedTables' (since B has them)
            //   We need to DROP what is in 'addedTables' (since B doesn't have them)

            for (const table of diff.removedTables) {
                statements.push(table.raw + ';');
            }
            for (const table of diff.addedTables) {
                // Schema missing in table object if not parsed carefully, but let's try
                statements.push(`DROP TABLE IF EXISTS "${table.schema}"."${table.name}";`);
            }
            // ... implementation for columns would be inverse
            statements.push('-- Inverse migration not fully implemented for modifications in this demo');
        }

        return statements.join('\n\n');
    }
}
