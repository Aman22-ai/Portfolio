const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const { buildNotificationEmail } = require("./emailTemplate");

const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "submissions.json");

const MYSQL_CONFIG = process.env.DATABASE_URL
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

let pool = null;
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

async function initDatabase() {
  // Skip localhost MySQL probe in cloud if no MYSQL_HOST/DATABASE_URL was supplied
  const isRemoteWithoutDbConfig =
    Boolean(process.env.RENDER) &&
    !process.env.MYSQL_HOST &&
    !process.env.DATABASE_URL;

  if (isRemoteWithoutDbConfig) {
    ensureJsonFile();
    storageMode = "json";
    return { storageMode, database: "submissions.json" };
  }

  try {
    if (typeof MYSQL_CONFIG === "string") {
      pool = mysql.createPool(MYSQL_CONFIG);
    } else {
      // Ensure database exists first on XAMPP/MySQL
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

      pool = mysql.createPool(MYSQL_CONFIG);
    }

    await pool.query(`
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

    // Migrate any existing local JSON entries into MySQL once
    const existingJson = readJsonSubmissions();
    for (const item of existingJson) {
      await pool.query(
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
    pool = null;
    ensureJsonFile();
    storageMode = "json";
    return { storageMode, database: "submissions.json" };
  }
}

function getStorageInfo() {
  return {
    storage: storageMode,
    database:
      storageMode === "mysql"
        ? typeof MYSQL_CONFIG === "string"
          ? "mysql"
          : MYSQL_CONFIG.database
        : "submissions.json",
  };
}

async function listSubmissions() {
  if (storageMode === "mysql" && pool) {
    const [rows] = await pool.query(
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
  if (storageMode === "mysql" && pool) {
    await pool.query(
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
  if (storageMode === "mysql" && pool) {
    await pool.query(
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
  if (storageMode === "mysql" && pool) {
    const [result] = await pool.query(
      "UPDATE submissions SET status = ? WHERE id = ?",
      [next, id]
    );
    if (result.affectedRows === 0) return null;
    const [rows] = await pool.query("SELECT * FROM submissions WHERE id = ?", [
      id,
    ]);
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
  if (storageMode === "mysql" && pool) {
    const [result] = await pool.query("DELETE FROM submissions WHERE id = ?", [
      id,
    ]);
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
