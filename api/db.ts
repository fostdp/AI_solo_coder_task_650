import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DB_PATH = path.resolve(__dirname, '../data/simulation.db')

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH)
    db.pragma('journal_mode = WAL')
    initTables(db)
    migrateTables(db)
  }
  return db
}

function initTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      current_kA REAL NOT NULL,
      alumina_conc REAL NOT NULL,
      pole_distance REAL NOT NULL DEFAULT 5.0,
      cell_voltage REAL NOT NULL,
      energy_kWh_per_ton REAL NOT NULL,
      ae_frequency REAL NOT NULL,
      ae_event_count INTEGER NOT NULL DEFAULT 0,
      is_anode_effect INTEGER NOT NULL DEFAULT 0,
      current_efficiency REAL NOT NULL,
      temperature REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS params (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      current_kA REAL NOT NULL DEFAULT 300,
      alumina_conc REAL NOT NULL DEFAULT 4,
      pole_distance REAL NOT NULL DEFAULT 5.0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO params (id, current_kA, alumina_conc, pole_distance)
    VALUES (1, 300, 4, 5.0);
  `)
}

function migrateTables(db: Database.Database): void {
  const columns = db.prepare("PRAGMA table_info(snapshots)").all() as { name: string }[]
  const colNames = columns.map(c => c.name)

  if (!colNames.includes('pole_distance')) {
    db.exec('ALTER TABLE snapshots ADD COLUMN pole_distance REAL NOT NULL DEFAULT 5.0')
  }
  if (!colNames.includes('ae_event_count')) {
    db.exec('ALTER TABLE snapshots ADD COLUMN ae_event_count INTEGER NOT NULL DEFAULT 0')
  }
  if (!colNames.includes('is_anode_effect')) {
    db.exec('ALTER TABLE snapshots ADD COLUMN is_anode_effect INTEGER NOT NULL DEFAULT 0')
  }

  const paramsColumns = db.prepare("PRAGMA table_info(params)").all() as { name: string }[]
  const paramsColNames = paramsColumns.map(c => c.name)

  if (!paramsColNames.includes('pole_distance')) {
    db.exec('ALTER TABLE params ADD COLUMN pole_distance REAL NOT NULL DEFAULT 5.0')
  }
}
