
import sqlite3 from 'sqlite3';
import { Database } from 'sqlite3';

export class DiffStorage {
    private db: Database | null = null;
    private dbPath: string;

    constructor(dbPath: string) {
        this.dbPath = dbPath;
    }

    async init() {
        return new Promise<void>((resolve, reject) => {
            this.db = new sqlite3.Database(this.dbPath, (err) => {
                if (err) reject(err);
                else resolve();
            });
        }).then(async () => {
            await this.run(`
            CREATE TABLE IF NOT EXISTS diff_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                source_file TEXT,
                target_file TEXT
            )
        `);

            await this.run(`
            CREATE TABLE IF NOT EXISTS diff_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id INTEGER,
                table_name TEXT,
                diff_type TEXT, -- TABLE_ADDED, TABLE_REMOVED, TABLE_MODIFIED
                details TEXT, -- JSON blob of specific column changes
                FOREIGN KEY(run_id) REFERENCES diff_runs(id)
            )
        `);
        });
    }

    async saveDiff(sourceFile: string, targetFile: string, diff: any) {
        if (!this.db) await this.init();

        const runResult = await this.run(`INSERT INTO diff_runs (source_file, target_file) VALUES (?, ?)`, [sourceFile, targetFile]);
        const runId = runResult.lastID;

        // Insert added tables
        for (const t of diff.addedTables) {
            await this.run(`INSERT INTO diff_items (run_id, table_name, diff_type, details) VALUES (?, ?, ?, ?)`,
                [runId, t.name, 'TABLE_ADDED', JSON.stringify(t)]);
        }

        // Insert removed tables
        for (const t of diff.removedTables) {
            await this.run(`INSERT INTO diff_items (run_id, table_name, diff_type, details) VALUES (?, ?, ?, ?)`,
                [runId, t.name, 'TABLE_REMOVED', JSON.stringify(t)]);
        }

        // Insert modified tables
        for (const t of diff.modifiedTables) {
            await this.run(`INSERT INTO diff_items (run_id, table_name, diff_type, details) VALUES (?, ?, ?, ?)`,
                [runId, t.tableName, 'TABLE_MODIFIED', JSON.stringify(t)]);
        }
    }

    private run(sql: string, params: any[] = []): Promise<{ lastID: number, changes: number }> {
        return new Promise((resolve, reject) => {
            this.db?.run(sql, params, function (err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, changes: this.changes });
            });
        });
    }

    close() {
        this.db?.close();
    }
}
