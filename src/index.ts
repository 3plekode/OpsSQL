
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import fs from 'fs';
import path from 'path';
import { parseSQL } from './parser';
import { compareSchemas } from './comparison';
import { DiffStorage } from './storage';
import { generateMigrationScript } from './generator';

interface Arguments {
    production: string;
    testing: string;
    direction: string;
    output: string;
    db: string;
    exclude?: string[];
}

yargs(hideBin(process.argv))
    .command<Arguments>('compare', 'Compare two SQL files', (yargs) => {
        return yargs
            .option('production', { type: 'string', demandOption: true, alias: 'p', describe: 'Path to production SQL file' })
            .option('testing', { type: 'string', demandOption: true, alias: 't', describe: 'Path to testing SQL file' })
            .option('direction', { type: 'string', choices: ['prod-to-test', 'test-to-prod'], default: 'prod-to-test', describe: 'Migration direction' })
            .option('output', { type: 'string', default: 'migration.sql', alias: 'o', describe: 'Output SQL file' })
            .option('db', { type: 'string', default: 'diffs.sqlite', describe: 'SQLite database path' })
            .option('exclude', { type: 'array', default: [], alias: 'e', describe: 'Exclude tables containing these words' });
    }, async (argv) => {
        try {
            console.log(`Reading files...`);
            const prodSql = fs.readFileSync(argv.production, 'utf-8');
            const testSql = fs.readFileSync(argv.testing, 'utf-8');

            console.log(`Parsing SQL...`);
            const prodTables = parseSQL(prodSql);
            const testTables = parseSQL(testSql);

            console.log(`Comparing schemas...`);
            // Treat Prod as Source, Test as Target generally for comparison logic "Source vs Target"
            // But if direction is test-to-prod, maybe we should swap?
            // Let's stick to Source=Prod, Target=Test and input "direction" controls the Generator.

            const excludes = (argv.exclude || []).map(String);
            const diff = compareSchemas(prodTables, testTables, excludes);

            console.log(`Saving diffs to SQLite...`);
            const storage = new DiffStorage(argv.db);
            await storage.saveDiff(argv.production, argv.testing, diff);
            storage.close();

            console.log(`Generating migration script (${argv.direction})...`);
            const directionArg = argv.direction === 'prod-to-test' ? 'source_to_target' : 'target_to_source';
            const sql = generateMigrationScript(diff, directionArg);

            fs.writeFileSync(argv.output, sql);
            console.log(`Success! Migration script written to ${argv.output}`);

        } catch (error) {
            console.error('Error:', error);
            process.exit(1);
        }
    })
    .help()
    .parse();
