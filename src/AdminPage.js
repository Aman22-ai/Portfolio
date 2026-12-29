import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "./api";

function formatDateTime(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function AdminPage({ onBack }) {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("aman_admin_token") || ""
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const [submissions, setSubmissions] = useState([]);
  const [storageMeta, setStorageMeta] = useState({
    storage: "",
    database: "",
  });
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [showTemplate, setShowTemplate] = useState(false);

  const handleLogout = useCallback(() => {
    sessionStorage.removeItem("aman_admin_token");
    setToken("");
    setSubmissions([]);
    setSelectedId(null);
    setEmail("");
    setPassword("");
  }, []);

  const fetchSubmissions = useCallback(
    async (activeToken) => {
      const authToken = activeToken || token;
      if (!authToken) return;
      setLoadingData(true);
      setDataError("");
      try {
        const data = await apiRequest("/api/submissions", {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const list = Array.isArray(data.submissions) ? data.submissions : [];
        setSubmissions(list);
        setStorageMeta({
          storage: data.storage || "",
          database: data.database || "",
        });
        setEmailConfigured(Boolean(data.emailConfigured));
        setSelectedId((prev) =>
          prev && list.some((i) => i.id === prev) ? prev : list[0]?.id || null
        );
      } catch (err) {
        if (err.status === 401) {
          handleLogout();
          setAuthError("Session expired. Please sign in again.");
          return;
        }
        setDataError(
          err.message || "Unable to connect to backend server on port 5000."
        );
      } finally {
        setLoadingData(false);
      }
    },
    [handleLogout, token]
  );

  useEffect(() => {
    if (token) {
      fetchSubmissions(token);
    }
  }, [token, fetchSubmissions]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const data = await apiRequest("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      sessionStorage.setItem("aman_admin_token", data.token);
      setToken(data.token);
    } catch (err) {
      setAuthError(err.message || "Invalid admin email or password.");
    } finally {
      setAuthLoading(false);
    }
  };

  const toggleReadStatus = async (item) => {
    const nextStatus = item.status === "read" ? "unread" : "read";
    setBusyId(item.id);
    try {
      const data = await apiRequest(`/api/submissions/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      setSubmissions((prev) =>
        prev.map((s) => (s.id === item.id ? data.submission : s))
      );
    } catch (err) {
      setDataError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const deleteSubmission = async (id) => {
    setBusyId(id);
    try {
      await apiRequest(`/api/submissions/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setSubmissions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (selectedId === id) {
          setSelectedId(next[0]?.id || null);
        }
        return next;
      });
    } catch (err) {
      setDataError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    if (!submissions.length) return;
    const headers = [
      "Name",
      "Email",
      "Subject",
      "Message",
      "Status",
      "Email Notification",
      "Created At",
    ];
    const escapeCell = (val) =>
      `"${String(val ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
    const rows = submissions.map((s) =>
      [
        s.name,
        s.email,
        s.subject,
        s.message,
        s.status,
        s.emailStatus || "pending",
        s.createdAt,
      ]
        .map(escapeCell)
        .join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `portfolio-submissions-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((item) => {
      if (filterStatus !== "all" && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [submissions, search, filterStatus]);

  const selectedItem =
    filtered.find((item) => item.id === selectedId) ||
    submissions.find((item) => item.id === selectedId) ||
    null;

  const unreadCount = submissions.filter((s) => s.status === "unread").length;
  const readCount = submissions.length - unreadCount;

  if (!token) {
    return (
      <div className="admin-gate container">
        <div className="admin-login-card">
          <div className="admin-lock-badge">
            <span>AK</span>
          </div>
          <span className="eyebrow">RESTRICTED ACCESS</span>
          <h1>Admin Login</h1>
          <p className="admin-login-sub">
            Sign in with your administrator credentials to view saved form
            submissions.
          </p>

          <form className="clean-form" onSubmit={handleLogin}>
            <label>
              Admin Email
              <input
                type="email"
                required
                autoComplete="username"
                placeholder="Enter admin email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label>
              Password
              <div className="password-wrap">
                <input
                  type={showPass ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="pass-toggle"
                  onClick={() => setShowPass((v) => !v)}
                >
                  {showPass ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            {authError && <div className="admin-error">{authError}</div>}

            <button
              type="submit"
              className="btn-solid submit-btn"
              disabled={authLoading}
            >
              {authLoading ? "Verifying..." : "Unlock Admin Dashboard"}
            </button>
          </form>

          <button type="button" className="admin-back-link" onClick={onBack}>
            ← Back to Portfolio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-shell container">
      {/* Top Admin Header */}
      <header className="admin-header">
        <div className="admin-brand">
          <span className="logo-mark">AK</span>
          <div>
            <div className="admin-title-row">
              <h1>Admin Console</h1>
              <span className="admin-status-pill">
                <i />
                {storageMeta.storage === "postgres"
                  ? "PostgreSQL Connected"
                  : storageMeta.storage === "mysql"
                  ? `MySQL (${storageMeta.database})`
                  : "Backend Connected"}
              </span>
              <span
                className={`admin-status-pill ${
                  emailConfigured ? "" : "pill-warn"
                }`}
              >
                <i />
                {emailConfigured
                  ? "Email Alerts Active"
                  : "Email SMTP Not Configured"}
              </span>
            </div>
            <p>Portfolio Inquiry Management &amp; Submissions Database</p>
          </div>
        </div>

        <div className="admin-header-actions">
          <button
            type="button"
            className="btn-outline btn-compact"
            onClick={() => fetchSubmissions(token)}
            disabled={loadingData}
          >
            {loadingData ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            className="btn-outline btn-compact"
            onClick={exportCsv}
            disabled={!submissions.length}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="btn-outline btn-compact"
            onClick={onBack}
          >
            ← Portfolio
          </button>
          <button
            type="button"
            className="btn-danger btn-compact"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </header>

      {/* Clickable KPI Metric Cards */}
      <section className="admin-kpis">
        <button
          type="button"
          className={`kpi-card kpi-btn ${filterStatus === "all" ? "kpi-active" : ""}`}
          onClick={() => setFilterStatus("all")}
        >
          <span>TOTAL SUBMISSIONS</span>
          <strong>{submissions.length}</strong>
        </button>
        <button
          type="button"
          className={`kpi-card kpi-btn kpi-cyan ${
            filterStatus === "unread" ? "kpi-active" : ""
          }`}
          onClick={() => setFilterStatus("unread")}
        >
          <span>UNREAD INQUIRIES</span>
          <strong>{unreadCount}</strong>
        </button>
        <button
          type="button"
          className={`kpi-card kpi-btn kpi-green ${
            filterStatus === "read" ? "kpi-active" : ""
          }`}
          onClick={() => setFilterStatus("read")}
        >
          <span>REVIEWED / READ</span>
          <strong>{readCount}</strong>
        </button>
        <button
          type="button"
          className="kpi-card kpi-btn"
          onClick={() => {
            setFilterStatus("all");
            if (submissions[0]) setSelectedId(submissions[0].id);
          }}
        >
          <span>LATEST ENTRY</span>
          <strong className="kpi-date">
            {submissions[0] ? formatDateTime(submissions[0].createdAt) : "—"}
          </strong>
        </button>
      </section>

      {dataError && <div className="admin-error">{dataError}</div>}

      {/* Search & Filter Bar */}
      <div className="admin-toolbar">
        <input
          type="search"
          className="admin-search"
          placeholder="Search by name, email, subject, or message..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="segmented-control">
          {[
            { key: "all", label: `All (${submissions.length})` },
            { key: "unread", label: `Unread (${unreadCount})` },
            { key: "read", label: `Read (${readCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={filterStatus === tab.key ? "active" : ""}
              onClick={() => setFilterStatus(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Inbox */}
      <div className="admin-workspace">
        <div className="inbox-list">
          {loadingData && !submissions.length ? (
            <div className="empty-box">Loading submissions...</div>
          ) : filtered.length === 0 ? (
            <div className="empty-box">
              {submissions.length === 0
                ? "No contact form submissions yet. Submit a message from the portfolio to see it here."
                : "No submissions match your search or filter."}
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`inbox-row ${
                  selectedItem?.id === item.id ? "selected" : ""
                } ${item.status === "unread" ? "is-unread" : ""}`}
                onClick={() => {
                  setSelectedId(item.id);
                  setShowTemplate(false);
                }}
              >
                <div className="inbox-row-top">
                  <span className="inbox-sender">
                    {item.status === "unread" && <i className="unread-dot" />}
                    {item.name}
                  </span>
                  <span className="inbox-time">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
                <div className="inbox-subject">{item.subject}</div>
                <div className="inbox-email">{item.email}</div>
              </button>
            ))
          )}
        </div>

        <div className="inspector-pane">
          {selectedItem ? (
            <>
              <div className="inspector-head">
                <div>
                  <div className="inspector-chips">
                    <span
                      className={`status-chip ${
                        selectedItem.status === "unread"
                          ? "chip-new"
                          : "chip-read"
                      }`}
                    >
                      {selectedItem.status === "unread" ? "Unread" : "Read"}
                    </span>
                    <span
                      className={`status-chip ${
                        selectedItem.emailStatus === "sent"
                          ? "chip-read"
                          : selectedItem.emailStatus === "queued" ||
                            selectedItem.emailStatus === "sending"
                          ? "chip-new"
                          : "chip-warn"
                      }`}
                    >
                      {selectedItem.emailStatus === "sent"
                        ? "Email Sent to Admin"
                        : selectedItem.emailStatus === "queued" ||
                          selectedItem.emailStatus === "sending"
                        ? "Email Queued"
                        : selectedItem.emailStatus === "failed"
                        ? "Email Failed"
                        : "SMTP Setup Needed"}
                    </span>
                  </div>
                  <h2>{selectedItem.subject}</h2>
                </div>
                <span className="mono-date">
                  {formatDateTime(selectedItem.createdAt)}
                </span>
              </div>

              <div className="inspector-sender-bar">
                <div>
                  <span>FROM</span>
                  <strong>{selectedItem.name}</strong>
                </div>
                <div>
                  <span>EMAIL</span>
                  <a href={`mailto:${selectedItem.email}`}>
                    {selectedItem.email}
                  </a>
                </div>
              </div>

              {showTemplate && selectedItem.notificationHtml ? (
                <div className="template-preview-wrap">
                  <div className="template-preview-label">
                    EMAIL NOTIFICATION TEMPLATE PREVIEW
                  </div>
                  <iframe
                    title="Email Notification Template Preview"
                    className="template-preview-frame"
                    srcDoc={selectedItem.notificationHtml}
                  />
                </div>
              ) : (
                <div className="inspector-message">
                  <span>MESSAGE</span>
                  <p>{selectedItem.message}</p>
                </div>
              )}

              <div className="inspector-actions">
                <button
                  type="button"
                  className="btn-solid btn-compact"
                  disabled={busyId === selectedItem.id}
                  onClick={() => toggleReadStatus(selectedItem)}
                >
                  {selectedItem.status === "read"
                    ? "Mark as Unread"
                    : "Mark as Read"}
                </button>
                <button
                  type="button"
                  className="btn-outline btn-compact"
                  onClick={() => setShowTemplate((v) => !v)}
                >
                  {showTemplate
                    ? "Show Plain Message"
                    : "Preview Email Template"}
                </button>
                <button
                  type="button"
                  className="btn-danger btn-compact"
                  disabled={busyId === selectedItem.id}
                  onClick={() => deleteSubmission(selectedItem.id)}
                >
                  Delete
                </button>
              </div>
            </>
          ) : (
            <div className="empty-box inspector-empty">
              Select a submission from the inbox to inspect its full details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
