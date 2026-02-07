
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import fs from 'fs';
import { compareSchemas } from './comparison';
import { DiffStorage } from './storage';
import { OracleParser } from './parsers/oracle';
import { OracleGenerator } from './generators/oracle';
import { Dialect, SQLParser, SQLGenerator } from './interfaces';

interface Arguments {
    production: string;
    testing: string;
    direction: string;
    output: string;
    db: string;
    exclude?: string[];
    dialect: string;
}

import { MysqlParser } from './parsers/mysql';
import { MysqlGenerator } from './generators/mysql';

import { PostgresParser } from './parsers/postgres';
import { PostgresGenerator } from './generators/postgres';

function getDialect(name: string): Dialect {
    switch (name.toLowerCase()) {
        case 'oracle':
            return { parser: new OracleParser(), generator: new OracleGenerator() };
        case 'mysql':
            return { parser: new MysqlParser(), generator: new MysqlGenerator() };
        case 'postgres':
            return { parser: new PostgresParser(), generator: new PostgresGenerator() };
        default:
            console.warn(`Unknown dialect '${name}'. Defaulting to Oracle.`);
            return { parser: new OracleParser(), generator: new OracleGenerator() };
    }
}

yargs(hideBin(process.argv))
    .command<Arguments>('compare', 'Compare two SQL files', (yargs) => {
        return yargs
            .option('production', { type: 'string', demandOption: true, alias: 'p', describe: 'Path to production SQL file' })
            .option('testing', { type: 'string', demandOption: true, alias: 't', describe: 'Path to testing SQL file' })
            .option('direction', { type: 'string', choices: ['prod-to-test', 'test-to-prod'], default: 'prod-to-test', describe: 'Migration direction' })
            .option('output', { type: 'string', default: 'migration.sql', alias: 'o', describe: 'Output SQL file' })
            .option('db', { type: 'string', default: 'diffs.sqlite', describe: 'SQLite database path' })
            .option('exclude', { type: 'array', default: [], alias: 'e', describe: 'Exclude tables containing these words' })
            .option('dialect', { type: 'string', default: 'oracle', choices: ['oracle', 'mysql', 'postgres', 'mssql', 'sqlite'], describe: 'Database dialect' });
    }, async (argv) => {
        try {
            console.log(`Using dialect: ${argv.dialect}`);
            const { parser, generator } = getDialect(argv.dialect);

            console.log(`Reading files...`);
            const prodSql = fs.readFileSync(argv.production, 'utf-8');
            const testSql = fs.readFileSync(argv.testing, 'utf-8');

            console.log(`Parsing SQL...`);
            const prodTables = parser.parse(prodSql);
            const testTables = parser.parse(testSql);

            console.log(`Comparing schemas...`);

            const excludes = (argv.exclude || []).map(String);
            const diff = compareSchemas(prodTables, testTables, excludes);

            console.log(`Saving diffs to SQLite...`);
            const storage = new DiffStorage(argv.db);
            await storage.saveDiff(argv.production, argv.testing, diff);
            storage.close();

            console.log(`Generating migration script (${argv.direction})...`);
            const directionArg = argv.direction === 'prod-to-test' ? 'source_to_target' : 'target_to_source';
            const sql = generator.generateMigrationScript(diff, directionArg);

            fs.writeFileSync(argv.output, sql);
            console.log(`Success! Migration script written to ${argv.output}`);

        } catch (error) {
            console.error('Error:', error);
            process.exit(1);
        }
    })
    .help()
    .parse();
