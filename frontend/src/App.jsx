import React, { useState, useEffect } from "react";

const API_BASE = "http://localhost:8000/api";

export default function App() {
  const [candidateId, setCandidateId] = useState(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [cvFile, setCvFile] = useState(null);

  const [jobTitle, setJobTitle] = useState("");
  const [skills, setSkills] = useState("");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(false);

  const [applications, setApplications] = useState([]);
  const [edits, setEdits] = useState({});

  const fetchApplications = async () => {
    const res = await fetch(`${API_BASE}/applications`);
    const data = await res.json();
    setApplications(data);

    const initialEdits = {};
    data.forEach((app) => {
      initialEdits[app.id] = {
        recipient_email: app.recipient_email,
        email_subject: app.email_subject,
        email_body: app.email_body,
      };
    });
    setEdits(initialEdits);
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const handleCvUpload = async (e) => {
    e.preventDefault();
    if (!cvFile) return alert("Please attach a PDF CV.");
    const formData = new FormData();
    formData.append("full_name", fullName);
    formData.append("email", email);
    formData.append("file", cvFile);

    const res = await fetch(`${API_BASE}/candidates/upload-cv`, {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    setCandidateId(data.candidate_id);
    alert(`CV uploaded for ${data.full_name}!`);
  };

  const handleSearchAndDraft = async (e) => {
    e.preventDefault();
    if (!candidateId) return alert("Upload your CV first.");
    setLoading(true);
    try {
      await fetch(`${API_BASE}/jobs/search-and-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_id: candidateId,
          job_title: jobTitle,
          skills,
          location,
        }),
      });
      await fetchApplications();
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (appId, field, value) => {
    setEdits((prev) => ({
      ...prev,
      [appId]: { ...prev[appId], [field]: value },
    }));
  };

  const handleApproveAndSend = async (appId) => {
    const confirmed = window.confirm(
      "Confirm human approval: Send this email with your CV attached?"
    );
    if (!confirmed) return;

    const draft = edits[appId];
    const res = await fetch(`${API_BASE}/applications/${appId}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        explicit_human_approval: true,
        ...draft,
      }),
    });

    if (res.ok) {
      alert("Email sent!");
      fetchApplications();
    } else {
      const err = await res.json();
      alert(`Error: ${err.detail}`);
    }
  };

  const handleReject = async (appId) => {
    await fetch(`${API_BASE}/applications/${appId}/reject`, { method: "POST" });
    fetchApplications();
  };

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 24, fontFamily: "sans-serif" }}>
      <h1>AI-Powered Job Finder & Automated Application System</h1>

      <section style={{ border: "1px solid #ddd", padding: 16, marginBottom: 20 }}>
        <h2>1. Candidate Profile & CV Upload</h2>
        <form onSubmit={handleCvUpload} style={{ display: "grid", gap: 10 }}>
          <input
            placeholder="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          <input
            type="email"
            placeholder="Your Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => setCvFile(e.target.files[0])}
            required
          />
          <button type="submit">Upload CV</button>
        </form>
      </section>

      <section style={{ border: "1px solid #ddd", padding: 16, marginBottom: 20 }}>
        <h2>2. Search Recent Jobs & Generate Drafts</h2>
        <form onSubmit={handleSearchAndDraft} style={{ display: "grid", gap: 10 }}>
          <input
            placeholder="Job Title (e.g., Backend Python Developer)"
            value={jobTitle}
            onChange={(e) => setJobTitle(e.target.value)}
            required
          />
          <input
            placeholder="Key Skills (e.g., FastAPI, React, PostgreSQL, Docker)"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            required
          />
          <input
            placeholder="Location (e.g., Kochi / Remote)"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
          />
          <button type="submit" disabled={loading}>
            {loading ? "Searching & Matching CV..." : "Find Jobs & Draft Emails"}
          </button>
        </form>
      </section>

      <section>
        <h2>3. Application Review, Approval & History</h2>
        {applications.map((app) => {
          const draft = edits[app.id] || {};
          const isPending = app.status === "PENDING_APPROVAL";

          return (
            <div
              key={app.id}
              style={{
                border: "1px solid #ccc",
                borderRadius: 6,
                padding: 16,
                marginBottom: 16,
                background: isPending ? "#fffdf5" : "#f7f7f7",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <h3>
                  {app.job.title} — {app.job.company}
                </h3>
                <strong>
                  Match: {app.match_score}% | Status: {app.status}
                </strong>
              </div>
              <p>
                <a href={app.job.url} target="_blank" rel="noreferrer">
                  View Original Job Posting
                </a>
              </p>
              <p>
                <strong>AI Match Analysis:</strong> {app.match_reasoning}
              </p>

              <div style={{ display: "grid", gap: 8 }}>
                <label>
                  Recruiter Email:
                  <input
                    style={{ width: "100%" }}
                    disabled={!isPending}
                    value={draft.recipient_email || ""}
                    onChange={(e) =>
                      handleFieldChange(app.id, "recipient_email", e.target.value)
                    }
                  />
                </label>

                <label>
                  Subject:
                  <input
                    style={{ width: "100%" }}
                    disabled={!isPending}
                    value={draft.email_subject || ""}
                    onChange={(e) =>
                      handleFieldChange(app.id, "email_subject", e.target.value)
                    }
                  />
                </label>

                <label>
                  Email Body:
                  <textarea
                    rows={7}
                    style={{ width: "100%" }}
                    disabled={!isPending}
                    value={draft.email_body || ""}
                    onChange={(e) =>
                      handleFieldChange(app.id, "email_body", e.target.value)
                    }
                  />
                </label>
              </div>

              {isPending && (
                <div style={{ marginTop: 12, display: "flex", gap: 10 }}>
                  <button
                    onClick={() => handleApproveAndSend(app.id)}
                    style={{ background: "#16a34a", color: "#fff", padding: "8px 14px" }}
                  >
                    Approve & Send (Attach CV)
                  </button>
                  <button
                    onClick={() => handleReject(app.id)}
                    style={{ background: "#dc2626", color: "#fff", padding: "8px 14px" }}
                  >
                    Reject Draft
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}