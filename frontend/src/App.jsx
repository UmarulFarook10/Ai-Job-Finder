import React, { useState, useEffect, useMemo } from "react";

const API_BASE = "http://localhost:8000/api";

export default function App() {
  const [candidate, setCandidate] = useState(null);
  const [location, setLocation] = useState("");
  const [cvFile, setCvFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const [applications, setApplications] = useState([]);
  const [edits, setEdits] = useState({});
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState(null);

  const notify = (type, text) => {
    setStatusMessage({ type, text });
  };

  const fetchApplications = async () => {
    try {
      const res = await fetch(`${API_BASE}/applications`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || `Failed to load applications (${res.status})`);
      }
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setApplications(list);

      const initialEdits = {};
      list.forEach((app) => {
        initialEdits[app.id] = {
          recipient_email: app.recipient_email || "",
          email_subject: app.email_subject || "",
          email_body: app.email_body || "",
          cover_letter: app.cover_letter || "",
        };
      });
      setEdits(initialEdits);
    } catch (err) {
      notify(
        "error",
        err.message || "Could not connect to backend at http://localhost:8000."
      );
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleCvUploadAndSearch = async (e) => {
    e.preventDefault();
    if (!cvFile) {
      notify("error", "Please attach a PDF CV.");
      return;
    }

    setLoading(true);
    setStatusMessage(null);
    try {
      const formData = new FormData();
      formData.append("location", location);
      formData.append("file", cvFile);

      const uploadRes = await fetch(`${API_BASE}/candidates/upload-cv`, {
        method: "POST",
        body: formData,
      });
      if (!uploadRes.ok) {
        const err = await uploadRes.json().catch(() => ({}));
        throw new Error(err.detail || "CV upload failed.");
      }

      const uploaded = await uploadRes.json();
      setCandidate(uploaded);

      const searchRes = await fetch(`${API_BASE}/jobs/search-and-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_id: uploaded.candidate_id,
          location: uploaded.location,
        }),
      });
      if (!searchRes.ok) {
        const err = await searchRes.json().catch(() => ({}));
        throw new Error(err.detail || "Job search and draft generation failed.");
      }

      await fetchApplications();
      notify(
        "success",
        "CV parsed, matching roles found, and tailored cover letters & emails drafted."
      );
    } catch (err) {
      notify("error", err.message || "Something went wrong while processing your CV.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshSearch = async () => {
    if (!candidate) return;
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`${API_BASE}/jobs/search-and-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_id: candidate.candidate_id,
          location,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to search for more jobs.");
      }
      await fetchApplications();
      notify("success", "Searched for additional matching roles and updated drafts.");
    } catch (err) {
      notify("error", err.message || "Could not refresh job search.");
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (appId, field, value) => {
    setEdits((prev) => ({
      ...prev,
      [appId]: { ...(prev[appId] || {}), [field]: value },
    }));
  };

  const handleCopyText = async (text, label) => {
    if (!text) {
      notify("info", `Nothing to copy for ${label}.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      notify("success", `${label} copied to clipboard.`);
    } catch {
      notify("error", `Could not copy ${label}.`);
    }
  };

  const handleApproveAndSend = async (appId) => {
    const confirmed = window.confirm(
      "Confirm human approval: Send this email with your CV and cover letter attached?"
    );
    if (!confirmed) return;

    try {
      const draft = edits[appId] || {};
      const res = await fetch(`${API_BASE}/applications/${appId}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          explicit_human_approval: true,
          ...draft,
        }),
      });

      if (res.ok) {
        await fetchApplications();
        notify("success", "Email sent with CV and cover letter attached!");
      } else {
        const err = await res.json().catch(() => ({}));
        notify("error", err.detail || "Failed to approve and send application.");
      }
    } catch (err) {
      notify("error", err.message || "Network error while sending email.");
    }
  };

  const handleReject = async (appId) => {
    try {
      const res = await fetch(`${API_BASE}/applications/${appId}/reject`, {
        method: "POST",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Failed to reject draft.");
      }
      await fetchApplications();
      notify("info", "Draft rejected.");
    } catch (err) {
      notify("error", err.message || "Could not reject draft.");
    }
  };

  const counts = useMemo(() => {
    const total = applications.length;
    const pending = applications.filter((a) => a.status === "PENDING_APPROVAL").length;
    const sent = applications.filter((a) => a.status === "SENT").length;
    const rejected = applications.filter((a) => a.status === "REJECTED").length;
    return { total, pending, sent, rejected };
  }, [applications]);

  const visibleApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications.filter((a) => {
      const matchesStatus = statusFilter === "ALL" ? true : a.status === statusFilter;
      if (!matchesStatus) return false;
      if (!q) return true;
      const blob = [
        a.job?.title,
        a.job?.company,
        a.recipient_email,
        a.email_subject,
        a.match_reasoning,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }, [applications, statusFilter, searchQuery]);

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Header */}
        <header style={styles.header}>
          <div>
            <div style={styles.badgeRow}>
              <span style={styles.pill}>Human-in-the-Loop Workflow</span>
              <span style={styles.subPill}>CV → Match → Cover Letter → Email</span>
            </div>
            <h1 style={styles.title}>
              AI-Powered Job Finder &amp; Automated Application System
            </h1>
            <p style={styles.subtitle}>
              Upload your resume, match open roles, tailor your cover letter and email
              drafts, and approve every outbound message before sending.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchApplications}
            disabled={loading}
            style={styles.secondaryBtn}
          >
            Refresh List
          </button>
        </header>

        {/* Feedback Banner */}
        {statusMessage && (
          <div
            style={{
              ...styles.banner,
              ...(statusMessage.type === "error"
                ? styles.bannerError
                : statusMessage.type === "success"
                ? styles.bannerSuccess
                : styles.bannerInfo),
            }}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              style={styles.bannerClose}
            >
              ×
            </button>
          </div>
        )}

        {/* Stats Strip */}
        <div style={styles.statsGrid}>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Total Applications</span>
            <strong style={styles.statValue}>{counts.total}</strong>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Pending Approval</span>
            <strong style={{ ...styles.statValue, color: "#b45309" }}>
              {counts.pending}
            </strong>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Sent</span>
            <strong style={{ ...styles.statValue, color: "#15803d" }}>
              {counts.sent}
            </strong>
          </div>
          <div style={styles.statCard}>
            <span style={styles.statLabel}>Rejected</span>
            <strong style={{ ...styles.statValue, color: "#b91c1c" }}>
              {counts.rejected}
            </strong>
          </div>
        </div>

        {/* Step 1: Upload CV & Preferred Location */}
        <section style={styles.card}>
          <div style={styles.cardHeader}>
            <span style={styles.stepTag}>STEP 1</span>
            <h2 style={styles.cardTitle}>Upload CV &amp; Preferred Location</h2>
          </div>

          <form onSubmit={handleCvUploadAndSearch} style={styles.formGrid}>
            <div style={styles.fieldGroup}>
              <label style={styles.label}>Preferred Location</label>
              <input
                style={styles.input}
                placeholder="e.g., Kochi / Remote"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
              />
            </div>

            <div style={styles.fieldGroup}>
              <label style={styles.label}>CV Document (PDF)</label>
              <input
                style={styles.fileInput}
                type="file"
                accept=".pdf"
                onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                required
              />
            </div>

            <div style={styles.formActions}>
              <button
                type="submit"
                disabled={loading}
                style={{
                  ...styles.primaryBtn,
                  opacity: loading ? 0.65 : 1,
                }}
              >
                {loading
                  ? "Reading CV & Searching Matching Jobs..."
                  : "Upload CV & Auto-Find Jobs"}
              </button>
            </div>
          </form>

          {candidate && (
            <div style={styles.candidateBox}>
              <div style={styles.candidateTop}>
                <div>
                  <div style={styles.candidateName}>
                    {candidate.full_name}{" "}
                    <span style={styles.candidateEmail}>({candidate.email})</span>
                  </div>
                  <div style={styles.candidateMeta}>
                    <strong>Target Role:</strong> {candidate.target_job_title} ·{" "}
                    <strong>Location:</strong> {candidate.location || "Any"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshSearch}
                  disabled={loading}
                  style={styles.outlineBtn}
                >
                  {loading ? "Searching..." : "Search More Matching Jobs"}
                </button>
              </div>
              <div style={styles.skillsRow}>
                <strong style={styles.skillsLabel}>Skills:</strong>{" "}
                <span>{candidate.skills}</span>
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Review & History */}
        <section>
          <div style={styles.sectionHeader}>
            <div>
              <span style={styles.stepTag}>STEP 2</span>
              <h2 style={styles.sectionTitle}>
                Application Review, Cover Letter, Approval &amp; History
              </h2>
            </div>

            <div style={styles.controlsRow}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search role, company, email..."
                style={styles.searchInput}
              />
              <div style={styles.filterGroup}>
                {[
                  { key: "ALL", label: `All (${counts.total})` },
                  { key: "PENDING_APPROVAL", label: `Pending (${counts.pending})` },
                  { key: "SENT", label: `Sent (${counts.sent})` },
                  { key: "REJECTED", label: `Rejected (${counts.rejected})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    style={{
                      ...styles.filterBtn,
                      ...(statusFilter === tab.key ? styles.filterBtnActive : {}),
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {visibleApplications.length === 0 ? (
            <div style={styles.emptyState}>
              <p style={styles.emptyTitle}>No applications match this view.</p>
              <p style={styles.emptyText}>
                Upload your CV above to extract your profile, search matching jobs, and
                generate tailored cover letters and emails.
              </p>
            </div>
          ) : (
            visibleApplications.map((app) => {
              const draft = edits[app.id] || {};
              const isPending = app.status === "PENDING_APPROVAL";

              return (
                <article
                  key={app.id}
                  style={{
                    ...styles.appCard,
                    borderColor: isPending ? "#f59e0b" : "#e2e8f0",
                    background: isPending ? "#fffbeb" : "#ffffff",
                  }}
                >
                  <div style={styles.appTop}>
                    <div>
                      <h3 style={styles.appTitle}>
                        {app.job?.title || "Job Role"} —{" "}
                        <span style={styles.appCompany}>
                          {app.job?.company || "Company"}
                        </span>
                      </h3>
                      {app.job?.url && (
                        <a
                          href={app.job.url}
                          target="_blank"
                          rel="noreferrer"
                          style={styles.jobLink}
                        >
                          View Original Job Posting ↗
                        </a>
                      )}
                    </div>

                    <div style={styles.metaBadges}>
                      <span style={styles.scoreBadge}>
                        Match: {app.match_score}%
                      </span>
                      <span
                        style={{
                          ...styles.statusBadge,
                          ...(isPending
                            ? styles.statusPending
                            : app.status === "SENT"
                            ? styles.statusSent
                            : styles.statusOther),
                        }}
                      >
                        {app.status}
                      </span>
                    </div>
                  </div>

                  {app.match_reasoning && (
                    <div style={styles.reasoningBox}>
                      <strong>AI Match Analysis:</strong> {app.match_reasoning}
                    </div>
                  )}

                  <div style={styles.editorGrid}>
                    <div style={styles.twoCol}>
                      <label style={styles.label}>
                        Recruiter Email
                        <input
                          style={styles.input}
                          disabled={!isPending}
                          value={draft.recipient_email || ""}
                          onChange={(e) =>
                            handleFieldChange(app.id, "recipient_email", e.target.value)
                          }
                        />
                      </label>

                      <label style={styles.label}>
                        Subject
                        <input
                          style={styles.input}
                          disabled={!isPending}
                          value={draft.email_subject || ""}
                          onChange={(e) =>
                            handleFieldChange(app.id, "email_subject", e.target.value)
                          }
                        />
                      </label>
                    </div>

                    <div>
                      <div style={styles.fieldTopBar}>
                        <span style={styles.inlineLabel}>Email Body</span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(draft.email_body || "", "Email body")
                          }
                          style={styles.miniCopyBtn}
                        >
                          Copy Email
                        </button>
                      </div>
                      <textarea
                        rows={5}
                        style={styles.textarea}
                        disabled={!isPending}
                        value={draft.email_body || ""}
                        onChange={(e) =>
                          handleFieldChange(app.id, "email_body", e.target.value)
                        }
                      />
                    </div>

                    <div>
                      <div style={styles.fieldTopBar}>
                        <span style={styles.inlineLabel}>
                          Cover Letter (attached as cover_letter.txt)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(draft.cover_letter || "", "Cover letter")
                          }
                          style={styles.miniCopyBtn}
                        >
                          Copy Cover Letter
                        </button>
                      </div>
                      <textarea
                        rows={8}
                        style={styles.textarea}
                        disabled={!isPending}
                        value={draft.cover_letter || ""}
                        onChange={(e) =>
                          handleFieldChange(app.id, "cover_letter", e.target.value)
                        }
                      />
                    </div>
                  </div>

                  {isPending && (
                    <div style={styles.actionBar}>
                      <button
                        type="button"
                        onClick={() => handleApproveAndSend(app.id)}
                        style={styles.approveBtn}
                      >
                        Approve &amp; Send (Attach CV + Cover Letter)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(app.id)}
                        style={styles.rejectBtn}
                      >
                        Reject Draft
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f8fafc",
    color: "#0f172a",
    fontFamily:
      'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    padding: "28px 16px 56px",
  },
  container: {
    maxWidth: 1020,
    margin: "0 auto",
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    marginBottom: 20,
  },
  badgeRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  pill: {
    fontSize: 12,
    fontWeight: 600,
    color: "#4338ca",
    background: "#eef2ff",
    padding: "4px 10px",
    borderRadius: 999,
  },
  subPill: {
    fontSize: 12,
    fontWeight: 500,
    color: "#475569",
    background: "#e2e8f0",
    padding: "4px 10px",
    borderRadius: 999,
  },
  title: {
    margin: 0,
    fontSize: 26,
    fontWeight: 700,
    letterSpacing: "-0.02em",
  },
  subtitle: {
    margin: "6px 0 0",
    fontSize: 14,
    color: "#475569",
    maxWidth: 700,
  },
  secondaryBtn: {
    background: "#ffffff",
    color: "#1e293b",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    padding: "9px 14px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  banner: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "12px 16px",
    borderRadius: 10,
    marginBottom: 20,
    fontSize: 13,
    fontWeight: 500,
  },
  bannerError: {
    background: "#fef2f2",
    color: "#991b1b",
    border: "1px solid #fecaca",
  },
  bannerSuccess: {
    background: "#f0fdf4",
    color: "#166534",
    border: "1px solid #bbf7d0",
  },
  bannerInfo: {
    background: "#eff6ff",
    color: "#1e40af",
    border: "1px solid #bfdbfe",
  },
  bannerClose: {
    background: "transparent",
    border: "none",
    fontSize: 18,
    cursor: "pointer",
    color: "inherit",
    lineHeight: 1,
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 12,
    marginBottom: 22,
  },
  statCard: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: "14px 16px",
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  statLabel: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: 500,
  },
  statValue: {
    fontSize: 22,
    fontWeight: 700,
    color: "#0f172a",
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 20,
    marginBottom: 28,
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  },
  cardHeader: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  stepTag: {
    fontSize: 11,
    fontWeight: 700,
    color: "#4f46e5",
    background: "#eef2ff",
    padding: "3px 8px",
    borderRadius: 6,
  },
  cardTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 600,
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: 14,
    alignItems: "end",
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
  },
  label: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    fontSize: 13,
    fontWeight: 600,
    color: "#334155",
  },
  fieldTopBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  inlineLabel: {
    fontSize: 13,
    fontWeight: 600,
    color: "#334155",
  },
  miniCopyBtn: {
    background: "#f1f5f9",
    color: "#334155",
    border: "1px solid #cbd5e1",
    borderRadius: 6,
    padding: "3px 8px",
    fontSize: 11,
    fontWeight: 600,
    cursor: "pointer",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "9px 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 14,
    color: "#0f172a",
    background: "#ffffff",
  },
  fileInput: {
    width: "100%",
    boxSizing: "border-box",
    padding: "7px 10px",
    borderRadius: 8,
    border: "1px dashed #94a3b8",
    fontSize: 13,
    background: "#f8fafc",
  },
  formActions: {
    display: "flex",
  },
  primaryBtn: {
    width: "100%",
    background: "#4f46e5",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    padding: "10px 16px",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
  },
  candidateBox: {
    marginTop: 16,
    padding: 14,
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 10,
  },
  candidateTop: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  candidateName: {
    fontSize: 15,
    fontWeight: 700,
    color: "#0f172a",
  },
  candidateEmail: {
    fontWeight: 400,
    color: "#475569",
    fontSize: 13,
  },
  candidateMeta: {
    marginTop: 4,
    fontSize: 13,
    color: "#334155",
  },
  skillsRow: {
    marginTop: 8,
    fontSize: 13,
    color: "#334155",
  },
  skillsLabel: {
    color: "#0f172a",
  },
  outlineBtn: {
    background: "#ffffff",
    color: "#4f46e5",
    border: "1px solid #c7d2fe",
    borderRadius: 8,
    padding: "7px 12px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  sectionHeader: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    margin: "6px 0 0",
    fontSize: 19,
    fontWeight: 700,
  },
  controlsRow: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  searchInput: {
    padding: "6px 11px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 12,
    background: "#ffffff",
    color: "#0f172a",
    minWidth: 200,
  },
  filterGroup: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
  },
  filterBtn: {
    background: "#ffffff",
    color: "#475569",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    padding: "6px 11px",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
  },
  filterBtnActive: {
    background: "#0f172a",
    color: "#ffffff",
    borderColor: "#0f172a",
  },
  emptyState: {
    background: "#ffffff",
    border: "1px dashed #cbd5e1",
    borderRadius: 12,
    padding: "36px 20px",
    textAlign: "center",
  },
  emptyTitle: {
    margin: 0,
    fontSize: 15,
    fontWeight: 600,
    color: "#1e293b",
  },
  emptyText: {
    margin: "6px auto 0",
    maxWidth: 460,
    fontSize: 13,
    color: "#64748b",
  },
  appCard: {
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 20,
    marginBottom: 16,
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
  },
  appTop: {
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 10,
  },
  appTitle: {
    margin: 0,
    fontSize: 17,
    fontWeight: 700,
    color: "#0f172a",
  },
  appCompany: {
    fontWeight: 500,
    color: "#475569",
  },
  jobLink: {
    display: "inline-block",
    marginTop: 4,
    fontSize: 12,
    fontWeight: 600,
    color: "#4f46e5",
    textDecoration: "none",
  },
  metaBadges: {
    display: "flex",
    alignItems: "center",
    gap: 8,
  },
  scoreBadge: {
    fontSize: 12,
    fontWeight: 700,
    background: "#eef2ff",
    color: "#3730a3",
    padding: "4px 10px",
    borderRadius: 999,
  },
  statusBadge: {
    fontSize: 11,
    fontWeight: 700,
    padding: "4px 10px",
    borderRadius: 999,
  },
  statusPending: {
    background: "#fef3c7",
    color: "#92400e",
  },
  statusSent: {
    background: "#dcfce7",
    color: "#166534",
  },
  statusOther: {
    background: "#e2e8f0",
    color: "#334155",
  },
  reasoningBox: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 8,
    padding: "10px 12px",
    fontSize: 13,
    color: "#334155",
    marginBottom: 14,
    lineHeight: 1.45,
  },
  editorGrid: {
    display: "grid",
    gap: 12,
  },
  twoCol: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: 12,
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid #cbd5e1",
    fontSize: 13,
    lineHeight: 1.5,
    color: "#0f172a",
    background: "#ffffff",
    fontFamily: "inherit",
  },
  actionBar: {
    marginTop: 14,
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
  },
  approveBtn: {
    background: "#16a34a",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    padding: "9px 16px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  rejectBtn: {
    background: "#dc2626",
    color: "#ffffff",
    border: "none",
    borderRadius: 8,
    padding: "9px 16px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
};