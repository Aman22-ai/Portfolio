const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { buildNotificationEmail } = require("./emailTemplate");
const {
  initDatabase,
  getStorageInfo,
  listSubmissions,
  insertSubmission,
  updateSubmissionEmailResult,
  updateSubmissionStatus,
  deleteSubmissionById,
} = require("./db");

function loadEnv() {
  const envPath = path.resolve(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnv();

const PORT = process.env.PORT || 5000;
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "kumaraman13g@gmail.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Aman@5285";
const NOTIFY_TO = process.env.NOTIFY_TO || ADMIN_EMAIL;
const TOKEN_SECRET =
  process.env.TOKEN_SECRET || "aman-portfolio-secret-key-2026";

const BUILD_DIR = path.resolve(__dirname, "..", "build");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json",
};

function serveStaticFrontend(req, res, pathname) {
  if (!fs.existsSync(BUILD_DIR)) return false;

  const safePath = path
    .normalize(pathname === "/" ? "/index.html" : pathname)
    .replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(BUILD_DIR, safePath);

  if (
    !filePath.startsWith(BUILD_DIR) ||
    !fs.existsSync(filePath) ||
    fs.statSync(filePath).isDirectory()
  ) {
    filePath = path.join(BUILD_DIR, "index.html");
  }

  if (!fs.existsSync(filePath)) return false;

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
  });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

async function sendAdminNotification(entry) {
  const resendKey = process.env.RESEND_API_KEY;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  const smtpHost = process.env.SMTP_HOST || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT || 465);

  const template = buildNotificationEmail(entry);

  if (resendKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM || "Portfolio <onboarding@resend.dev>",
          to: [NOTIFY_TO],
          reply_to: entry.email,
          subject: template.subject,
          html: template.html,
          text: template.text,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(errText || `Resend HTTP ${resp.status}`);
      }
      return {
        emailStatus: "sent",
        emailError: "",
        notificationHtml: template.html,
      };
    } catch (err) {
      return {
        emailStatus: "failed",
        emailError: err.message || "Resend email failed.",
        notificationHtml: template.html,
      };
    }
  }

  if (!smtpUser || !smtpPass) {
    return {
      emailStatus: "smtp_not_configured",
      emailError: "Add SMTP_USER and SMTP_PASS in .env to enable email delivery.",
      notificationHtml: template.html,
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      connectionTimeout: 6000,
      greetingTimeout: 6000,
      socketTimeout: 8000,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: `"Portfolio Notifier" <${smtpUser}>`,
      to: NOTIFY_TO,
      replyTo: entry.email,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });

    return {
      emailStatus: "sent",
      emailError: "",
      notificationHtml: template.html,
    };
  } catch (err) {
    return {
      emailStatus: "failed",
      emailError: err.message || "Email send failed.",
      notificationHtml: template.html,
    };
  }
}

function createToken(email) {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 24 * 60 * 60 * 1000 })
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
      if (body.length > 1e6) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    });
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    if (req.method === "GET" && pathname === "/api/health") {
      return sendJson(res, 200, {
        ok: true,
        service: "portfolio-backend",
        ...getStorageInfo(),
        emailConfigured: Boolean(
          process.env.RESEND_API_KEY ||
            (process.env.SMTP_USER && process.env.SMTP_PASS)
        ),
      });
    }

    if (req.method === "POST" && pathname === "/api/contact") {
      const { name, email, subject, message } = await parseBody(req);
      if (
        !name?.trim() ||
        !email?.trim() ||
        !subject?.trim() ||
        !message?.trim()
      ) {
        return sendJson(res, 400, {
          error: "All fields (name, email, subject, message) are required.",
        });
      }

      const entry = {
        id: crypto.randomUUID(),
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
        status: "unread",
        createdAt: new Date().toISOString(),
      };

      const template = buildNotificationEmail(entry);
      const emailConfigured = Boolean(
        process.env.RESEND_API_KEY ||
          (process.env.SMTP_USER && process.env.SMTP_PASS)
      );

      entry.emailStatus = emailConfigured ? "sending" : "smtp_not_configured";
      entry.emailError = emailConfigured
        ? ""
        : "Add SMTP_USER and SMTP_PASS in .env to enable email delivery.";
      entry.notificationHtml = template.html;

      await insertSubmission(entry);

      if (emailConfigured) {
        const emailJob = sendAdminNotification(entry).then(async (emailResult) => {
          await updateSubmissionEmailResult(
            entry.id,
            emailResult.emailStatus,
            emailResult.emailError
          );
          return emailResult;
        });

        const fastResult = await Promise.race([
          emailJob,
          new Promise((resolve) =>
            setTimeout(() => resolve({ emailStatus: "queued" }), 2500)
          ),
        ]);
        entry.emailStatus = fastResult.emailStatus;
      }

      return sendJson(res, 201, {
        success: true,
        message: "Submission saved to database successfully.",
        emailStatus: entry.emailStatus,
        entry,
      });
    }

    if (req.method === "POST" && pathname === "/api/admin/login") {
      const { email, password } = await parseBody(req);
      const cleanEmail = (email || "").trim().toLowerCase();
      if (
        cleanEmail === ADMIN_EMAIL.toLowerCase() &&
        password === ADMIN_PASSWORD
      ) {
        const token = createToken(ADMIN_EMAIL);
        return sendJson(res, 200, {
          success: true,
          token,
          admin: { email: ADMIN_EMAIL, name: "Aman Kumar" },
        });
      }
      return sendJson(res, 401, { error: "Invalid admin email or password." });
    }

    if (pathname.startsWith("/api/submissions")) {
      const user = verifyToken(req.headers.authorization);
      if (!user) {
        return sendJson(res, 401, { error: "Unauthorized. Please log in." });
      }

      if (req.method === "GET" && pathname === "/api/submissions") {
        const submissions = await listSubmissions();
        return sendJson(res, 200, {
          submissions,
          ...getStorageInfo(),
          emailConfigured: Boolean(
            process.env.RESEND_API_KEY ||
              (process.env.SMTP_USER && process.env.SMTP_PASS)
          ),
        });
      }

      if (
        req.method === "PATCH" &&
        pathname.startsWith("/api/submissions/")
      ) {
        const id = pathname.replace("/api/submissions/", "");
        const { status } = await parseBody(req);
        const updated = await updateSubmissionStatus(id, status);
        if (!updated) {
          return sendJson(res, 404, { error: "Submission not found." });
        }
        return sendJson(res, 200, { submission: updated });
      }

      if (
        req.method === "DELETE" &&
        pathname.startsWith("/api/submissions/")
      ) {
        const id = pathname.replace("/api/submissions/", "");
        const removed = await deleteSubmissionById(id);
        if (!removed) {
          return sendJson(res, 404, { error: "Submission not found." });
        }
        return sendJson(res, 200, { success: true });
      }
    }

    if (req.method === "GET" && !pathname.startsWith("/api/")) {
      if (serveStaticFrontend(req, res, pathname)) {
        return;
      }
    }

    return sendJson(res, 404, { error: "Endpoint not found." });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || "Server error." });
  }
});

initDatabase().then((info) => {
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.log(`Portfolio backend already running on port ${PORT}`);
      process.exit(0);
    }
    console.error(err);
    process.exit(1);
  });

  server.listen(PORT, () => {
    console.log(
      `Portfolio backend running at http://localhost:${PORT} [${info.storageMode}: ${info.database}]`
    );
  });
});
