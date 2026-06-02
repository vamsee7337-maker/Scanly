import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase;

export async function initDatabase(): Promise<void> {
  db = await SQLite.openDatabaseAsync('faceauth.db');
  
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      employee_id TEXT UNIQUE NOT NULL,
      embedding TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id TEXT NOT NULL,
      timestamp INTEGER NOT NULL,
      status TEXT DEFAULT 'pending',
      synced INTEGER DEFAULT 0
    );
  `);
  
  console.log('Database initialized');
}

export async function enrollFace(
  name: string,
  employeeId: string,
  embedding: number[]
): Promise<void> {
  await db.runAsync(
    `INSERT OR REPLACE INTO employees (name, employee_id, embedding, created_at)
     VALUES (?, ?, ?, ?)`,
    [name, employeeId, JSON.stringify(embedding), Date.now()]
  );
  console.log('Face enrolled for:', name);
}

export async function getAllEmployees(): Promise<any[]> {
  return await db.getAllAsync('SELECT * FROM employees');
}

export async function logAttendance(employeeId: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO attendance (employee_id, timestamp, status, synced)
     VALUES (?, ?, 'pending', 0)`,
    [employeeId, Date.now()]
  );
}

export async function getPendingAttendance(): Promise<any[]> {
  return await db.getAllAsync(
    'SELECT * FROM attendance WHERE synced = 0'
  );
}

export async function markSynced(ids: number[]): Promise<void> {
  await db.runAsync(
    `UPDATE attendance SET synced = 1 WHERE id IN (${ids.join(',')})`,
    []
  );
}
export async function purgesynced(): Promise<void> {
  const cutoff = Date.now() - 1 * 60 * 1000;
  await db.runAsync(
    'DELETE FROM attendance WHERE synced = 1 AND timestamp < ?',
    [cutoff]
  );
  console.log('Purged old synced records');
}

export async function getAttendanceStats(): Promise<{
  total: number;
  pending: number;
  synced: number;
}> {
  const total = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM attendance'
  );
  const pending = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM attendance WHERE synced = 0'
  );
  const synced = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM attendance WHERE synced = 1'
  );
  return {
    total: total?.count ?? 0,
    pending: pending?.count ?? 0,
    synced: synced?.count ?? 0,
  };
}