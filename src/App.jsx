import { useState, useRef } from "react";

const DOCUMENTS = [
  { id: "aadhar",    label: "Aadhar Card",             icon: "🪪", keywords: ["aadhar","aadhaar","uid","uidai","unique identification"] },
  { id: "pan",       label: "PAN Card",                icon: "💳", keywords: ["pan","permanent account number","income tax"] },
  { id: "passport",  label: "Passport",                icon: "📘", keywords: ["passport","republic of india","travel document"] },
  { id: "driving",   label: "Driving License",         icon: "🚗", keywords: ["driving licence","driving license","dl","motor vehicles"] },
  { id: "offer",     label: "Offer Letter",            icon: "📄", keywords: ["offer letter","offer of employment","joining","appointment"] },
  { id: "education", label: "Educational Certificate", icon: "🎓", keywords: ["degree","certificate","diploma","university","college","board","marksheet","transcript"] },
  { id: "bank",      label: "Bank Passbook",           icon: "🏦", keywords: ["bank","passbook","account","ifsc","savings","branch"] },
  { id: "relieving", label: "Relieving Letter",        icon: "📋", keywords: ["relieving","relieve","last working day","separation","resignation accepted"] },
  { id: "medical",   label: "Medical Certificate",     icon: "🏥", keywords: ["medical","fitness","doctor","physician","hospital","clinic","health certificate"] },
];

const USERS = [
  { id: "hr1",  username: "hr.admin",     password: "hr123",   role: "hr",       name: "Ananya Iyer",  avatar: "AI" },
  { id: "emp1", username: "priya.sharma", password: "emp123",  role: "employee", name: "Priya Sharma", empId: 1, avatar: "PS" },
  { id: "emp2", username: "rohan.mehta",  password: "emp123",  role: "employee", name: "Rohan Mehta",  empId: 2, avatar: "RM" },
  { id: "emp3", username: "karan.patel",  password: "emp123",  role: "employee", name: "Karan Patel",  empId: 4, avatar: "KP" },
  { id: "emp4", username: "sneha.nair",   password: "emp123",  role: "employee", name: "Sneha Nair",   empId: 5, avatar: "SN" },
];

const INITIAL_EMPLOYEES = [
  { id: 1, name: "Priya Sharma", dept: "Engineering", avatar: "PS", docs: { aadhar:"verified", pan:"verified", passport:"pending",  driving:"uploaded", offer:"verified", education:"verified", bank:"missing",  relieving:"missing", medical:"pending"  }, reasons: {} },
  { id: 2, name: "Rohan Mehta",  dept: "Design",       avatar: "RM", docs: { aadhar:"verified", pan:"pending",  passport:"missing",  driving:"missing",  offer:"verified", education:"uploaded", bank:"verified", relieving:"missing", medical:"missing"  }, reasons: {} },
  { id: 3, name: "Ananya Iyer",  dept: "HR",           avatar: "AI", docs: { aadhar:"verified", pan:"verified", passport:"verified", driving:"verified", offer:"verified", education:"verified", bank:"verified", relieving:"verified",medical:"verified" }, reasons: {} },
  { id: 4, name: "Karan Patel",  dept: "Finance",      avatar: "KP", docs: { aadhar:"uploaded", pan:"missing",  passport:"missing",  driving:"missing",  offer:"verified", education:"missing",  bank:"missing",  relieving:"missing", medical:"missing"  }, reasons: {} },
  { id: 5, name: "Sneha Nair",   dept: "Engineering",  avatar: "SN", docs: { aadhar:"verified", pan:"verified", passport:"uploaded", driving:"verified", offer:"verified", education:"verified", bank:"pending",  relieving:"missing", medical:"uploaded" }, reasons: {} },
];

const STATUS_CONFIG = {
  verified: { label: "Verified",       color: "#166534", bg: "#dcfce7", border: "#86efac" },
  uploaded: { label: "Uploaded",       color: "#1d4ed8", bg: "#dbeafe", border: "#93c5fd" },
  pending:  { label: "Pending Review", color: "#92400e", bg: "#fef3c7", border: "#fcd34d" },
  missing:  { label: "Missing",        color: "#991b1b", bg: "#fee2e2", border: "#fca5a5" },
  invalid:  { label: "Invalid",        color: "#6b21a8", bg: "#f3e8ff", border: "#d8b4fe" },
};

// ── AI document verifier ──────────────────────────────────────────────────────
async function verifyDocumentWithAI(file, expectedDoc) {
  // Convert file to base64
  const base64 = await new Promise((res, rej) => {
    const reader = new FileReader();
    reader.onload = () => res(reader.result.split(",")[1]);
    reader.onerror = () => rej(new Error("Read failed"));
    reader.readAsDataURL(file);
  });

  const isImage = file.type.startsWith("image/");
  const isPDF   = file.type === "application/pdf";

  if (!isImage && !isPDF) {
    return { valid: false, reason: "Only image files and PDFs can be verified. Please upload a valid document." };
  }

  const mediaType = file.type;

  const prompt = `You are a document verification assistant for an HR portal.

The employee claims this document is: "${expectedDoc.label}"
Keywords associated with this document type: ${expectedDoc.keywords.join(", ")}

Examine the document carefully and determine:
1. Is this actually a "${expectedDoc.label}"?
2. What type of document does it appear to be?

Respond ONLY with a JSON object (no markdown, no extra text):
{
  "isCorrectDocument": true or false,
  "detectedDocumentType": "what you think this document actually is",
  "reason": "one concise sentence explaining why it is valid or invalid"
}`;

  const contentBlock = isImage
    ? { type: "image",    source: { type: "base64", media_type: mediaType, data: base64 } }
    : { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } };

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 300,
      messages: [{ role: "user", content: [contentBlock, { type: "text", text: prompt }] }],
    }),
  });

  const data = await response.json();
  const text = data.content?.find(b => b.type === "text")?.text || "";

  try {
    const clean = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(clean);
    return {
      valid:    parsed.isCorrectDocument,
      detected: parsed.detectedDocumentType,
      reason:   parsed.reason,
    };
  } catch {
    return { valid: false, reason: "Could not verify the document. Please try again." };
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function getCompletion(docs) {
  const done = Object.values(docs).filter(s => s === "verified" || s === "uploaded").length;
  return Math.round((done / DOCUMENTS.length) * 100);
}

function Avatar({ initials, size = 36, color = "#e0e7ff", text = "#3730a3" }) {
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: color, color: text, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: size * 0.35, flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 20, background: cfg.bg, color: cfg.color, border: `1px solid ${cfg.border}`, whiteSpace: "nowrap" }}>
      {cfg.label}
    </span>
  );
}

function ProgressBar({ pct, height = 6 }) {
  const color = pct === 100 ? "#16a34a" : pct >= 60 ? "#d97706" : "#dc2626";
  return (
    <div style={{ background: "#f1f5f9", borderRadius: 99, height, overflow: "hidden", width: "100%" }}>
      <div style={{ width: `${pct}%`, height: "100%", background: color, borderRadius: 99, transition: "width 0.4s ease" }} />
    </div>
  );
}

// ── Login ─────────────────────────────────────────────────────────────────────
function LoginScreen({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading]   = useState(false);

  function handleSubmit() {
    if (!username || !password) { setError("Please enter both username and password."); return; }
    setLoading(true); setError("");
    setTimeout(() => {
      const user = USERS.find(u => u.username === username && u.password === password);
      if (user) onLogin(user);
      else { setError("Invalid username or password. Please try again."); setLoading(false); }
    }, 600);
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'DM Sans', sans-serif" }}>
      <div style={{ width: 420, background: "#fff", borderRadius: 20, overflow: "hidden", boxShadow: "0 32px 80px rgba(0,0,0,0.4)" }}>
        <div style={{ background: "linear-gradient(135deg, #3730a3 0%, #6366f1 100%)", padding: "36px 40px 28px", textAlign: "center" }}>
          <div style={{ fontSize: 44, marginBottom: 6 }}>📁</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px" }}>DocuTrack</div>
          <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", marginTop: 4 }}>Employee Document Management</div>
        </div>
        <div style={{ padding: "32px 40px 36px" }}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>Username</label>
            <input value={username} onChange={e => { setUsername(e.target.value); setError(""); }} onKeyDown={e => e.key === "Enter" && handleSubmit()} placeholder="e.g. priya.sharma"
              style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: `1.5px solid ${error ? "#fca5a5" : "#e2e8f0"}`, fontSize: 14, outline: "none", boxSizing: "border-box" }} />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: "#374151", display: "block", marginBottom: 6 }}>Password</label>
            <div style={{ position: "relative" }}>
              <input type={showPass ? "text" : "password"} value={password} onChange={e => { setPassword(e.target.value); setError(""); }} onKeyDown={e => e.key === "Enter" && handleSubmit()} placeholder="Enter your password"
                style={{ width: "100%", padding: "10px 40px 10px 14px", borderRadius: 10, border: `1.5px solid ${error ? "#fca5a5" : "#e2e8f0"}`, fontSize: 14, outline: "none", boxSizing: "border-box" }} />
              <button onClick={() => setShowPass(p => !p)} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", fontSize: 16, color: "#94a3b8" }}>
                {showPass ? "🙈" : "👁"}
              </button>
            </div>
          </div>
          {error && <div style={{ background: "#fee2e2", color: "#991b1b", fontSize: 13, padding: "8px 12px", borderRadius: 8, marginBottom: 12, fontWeight: 500 }}>⚠ {error}</div>}
          <button onClick={handleSubmit} disabled={loading}
            style={{ width: "100%", padding: "12px", borderRadius: 10, background: loading ? "#a5b4fc" : "#3730a3", color: "#fff", fontWeight: 700, fontSize: 15, border: "none", cursor: loading ? "not-allowed" : "pointer", marginTop: 8 }}>
            {loading ? "Signing in…" : "Sign In →"}
          </button>
          <div style={{ marginTop: 24, background: "#f8fafc", borderRadius: 10, padding: "14px 16px", border: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>Demo Credentials</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
              {[{ role: "HR Admin", user: "hr.admin", pass: "hr123", c: "#0f766e", bg: "#f0fdfa" }, { role: "Employee", user: "priya.sharma", pass: "emp123", c: "#3730a3", bg: "#eef2ff" }].map(({ role, user, pass, c, bg }) => (
                <button key={role} onClick={() => { setUsername(user); setPassword(pass); setError(""); }}
                  style={{ background: bg, border: "none", borderRadius: 8, padding: "8px 10px", cursor: "pointer", textAlign: "left" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: c }}>{role}</div>
                  <div style={{ fontSize: 11, color: "#64748b", marginTop: 2 }}>{user}</div>
                </button>
              ))}
            </div>
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 8 }}>Click a card to auto-fill credentials</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── HR Dashboard Table View ───────────────────────────────────────────────────
function HRView({ employees, setEmployees }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState(null);

  const filtered = employees.filter(emp => {
    const m = emp.name.toLowerCase().includes(search.toLowerCase()) || emp.dept.toLowerCase().includes(search.toLowerCase());
    const p = getCompletion(emp.docs);
    if (filter === "complete")   return m && p === 100;
    if (filter === "incomplete") return m && p < 100;
    if (filter === "critical")   return m && p < 50;
    return m;
  });

  const totalVerified = employees.reduce((a, e) => a + Object.values(e.docs).filter(s => s === "verified").length, 0);
  const totalDocs     = employees.length * DOCUMENTS.length;
  const totalMissing  = employees.reduce((a, e) => a + Object.values(e.docs).filter(s => s === "missing").length, 0);
  const totalInvalid  = employees.reduce((a, e) => a + Object.values(e.docs).filter(s => s === "invalid").length, 0);
  const complete      = employees.filter(e => getCompletion(e.docs) === 100).length;

  function updateDocStatus(empId, docId, newStatus) {
    setEmployees(prev => prev.map(e => e.id === empId ? { ...e, docs: { ...e.docs, [docId]: newStatus } } : e));
    if (selected?.id === empId) setSelected(prev => ({ ...prev, docs: { ...prev.docs, [docId]: newStatus } }));
  }

  return (
    <div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 24 }}>
        {[
          { label: "Total Employees", value: employees.length, sub: "in system",     c: "#3730a3", bg: "#eef2ff" },
          { label: "Docs Verified",   value: totalVerified,    sub: `of ${totalDocs} total`, c: "#166534", bg: "#dcfce7" },
          { label: "Docs Missing",    value: totalMissing,     sub: "need action",   c: "#991b1b", bg: "#fee2e2" },
          { label: "Invalid Docs",    value: totalInvalid,     sub: "wrong document",c: "#6b21a8", bg: "#f3e8ff" },
        ].map(({ label, value, sub, c, bg }) => (
          <div key={label} style={{ background: bg, borderRadius: 12, padding: "14px 16px" }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: c, opacity: 0.7, textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 4 }}>{label}</div>
            <div style={{ fontSize: 28, fontWeight: 700, color: c, lineHeight: 1 }}>{value}</div>
            <div style={{ fontSize: 12, color: c, opacity: 0.6, marginTop: 2 }}>{sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 16, alignItems: "center" }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search employees or departments…"
          style={{ flex: 1, padding: "8px 12px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 14, background: "#fff", outline: "none" }} />
        {["all", "complete", "incomplete", "critical"].map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{ padding: "7px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600, border: "none", cursor: "pointer", background: filter === f ? "#3730a3" : "#f1f5f9", color: filter === f ? "#fff" : "#475569" }}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", overflow: "auto", marginBottom: selected ? 16 : 0 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed", minWidth: 900 }}>
          <colgroup>
            <col style={{ width: 180 }} /><col style={{ width: 110 }} />
            {DOCUMENTS.map(d => <col key={d.id} style={{ width: 90 }} />)}
            <col style={{ width: 100 }} />
          </colgroup>
          <thead>
            <tr style={{ background: "#f8fafc", borderBottom: "1px solid #e2e8f0" }}>
              <th style={{ padding: "11px 16px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" }}>Employee</th>
              <th style={{ padding: "11px 10px", textAlign: "left", fontSize: 11, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" }}>Department</th>
              {DOCUMENTS.map(d => (
                <th key={d.id} style={{ padding: "11px 6px", textAlign: "center", fontSize: 11, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  <div>{d.icon}</div><div style={{ fontSize: 9, marginTop: 2, lineHeight: 1.2 }}>{d.label}</div>
                </th>
              ))}
              <th style={{ padding: "11px 16px", textAlign: "center", fontSize: 11, fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.06em" }}>Progress</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((emp, idx) => {
              const pct = getCompletion(emp.docs);
              const isSelected = selected?.id === emp.id;
              const pctColor = pct === 100 ? "#166534" : pct >= 60 ? "#92400e" : "#991b1b";
              const pctBg    = pct === 100 ? "#dcfce7"  : pct >= 60 ? "#fef3c7"  : "#fee2e2";
              return (
                <tr key={emp.id} onClick={() => setSelected(isSelected ? null : emp)}
                  style={{ background: isSelected ? "#f0f4ff" : idx % 2 === 0 ? "#fff" : "#fafafa", borderBottom: "1px solid #f1f5f9", cursor: "pointer", transition: "background 0.1s" }}>
                  <td style={{ padding: "12px 16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <Avatar initials={emp.avatar} />
                      <span style={{ fontWeight: 600, fontSize: 14, color: "#1e293b" }}>{emp.name}</span>
                    </div>
                  </td>
                  <td style={{ padding: "12px 10px" }}><span style={{ fontSize: 12, color: "#64748b", fontWeight: 500 }}>{emp.dept}</span></td>
                  {DOCUMENTS.map(d => {
                    const s = emp.docs[d.id];
                    const cell = { verified: { bg: "#dcfce7", color: "#166534", label: "✓" }, uploaded: { bg: "#dbeafe", color: "#1d4ed8", label: "↑" }, pending: { bg: "#fef3c7", color: "#92400e", label: "…" }, missing: { bg: "#fee2e2", color: "#991b1b", label: "—" }, invalid: { bg: "#f3e8ff", color: "#6b21a8", label: "✕" } }[s];
                    return (
                      <td key={d.id} style={{ padding: "12px 6px", textAlign: "center" }}>
                        <span title={STATUS_CONFIG[s].label} style={{ display: "inline-block", fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6, background: cell.bg, color: cell.color, minWidth: 28 }}>{cell.label}</span>
                      </td>
                    );
                  })}
                  <td style={{ padding: "12px 16px", textAlign: "center" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, padding: "2px 10px", borderRadius: 20, background: pctBg, color: pctColor }}>{pct}%</span>
                      <ProgressBar pct={pct} height={4} />
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && <tr><td colSpan={13} style={{ padding: 32, textAlign: "center", color: "#94a3b8", fontSize: 14 }}>No employees match your search.</td></tr>}
          </tbody>
        </table>
      </div>

      {selected && (
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0", padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 20 }}>
            <Avatar initials={selected.avatar} size={48} />
            <div>
              <div style={{ fontWeight: 700, fontSize: 18, color: "#1e293b" }}>{selected.name}</div>
              <div style={{ fontSize: 13, color: "#64748b" }}>{selected.dept} · {getCompletion(selected.docs)}% complete</div>
            </div>
            <button onClick={() => setSelected(null)} style={{ marginLeft: "auto", background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "#94a3b8" }}>✕</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            {DOCUMENTS.map(doc => (
              <div key={doc.id} style={{ background: "#f8fafc", borderRadius: 10, padding: "12px 14px", border: "1px solid #e2e8f0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                  <span style={{ fontSize: 18 }}>{doc.icon}</span>
                  <span style={{ fontWeight: 600, fontSize: 13, color: "#334155" }}>{doc.label}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <StatusBadge status={selected.docs[doc.id]} />
                  <select value={selected.docs[doc.id]} onChange={e => { e.stopPropagation(); updateDocStatus(selected.id, doc.id, e.target.value); }} onClick={e => e.stopPropagation()}
                    style={{ fontSize: 11, padding: "2px 6px", borderRadius: 6, border: "1px solid #e2e8f0", background: "#fff", cursor: "pointer", marginLeft: "auto" }}>
                    <option value="missing">Missing</option>
                    <option value="uploaded">Uploaded</option>
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="invalid">Invalid</option>
                  </select>
                </div>
                {selected.docs[doc.id] === "invalid" && selected.reasons?.[doc.id] && (
                  <div style={{ marginTop: 8, fontSize: 11, color: "#6b21a8", background: "#f3e8ff", borderRadius: 6, padding: "5px 8px" }}>
                    ⚠ {selected.reasons[doc.id]}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── HR Employee List ──────────────────────────────────────────────────────────
function HREmployeeList({ employees, onSelect }) {
  const [search, setSearch] = useState("");
  const filtered = employees.filter(e =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.dept.toLowerCase().includes(search.toLowerCase())
  );
  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or department…"
          style={{ width: "100%", padding: "9px 14px", borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 14, background: "#fff", outline: "none", boxSizing: "border-box" }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
        {filtered.map(emp => {
          const pct      = getCompletion(emp.docs);
          const pctColor = pct === 100 ? "#166534" : pct >= 60 ? "#92400e" : "#991b1b";
          const pctBg    = pct === 100 ? "#dcfce7"  : pct >= 60 ? "#fef3c7"  : "#fee2e2";
          const missing  = Object.values(emp.docs).filter(s => s === "missing").length;
          const invalid  = Object.values(emp.docs).filter(s => s === "invalid").length;
          return (
            <div key={emp.id} onClick={() => onSelect(emp)}
              style={{ background: "#fff", borderRadius: 14, border: "1px solid #e2e8f0", padding: "18px 20px", cursor: "pointer" }}
              onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 4px 16px rgba(55,48,163,0.10)"; e.currentTarget.style.borderColor = "#a5b4fc"; }}
              onMouseLeave={e => { e.currentTarget.style.boxShadow = "none"; e.currentTarget.style.borderColor = "#e2e8f0"; }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                <Avatar initials={emp.avatar} size={44} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: "#1e293b" }}>{emp.name}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 1 }}>{emp.dept}</div>
                </div>
                <span style={{ marginLeft: "auto", fontSize: 12, fontWeight: 700, padding: "3px 10px", borderRadius: 20, background: pctBg, color: pctColor }}>{pct}%</span>
              </div>
              <ProgressBar pct={pct} height={5} />
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, fontSize: 12 }}>
                <span style={{ color: "#16a34a", fontWeight: 600 }}>✓ {Object.values(emp.docs).filter(s => s === "verified").length} verified</span>
                <div style={{ display: "flex", gap: 8 }}>
                  {invalid > 0 && <span style={{ color: "#6b21a8", fontWeight: 600 }}>⚠ {invalid} invalid</span>}
                  {missing > 0 ? <span style={{ color: "#dc2626", fontWeight: 600 }}>✕ {missing} missing</span> : <span style={{ color: "#64748b" }}>All submitted</span>}
                </div>
              </div>
              <div style={{ marginTop: 12, textAlign: "right" }}>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#3730a3" }}>Manage docs →</span>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && <div style={{ gridColumn: "1/-1", padding: 32, textAlign: "center", color: "#94a3b8", fontSize: 14 }}>No employees found.</div>}
      </div>
    </div>
  );
}

// ── Employee View (used by both employee login & HR impersonation) ─────────────
function EmployeeView({ employee, setEmployees, isHRMode = false, onBack }) {
  const fileRef   = useRef({});
  const [verifying, setVerifying] = useState(null);   // docId being verified
  const [toast, setToast]         = useState(null);

  function showToast(msg, type = "success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }

  function updateStatus(docId, newStatus, reason = null) {
    setEmployees(prev => prev.map(e => {
      if (e.id !== employee.id) return e;
      const reasons = { ...e.reasons };
      if (reason) reasons[docId] = reason;
      else delete reasons[docId];
      return { ...e, docs: { ...e.docs, [docId]: newStatus }, reasons };
    }));
  }

  async function handleUpload(docId, file) {
    const doc = DOCUMENTS.find(d => d.id === docId);
    setVerifying(docId);
    showToast(`Verifying your ${doc.label} with AI…`, "info");

    try {
      const result = await verifyDocumentWithAI(file, doc);
      if (result.valid) {
        updateStatus(docId, "uploaded");
        showToast(`✓ ${doc.label} uploaded — looks correct!`, "success");
      } else {
        updateStatus(docId, "invalid", result.reason);
        showToast(`✕ Wrong document detected. ${result.reason}`, "error");
      }
    } catch (err) {
      // Fallback: mark uploaded even if AI fails
      updateStatus(docId, "uploaded");
      showToast(`${doc.label} uploaded (verification unavailable).`, "success");
    } finally {
      setVerifying(null);
    }
  }

  const liveEmployee = employee; // passed from parent which uses live state
  const pct    = getCompletion(liveEmployee.docs);
  const counts = { verified: 0, uploaded: 0, pending: 0, missing: 0, invalid: 0 };
  Object.values(liveEmployee.docs).forEach(s => { if (counts[s] !== undefined) counts[s]++; });

  const toastColors = { success: "#16a34a", error: "#991b1b", info: "#1d4ed8" };

  return (
    <div>
      {toast && (
        <div style={{ position: "fixed", top: 20, right: 20, background: toastColors[toast.type] || "#1e293b", color: "#fff", padding: "12px 20px", borderRadius: 10, fontWeight: 600, fontSize: 13, zIndex: 999, boxShadow: "0 4px 16px rgba(0,0,0,0.2)", maxWidth: 360 }}>
          {toast.msg}
        </div>
      )}

      {isHRMode && onBack && (
        <button onClick={onBack} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 16, background: "none", border: "none", cursor: "pointer", fontSize: 14, fontWeight: 600, color: "#3730a3", padding: 0 }}>
          ← Back to employee list
        </button>
      )}

      {/* Profile banner */}
      <div style={{ background: "linear-gradient(135deg, #3730a3 0%, #6366f1 100%)", borderRadius: 14, padding: "24px 28px", marginBottom: 20, color: "#fff", display: "flex", alignItems: "center", gap: 20 }}>
        <Avatar initials={liveEmployee.avatar} size={60} color="rgba(255,255,255,0.2)" text="#fff" />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>{liveEmployee.name}</div>
          <div style={{ fontSize: 14, opacity: 0.8 }}>{liveEmployee.dept} Department
            {isHRMode && <span style={{ marginLeft: 10, fontSize: 12, background: "rgba(255,255,255,0.2)", padding: "2px 10px", borderRadius: 20, fontWeight: 600 }}>✏ HR Edit Mode</span>}
          </div>
          <div style={{ marginTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
              <span style={{ fontSize: 13, opacity: 0.9 }}>Document completion</span>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{pct}%</span>
            </div>
            <div style={{ background: "rgba(255,255,255,0.25)", borderRadius: 99, height: 8, overflow: "hidden" }}>
              <div style={{ width: `${pct}%`, height: "100%", background: "#fff", borderRadius: 99, transition: "width 0.4s" }} />
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, textAlign: "center" }}>
          {[["✅", counts.verified, "Verified"], ["📤", counts.uploaded, "Uploaded"], ["⏳", counts.pending, "Pending"], ["❌", counts.missing, "Missing"], ["⚠️", counts.invalid, "Invalid"]].map(([icon, n, lbl]) => (
            <div key={lbl} style={{ background: lbl === "Invalid" && n > 0 ? "rgba(216,180,254,0.3)" : "rgba(255,255,255,0.15)", borderRadius: 10, padding: "8px 12px" }}>
              <div style={{ fontSize: 16 }}>{icon}</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{n}</div>
              <div style={{ fontSize: 11, opacity: 0.75 }}>{lbl}</div>
            </div>
          ))}
        </div>
      </div>

      {/* AI verification notice */}
      {!isHRMode && (
        <div style={{ background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "10px 14px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "#1e40af" }}>
          <span style={{ fontSize: 18 }}>🤖</span>
          <span><strong>AI Document Verification:</strong> When you upload a file, our AI automatically checks it matches the expected document type. Wrong documents are flagged as Invalid.</span>
        </div>
      )}

      {/* Document cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        {DOCUMENTS.map(doc => {
          const status      = liveEmployee.docs[doc.id];
          const reason      = liveEmployee.reasons?.[doc.id];
          const isVerifying = verifying === doc.id;
          const canUpload   = !isHRMode && (status === "missing" || status === "invalid");
          const borderColor = { verified: "#86efac", uploaded: "#93c5fd", pending: "#fcd34d", missing: "#fca5a5", invalid: "#d8b4fe" }[status];

          return (
            <div key={doc.id} style={{ background: "#fff", borderRadius: 12, border: `1.5px solid ${borderColor}`, padding: 16, transition: "border-color 0.2s" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
                <div>
                  <span style={{ fontSize: 24 }}>{doc.icon}</span>
                  <div style={{ fontWeight: 700, fontSize: 14, color: "#1e293b", marginTop: 4 }}>{doc.label}</div>
                </div>
                <StatusBadge status={status} />
              </div>

              {/* HR mode: dropdown */}
              {isHRMode ? (
                <div>
                  <label style={{ fontSize: 11, fontWeight: 600, color: "#64748b", display: "block", marginBottom: 4 }}>Update status</label>
                  <select value={status} onChange={e => updateStatus(doc.id, e.target.value)}
                    style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 13, background: "#f8fafc", cursor: "pointer", fontWeight: 600, color: "#1e293b" }}>
                    <option value="missing">Missing</option>
                    <option value="uploaded">Uploaded</option>
                    <option value="pending">Pending Review</option>
                    <option value="verified">Verified</option>
                    <option value="invalid">Invalid</option>
                  </select>
                  {status === "invalid" && reason && (
                    <div style={{ marginTop: 8, fontSize: 11, color: "#6b21a8", background: "#f3e8ff", borderRadius: 6, padding: "5px 8px" }}>⚠ {reason}</div>
                  )}
                </div>
              ) : (
                <div>
                  {/* Status messages */}
                  {status === "verified" && <div style={{ fontSize: 12, color: "#166534", background: "#dcfce7", borderRadius: 8, padding: "6px 10px" }}>✓ Document verified by HR</div>}
                  {status === "uploaded" && <div style={{ fontSize: 12, color: "#1d4ed8", background: "#dbeafe", borderRadius: 8, padding: "6px 10px" }}>📤 Awaiting HR review</div>}
                  {status === "pending"  && <div style={{ fontSize: 12, color: "#92400e", background: "#fef3c7", borderRadius: 8, padding: "6px 10px" }}>⏳ Under review — action may be needed</div>}
                  {status === "invalid"  && (
                    <div style={{ fontSize: 12, color: "#6b21a8", background: "#f3e8ff", borderRadius: 8, padding: "8px 10px" }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>⚠ Wrong document uploaded</div>
                      {reason && <div style={{ opacity: 0.85 }}>{reason}</div>}
                      <div style={{ marginTop: 4, opacity: 0.7 }}>Please upload the correct document below.</div>
                    </div>
                  )}

                  {/* Upload button */}
                  {canUpload && (
                    <div style={{ marginTop: status === "invalid" ? 8 : 0 }}>
                      <input ref={el => fileRef.current[doc.id] = el} type="file" accept="image/*,application/pdf" style={{ display: "none" }}
                        onChange={e => { const f = e.target.files?.[0]; if (f) handleUpload(doc.id, f); e.target.value = ""; }} />
                      <button onClick={() => fileRef.current[doc.id]?.click()} disabled={!!verifying}
                        style={{ width: "100%", padding: 8, borderRadius: 8, border: `1.5px dashed ${isVerifying ? "#d8b4fe" : status === "invalid" ? "#d8b4fe" : "#fca5a5"}`, background: isVerifying ? "#faf5ff" : "transparent", cursor: verifying ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600, color: isVerifying ? "#6b21a8" : status === "invalid" ? "#6b21a8" : "#dc2626" }}>
                        {isVerifying ? "🤖 Verifying…" : status === "invalid" ? "⬆ Re-upload Correct Document" : "⬆ Upload Document"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [authUser, setAuthUser]     = useState(null);
  const [activeView, setActiveView] = useState(null);
  const [employees, setEmployees]   = useState(INITIAL_EMPLOYEES);
  const [hrSelectedEmp, setHrSelectedEmp] = useState(null);

  function handleLogin(user) { setAuthUser(user); setActiveView(user.role === "hr" ? "hr" : "employee"); }
  function handleLogout()    { setAuthUser(null); setActiveView(null); setHrSelectedEmp(null); }
  function handleViewToggle(v) { setActiveView(v); setHrSelectedEmp(null); }

  if (!authUser) return <LoginScreen onLogin={handleLogin} />;

  const isHR           = authUser.role === "hr";
  const currentEmployee = employees.find(e => e.id === authUser.empId) || employees[0];
  const liveHrEmp      = hrSelectedEmp ? employees.find(e => e.id === hrSelectedEmp.id) : null;

  let pageTitle, pageSubtitle;
  if (activeView === "hr") {
    pageTitle    = "Employee Documents Overview";
    pageSubtitle = "Click any employee row to view and manage their document status.";
  } else if (isHR && activeView === "employee") {
    pageTitle    = liveHrEmp ? liveHrEmp.name : "Employee View";
    pageSubtitle = liveHrEmp ? `Editing documents on behalf of ${liveHrEmp.name} · ${liveHrEmp.dept}` : "Select an employee to view and manage their documents.";
  } else {
    pageTitle    = "My Documents";
    pageSubtitle = "Upload your documents and track verification progress.";
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", fontFamily: "'DM Sans', sans-serif" }}>
      <div style={{ background: "#fff", borderBottom: "1px solid #e2e8f0", padding: "14px 32px", display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: "#1e293b" }}>📁 DocuTrack</div>
        {isHR && (
          <div style={{ marginLeft: 24, display: "flex", gap: 4, background: "#f1f5f9", borderRadius: 10, padding: 4 }}>
            {[{ v: "hr", label: "🏢 HR Dashboard" }, { v: "employee", label: "👤 Employee View" }].map(({ v, label }) => (
              <button key={v} onClick={() => handleViewToggle(v)}
                style={{ padding: "6px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, background: activeView === v ? "#fff" : "transparent", color: activeView === v ? "#3730a3" : "#64748b", boxShadow: activeView === v ? "0 1px 4px rgba(0,0,0,0.08)" : "none" }}>
                {label}
              </button>
            ))}
          </div>
        )}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: isHR ? "#f0fdfa" : "#eef2ff", borderRadius: 8, padding: "6px 12px" }}>
            <Avatar initials={authUser.avatar} size={26} color={isHR ? "#ccfbf1" : "#e0e7ff"} text={isHR ? "#0f766e" : "#3730a3"} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: isHR ? "#0f766e" : "#3730a3", lineHeight: 1 }}>{authUser.name}</div>
              <div style={{ fontSize: 11, color: "#94a3b8", lineHeight: 1.2 }}>{isHR ? "HR Admin" : "Employee"}</div>
            </div>
          </div>
          <button onClick={handleLogout} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #fca5a5", background: "transparent", cursor: "pointer", fontSize: 13, color: "#dc2626", fontWeight: 600 }}>Sign Out</button>
        </div>
      </div>

      <div style={{ padding: "28px 32px", maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "#1e293b", margin: 0 }}>{pageTitle}</h2>
            {isHR && activeView === "employee" && liveHrEmp && (
              <span style={{ fontSize: 12, background: "#fef3c7", color: "#92400e", border: "1px solid #fcd34d", borderRadius: 20, padding: "2px 10px", fontWeight: 600 }}>✏ HR Edit Mode</span>
            )}
          </div>
          <p style={{ color: "#64748b", fontSize: 14, margin: 0 }}>{pageSubtitle}</p>
        </div>

        {activeView === "hr" && <HRView employees={employees} setEmployees={setEmployees} />}
        {activeView === "employee" && isHR && !liveHrEmp && <HREmployeeList employees={employees} onSelect={emp => setHrSelectedEmp(emp)} />}
        {activeView === "employee" && isHR && liveHrEmp && <EmployeeView employee={liveHrEmp} setEmployees={setEmployees} isHRMode={true} onBack={() => setHrSelectedEmp(null)} />}
        {activeView === "employee" && !isHR && <EmployeeView employee={currentEmployee} setEmployees={setEmployees} isHRMode={false} />}
      </div>
    </div>
  );
}
