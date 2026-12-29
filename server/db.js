const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const { Pool: PgPool } = require("pg");
const { buildNotificationEmail } = require("./emailTemplate");

const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "submissions.json");

const MYSQL_CONFIG =
  process.env.DATABASE_URL &&
  process.env.DATABASE_URL.startsWith("mysql")
    ? process.env.DATABASE_URL
    : {
        host: process.env.MYSQL_HOST || "127.0.0.1",
        port: Number(process.env.MYSQL_PORT || 3306),
        user: process.env.MYSQL_USER || "root",
        password: process.env.MYSQL_PASSWORD ?? "",
        database: process.env.MYSQL_DATABASE || "aman_portfolio",
        waitForConnections: true,
        connectionLimit: 10,
        connectTimeout: 4000,
      };

let mysqlPool = null;
let pgPool = null;
let storageMode = "json";

function ensureJsonFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]", "utf8");
  }
}

function readJsonSubmissions() {
  ensureJsonFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeJsonSubmissions(items) {
  ensureJsonFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(items, null, 2), "utf8");
}

function mapRow(row) {
  const entry = {
    id: row.id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    message: row.message,
    status: row.status || "unread",
    emailStatus: row.email_status || "smtp_not_configured",
    emailError: row.email_error || "",
    notificationHtml: row.notification_html || "",
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString(),
  };
  if (!entry.notificationHtml) {
    entry.notificationHtml = buildNotificationEmail(entry).html;
  }
  return entry;
}

async function initPostgres(connectionString) {
  const needsSsl =
    connectionString.includes(".render.com") ||
    connectionString.includes("sslmode=require");

  const createPool = (useSsl) =>
    new PgPool({
      connectionString,
      ssl: useSsl ? { rejectUnauthorized: false } : false,
      connectionTimeoutMillis: 6000,
    });

  let candidate = createPool(needsSsl);
  try {
    await candidate.query("SELECT 1");
  } catch (err) {
    await candidate.end().catch(() => {});
    if (needsSsl && String(err.message).includes("does not support SSL")) {
      candidate = createPool(false);
      await candidate.query("SELECT 1");
    } else if (!needsSsl) {
      candidate = createPool(true);
      await candidate.query("SELECT 1");
    } else {
      throw err;
    }
  }

  pgPool = candidate;
  await pgPool.query(`
    CREATE TABLE IF NOT EXISTS submissions (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      email VARCHAR(255) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      status VARCHAR(16) NOT NULL DEFAULT 'unread',
      email_status VARCHAR(64) NOT NULL DEFAULT 'smtp_not_configured',
      email_error TEXT,
      notification_html TEXT,
      created_at TIMESTAMPTZ NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_submissions_created_at ON submissions (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions (status);
  `);

  storageMode = "postgres";
  return { storageMode, database: "postgresql" };
}

async function initDatabase() {
  const dbUrl = process.env.DATABASE_URL || "";

  // 1. PostgreSQL (Render Postgres or external Postgres)
  if (dbUrl.startsWith("postgres://") || dbUrl.startsWith("postgresql://")) {
    try {
      return await initPostgres(dbUrl);
    } catch (err) {
      console.warn(
        `PostgreSQL unavailable (${err.code || err.message}); falling back.`
      );
      pgPool = null;
    }
  }

  // 2. Skip localhost MySQL probe on Render if no MySQL host was supplied
  const isRemoteWithoutMysql =
    Boolean(process.env.RENDER) &&
    !process.env.MYSQL_HOST &&
    !dbUrl.startsWith("mysql");

  if (isRemoteWithoutMysql) {
    ensureJsonFile();
    storageMode = "json";
    return { storageMode, database: "submissions.json" };
  }

  // 3. MySQL (XAMPP local or Cloud MySQL)
  try {
    if (typeof MYSQL_CONFIG === "string") {
      mysqlPool = mysql.createPool(MYSQL_CONFIG);
    } else {
      const bootstrapConn = await mysql.createConnection({
        host: MYSQL_CONFIG.host,
        port: MYSQL_CONFIG.port,
        user: MYSQL_CONFIG.user,
        password: MYSQL_CONFIG.password,
        connectTimeout: 4000,
      });
      await bootstrapConn.query(
        `CREATE DATABASE IF NOT EXISTS \`${MYSQL_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      await bootstrapConn.end();

      mysqlPool = mysql.createPool(MYSQL_CONFIG);
    }

    await mysqlPool.query(`
      CREATE TABLE IF NOT EXISTS submissions (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        email VARCHAR(255) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        status ENUM('unread', 'read') NOT NULL DEFAULT 'unread',
        email_status VARCHAR(64) NOT NULL DEFAULT 'smtp_not_configured',
        email_error TEXT,
        notification_html MEDIUMTEXT,
        created_at DATETIME(3) NOT NULL,
        INDEX idx_created_at (created_at),
        INDEX idx_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const existingJson = readJsonSubmissions();
    for (const item of existingJson) {
      await mysqlPool.query(
        `INSERT IGNORE INTO submissions
          (id, name, email, subject, message, status, email_status, email_error, notification_html, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          item.name,
          item.email,
          item.subject,
          item.message,
          item.status === "read" ? "read" : "unread",
          item.emailStatus || "smtp_not_configured",
          item.emailError || "",
          item.notificationHtml || buildNotificationEmail(item).html,
          new Date(item.createdAt || Date.now()),
        ]
      );
    }

    storageMode = "mysql";
    return {
      storageMode,
      database:
        typeof MYSQL_CONFIG === "string"
          ? "mysql"
          : MYSQL_CONFIG.database,
    };
  } catch (err) {
    console.warn(
      `MySQL unavailable (${err.code || err.message}); falling back to JSON storage.`
    );
    mysqlPool = null;
    ensureJsonFile();
    storageMode = "json";
    return { storageMode, database: "submissions.json" };
  }
}

function getStorageInfo() {
  return {
    storage: storageMode,
    database:
      storageMode === "postgres"
        ? "postgresql"
        : storageMode === "mysql"
        ? typeof MYSQL_CONFIG === "string"
          ? "mysql"
          : MYSQL_CONFIG.database
        : "submissions.json",
  };
}

async function listSubmissions() {
  if (storageMode === "postgres" && pgPool) {
    const { rows } = await pgPool.query(
      "SELECT * FROM submissions ORDER BY created_at DESC"
    );
    return rows.map(mapRow);
  }
  if (storageMode === "mysql" && mysqlPool) {
    const [rows] = await mysqlPool.query(
      "SELECT * FROM submissions ORDER BY created_at DESC"
    );
    return rows.map(mapRow);
  }
  return readJsonSubmissions().map((item) => ({
    ...item,
    notificationHtml: item.notificationHtml || buildNotificationEmail(item).html,
  }));
}

async function insertSubmission(entry) {
  if (storageMode === "postgres" && pgPool) {
    await pgPool.query(
      `INSERT INTO submissions
        (id, name, email, subject, message, status, email_status, email_error, notification_html, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        entry.id,
        entry.name,
        entry.email,
        entry.subject,
        entry.message,
        entry.status,
        entry.emailStatus,
        entry.emailError || "",
        entry.notificationHtml || "",
        new Date(entry.createdAt),
      ]
    );
    return entry;
  }

  if (storageMode === "mysql" && mysqlPool) {
    await mysqlPool.query(
      `INSERT INTO submissions
        (id, name, email, subject, message, status, email_status, email_error, notification_html, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.id,
        entry.name,
        entry.email,
        entry.subject,
        entry.message,
        entry.status,
        entry.emailStatus,
        entry.emailError || "",
        entry.notificationHtml || "",
        new Date(entry.createdAt),
      ]
    );
    return entry;
  }

  const list = readJsonSubmissions();
  list.unshift(entry);
  writeJsonSubmissions(list);
  return entry;
}

async function updateSubmissionEmailResult(id, emailStatus, emailError) {
  if (storageMode === "postgres" && pgPool) {
    await pgPool.query(
      "UPDATE submissions SET email_status = $1, email_error = $2 WHERE id = $3",
      [emailStatus, emailError || "", id]
    );
    return;
  }

  if (storageMode === "mysql" && mysqlPool) {
    await mysqlPool.query(
      "UPDATE submissions SET email_status = ?, email_error = ? WHERE id = ?",
      [emailStatus, emailError || "", id]
    );
    return;
  }

  const list = readJsonSubmissions();
  const idx = list.findIndex((item) => item.id === id);
  if (idx !== -1) {
    list[idx].emailStatus = emailStatus;
    list[idx].emailError = emailError || "";
    writeJsonSubmissions(list);
  }
}

async function updateSubmissionStatus(id, status) {
  const next = status === "read" ? "read" : "unread";

  if (storageMode === "postgres" && pgPool) {
    const { rows } = await pgPool.query(
      "UPDATE submissions SET status = $1 WHERE id = $2 RETURNING *",
      [next, id]
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  if (storageMode === "mysql" && mysqlPool) {
    const [result] = await mysqlPool.query(
      "UPDATE submissions SET status = ? WHERE id = ?",
      [next, id]
    );
    if (result.affectedRows === 0) return null;
    const [rows] = await mysqlPool.query(
      "SELECT * FROM submissions WHERE id = ?",
      [id]
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  const list = readJsonSubmissions();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;
  list[idx].status = next;
  writeJsonSubmissions(list);
  return {
    ...list[idx],
    notificationHtml:
      list[idx].notificationHtml || buildNotificationEmail(list[idx]).html,
  };
}

async function deleteSubmissionById(id) {
  if (storageMode === "postgres" && pgPool) {
    const result = await pgPool.query("DELETE FROM submissions WHERE id = $1", [
      id,
    ]);
    return result.rowCount > 0;
  }

  if (storageMode === "mysql" && mysqlPool) {
    const [result] = await mysqlPool.query(
      "DELETE FROM submissions WHERE id = ?",
      [id]
    );
    return result.affectedRows > 0;
  }

  const list = readJsonSubmissions();
  const filtered = list.filter((item) => item.id !== id);
  if (filtered.length === list.length) return false;
  writeJsonSubmissions(filtered);
  return true;
}

module.exports = {
  initDatabase,
  getStorageInfo,
  listSubmissions,
  insertSubmission,
  updateSubmissionEmailResult,
  updateSubmissionStatus,
  deleteSubmissionById,
};
