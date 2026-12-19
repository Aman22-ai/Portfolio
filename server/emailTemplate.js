function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatIst(iso) {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function buildNotificationEmail(entry) {
  const safeName = escapeHtml(entry.name);
  const safeEmail = escapeHtml(entry.email);
  const safeSubject = escapeHtml(entry.subject);
  const safeMessage = escapeHtml(entry.message).replace(/\r?\n/g, "<br />");
  const safeTime = escapeHtml(formatIst(entry.createdAt));

  const subject = `[New Form Submission] ${entry.subject} — ${entry.name}`;

  const text = [
    "NEW PORTFOLIO FORM SUBMISSION",
    "=============================",
    `Name: ${entry.name}`,
    `Email: ${entry.email}`,
    `Subject: ${entry.subject}`,
    `Submitted At: ${formatIst(entry.createdAt)}`,
    "",
    "Message:",
    entry.message,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeSubject}</title>
</head>
<body style="margin:0;padding:24px;background-color:#0b1120;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.35);">
    <tr>
      <td style="padding:28px 32px;background:linear-gradient(135deg,#030408 0%,#0f172a 100%);color:#f8fafc;">
        <div style="display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#38bdf8;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;">
          New Form Submission
        </div>
        <h1 style="margin:14px 0 4px;font-size:22px;line-height:1.3;color:#ffffff;">
          Portfolio Contact Notification
        </h1>
        <p style="margin:0;font-size:13px;color:#94a3b8;">
          Submitted on ${safeTime} (IST)
        </p>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin-bottom:20px;">
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;width:110px;font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;">Name</td>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:15px;font-weight:600;color:#0f172a;">${safeName}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;width:110px;font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;">Email</td>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:15px;color:#0284c7;font-weight:600;">${safeEmail}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;width:110px;font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;">Subject</td>
            <td style="padding:10px 0;border-bottom:1px solid #e2e8f0;font-size:15px;font-weight:600;color:#0f172a;">${safeSubject}</td>
          </tr>
        </table>

        <div style="font-size:12px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:8px;">
          Message
        </div>
        <div style="padding:16px 18px;border-radius:12px;background:#f8fafc;border:1px solid #e2e8f0;font-size:14px;line-height:1.65;color:#1e293b;">
          ${safeMessage}
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:18px 32px;background:#f1f5f9;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;text-align:center;">
        Saved to your Portfolio Admin Console • Aman Kumar
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

module.exports = { buildNotificationEmail };
