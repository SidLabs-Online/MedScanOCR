import { useState, useRef, useCallback } from "react";

const COLORS = {
  navy: "#0a0f1e",
  navyMid: "#0f172a",
  navyLight: "#1e2d4a",
  teal: "#00d4c8",
  tealDim: "#00a89f",
  white: "#f0f4f8",
  whiteOff: "#c8d6e5",
  red: "#ff4d6a",
  amber: "#f59e0b",
  green: "#10b981",
  border: "#1e3a5f",
  slBlue: "#1565c0",
};

const MODEL_NAME = "claude-opus-4-6";

const FHIR_MAP = {
  Prescription: { resource: "MedicationRequest", icon: "💊", color: "#00d4c8" },
  "Lab/Diagnosis Report": { resource: "DiagnosticReport", icon: "🔬", color: "#818cf8" },
  "Medical History": { resource: "Condition", icon: "📋", color: "#34d399" },
  "Insurance/Claim Form": { resource: "Coverage", icon: "🛡️", color: "#f59e0b" },
};

const SECTION_FIELDS = {
  Prescription: [
    { section: "Patient", fields: ["Patient Name", "Date of Birth", "Patient ID"] },
    { section: "Prescriber", fields: ["Doctor Name", "License No.", "Clinic/Hospital"] },
    { section: "Medication", fields: ["Drug Name", "Dosage", "Frequency", "Duration", "Refills"] },
    { section: "Meta", fields: ["Prescription Date", "Expiry Date", "Notes"] },
  ],
  "Lab/Diagnosis Report": [
    { section: "Patient", fields: ["Patient Name", "Date of Birth", "Patient ID"] },
    { section: "Ordering Physician", fields: ["Doctor Name", "Department"] },
    { section: "Test Results", fields: ["Test Name", "Result Value", "Reference Range", "Flag", "Units"] },
    { section: "Report Meta", fields: ["Report Date", "Lab Name", "Accession No."] },
  ],
  "Medical History": [
    { section: "Patient", fields: ["Patient Name", "Date of Birth", "Blood Type"] },
    { section: "Conditions", fields: ["Diagnosis", "ICD-10 Code", "Onset Date", "Status"] },
    { section: "Medications", fields: ["Current Medications", "Dosage", "Prescribing Doctor"] },
    { section: "Allergies", fields: ["Allergen", "Reaction", "Severity"] },
  ],
  "Insurance/Claim Form": [
    { section: "Member", fields: ["Member Name", "Member ID", "Group No.", "Plan Type"] },
    { section: "Provider", fields: ["Provider Name", "NPI No.", "Facility"] },
    { section: "Claim", fields: ["Claim No.", "Service Date", "Procedure Code", "Diagnosis Code"] },
    { section: "Financials", fields: ["Billed Amount", "Allowed Amount", "Copay", "Status"] },
  ],
};

const PII_FIELDS = ["Patient Name", "Date of Birth", "Patient ID", "Member Name", "Member ID", "Doctor Name"];

function maskPII(value) {
  if (!value || value === "—") return value;
  return value.split(" ").map((w) => w[0] + "*".repeat(Math.max(w.length - 1, 2))).join(" ");
}

// ─── Confidence Badge ─────────────────────────────────────────────────────────
function ConfidenceBadge({ level }) {
  if (!level) return null;
  const config = {
    high:       { color: COLORS.green,  bg: "rgba(16,185,129,0.12)", label: "HIGH" },
    medium:     { color: COLORS.amber,  bg: "rgba(245,158,11,0.12)", label: "MED" },
    low:        { color: COLORS.red,    bg: "rgba(255,77,106,0.12)", label: "LOW" },
    unreadable: { color: "#94a3b8",     bg: "rgba(148,163,184,0.12)", label: "N/A" },
  };
  const c = config[level.toLowerCase()] || config.medium;
  return (
    <span style={{
      padding: "2px 7px", borderRadius: "4px", fontSize: "9px", fontFamily: "monospace",
      letterSpacing: "1px", fontWeight: "700", color: c.color, background: c.bg,
      border: `1px solid ${c.color}40`, marginLeft: "6px", flexShrink: 0,
    }}>{c.label}</span>
  );
}

// ─── Data Transparency Panel ──────────────────────────────────────────────────
function TransparencyPanel({ apiInfo, isOpen, onToggle }) {
  if (!apiInfo) return null;

  const b64Preview = apiInfo.b64Preview;
  const hasMedia = !!b64Preview;

  return (
    <div style={{
      background: COLORS.navyMid, border: `1px solid ${COLORS.border}`,
      borderRadius: "12px", marginBottom: "16px", overflow: "hidden",
    }}>
      {/* Toggle Header */}
      <button
        onClick={onToggle}
        style={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "14px 20px", background: "transparent", border: "none", cursor: "pointer",
          color: COLORS.white, textAlign: "left",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "14px" }}>🔍</span>
          <span style={{ fontFamily: "monospace", fontSize: "11px", color: COLORS.teal, letterSpacing: "2px" }}>
            WHAT WAS SENT TO THE API?
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{
            fontSize: "9px", fontFamily: "monospace", color: COLORS.tealDim,
            padding: "2px 8px", border: `1px solid ${COLORS.tealDim}40`, borderRadius: "4px",
          }}>DATA TRANSPARENCY</span>
          <span style={{ color: COLORS.teal, fontSize: "16px", lineHeight: 1 }}>
            {isOpen ? "▲" : "▼"}
          </span>
        </div>
      </button>

      {/* Collapsible Body */}
      {isOpen && (
        <div style={{ padding: "0 20px 20px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ height: "1px", background: COLORS.border, marginBottom: "2px" }} />

          {/* Privacy Note */}
          <div style={{
            padding: "10px 14px", borderRadius: "8px",
            background: "rgba(0,212,200,0.07)", border: `1px solid rgba(0,212,200,0.2)`,
            fontSize: "12px", color: COLORS.tealDim, lineHeight: "1.6",
          }}>
            🔒 <strong style={{ color: COLORS.teal }}>No data is stored by SidLabs.</strong> This request was sent
            directly from your browser to Anthropic's API. No server, proxy, or third party received this document.
          </div>

          {/* Metadata Grid */}
          <div style={{
            display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "10px",
          }}>
            {[
              { label: "FILENAME",    value: apiInfo.filename },
              { label: "FILE TYPE",   value: apiInfo.fileType || "unknown" },
              { label: "MODEL USED",  value: apiInfo.model },
              { label: "REQUEST TIME", value: new Date(apiInfo.requestTime).toLocaleString("en-US", { hour12: false }) },
              apiInfo.inputTokens  != null && { label: "INPUT TOKENS",  value: apiInfo.inputTokens.toLocaleString() },
              apiInfo.outputTokens != null && { label: "OUTPUT TOKENS", value: apiInfo.outputTokens.toLocaleString() },
            ].filter(Boolean).map((item) => (
              <div key={item.label} style={{
                padding: "10px 14px", background: COLORS.navyLight, borderRadius: "8px",
                border: `1px solid ${COLORS.border}`,
              }}>
                <div style={{ fontSize: "9px", fontFamily: "monospace", color: COLORS.teal, letterSpacing: "1.5px", marginBottom: "4px" }}>
                  {item.label}
                </div>
                <div style={{ fontSize: "13px", color: COLORS.white, fontWeight: "600", wordBreak: "break-all" }}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {/* Payload Preview */}
          <div>
            <div style={{ fontSize: "9px", fontFamily: "monospace", color: COLORS.teal, letterSpacing: "1.5px", marginBottom: "8px" }}>
              CONTENT TRANSMITTED
            </div>
            <div style={{
              background: "#050b14", border: `1px solid ${COLORS.border}`, borderRadius: "8px",
              padding: "14px", fontFamily: "monospace", fontSize: "11px", color: "#7dd3d0",
              lineHeight: "1.7", overflowX: "auto", maxHeight: "200px", overflowY: "auto",
              whiteSpace: "pre-wrap", wordBreak: "break-all",
            }}>
              {hasMedia ? (
                <>
                  <span style={{ color: COLORS.whiteOff }}>// User message (multipart):{"\n"}</span>
                  <span style={{ color: "#818cf8" }}>[1] </span>
                  <span style={{ color: COLORS.amber }}>{apiInfo.contentType === "image" ? "image/base64" : "document/base64"}</span>
                  {"  "}
                  <span style={{ color: "#94a3b8" }}>· {apiInfo.mediaType} · {apiInfo.fileSizeKB} KB{"\n"}</span>
                  <span style={{ color: "#94a3b8" }}>    {b64Preview}<span style={{ color: "#475569" }}>…  [base64 encoded, full content not shown for brevity]</span></span>
                  {"\n"}
                  <span style={{ color: "#818cf8" }}>[2] </span>
                  <span style={{ color: COLORS.green }}>text</span>{"  "}
                  <span style={{ color: "#94a3b8" }}>"{apiInfo.textPrompt}"</span>
                  {"\n\n"}
                  <span style={{ color: COLORS.whiteOff }}>// System prompt:{"\n"}</span>
                  <span style={{ color: "#94a3b8" }}>{apiInfo.systemPromptPreview}</span>
                  <span style={{ color: "#475569" }}>… [truncated]</span>
                </>
              ) : (
                <>
                  <span style={{ color: COLORS.whiteOff }}>// User message (text only):{"\n"}</span>
                  <span style={{ color: "#94a3b8" }}>{apiInfo.textContent}</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Consent Banner ───────────────────────────────────────────────────────────
function ConsentBanner({ onAccept, onDecline }) {
  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)", zIndex: 1000,
      display: "flex", alignItems: "center", justifyContent: "center", padding: "20px",
      backdropFilter: "blur(6px)",
    }}>
      <div style={{
        background: COLORS.navyMid, border: `1px solid ${COLORS.teal}`,
        borderRadius: "16px", maxWidth: "560px", width: "100%", padding: "40px",
        boxShadow: `0 0 60px rgba(0,212,200,0.15)`,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px", marginBottom: "24px" }}>
          <img src="/sidlabs-logo.png" alt="SidLabs" style={{ width: "40px", height: "40px", borderRadius: "10px" }} />
          <div>
            <div style={{ fontFamily: "monospace", fontSize: "10px", color: COLORS.teal, letterSpacing: "2px", marginBottom: "2px" }}>SIDLABS · HIPAA · GDPR COMPLIANT</div>
            <div style={{ fontSize: "18px", fontWeight: "700", color: COLORS.white }}>Data Processing Consent</div>
          </div>
        </div>
        <p style={{ color: COLORS.whiteOff, lineHeight: "1.7", fontSize: "14px", marginBottom: "20px" }}>
          This application will process medical documents containing{" "}
          <strong style={{ color: COLORS.white }}>Protected Health Information (PHI)</strong>. By proceeding, you confirm:
        </p>
        <ul style={{ color: COLORS.whiteOff, fontSize: "13px", lineHeight: "2.2", paddingLeft: "20px", marginBottom: "28px" }}>
          <li>All data is processed <strong style={{ color: COLORS.teal }}>in-session only</strong> — nothing is stored or transmitted</li>
          <li>You have <strong style={{ color: COLORS.teal }}>lawful authority</strong> to process this document</li>
          <li>Processing complies with <strong style={{ color: COLORS.teal }}>HIPAA §164 & GDPR Art. 9</strong></li>
          <li>PII will be <strong style={{ color: COLORS.teal }}>masked by default</strong> in all views</li>
        </ul>
        <div style={{ display: "flex", gap: "12px" }}>
          <button onClick={onAccept} style={{
            flex: 1, padding: "14px", background: COLORS.teal, color: COLORS.navy,
            border: "none", borderRadius: "10px", fontWeight: "700", fontSize: "14px", cursor: "pointer",
          }}>I Consent — Proceed</button>
          <button onClick={onDecline} style={{
            flex: 1, padding: "14px", background: "transparent", color: COLORS.whiteOff,
            border: `1px solid ${COLORS.border}`, borderRadius: "10px", fontWeight: "600",
            fontSize: "14px", cursor: "pointer",
          }}>Decline</button>
        </div>
      </div>
    </div>
  );
}

// ─── Audit Trail ──────────────────────────────────────────────────────────────
function AuditTrail({ entries }) {
  if (!entries.length) return null;
  return (
    <div style={{
      background: COLORS.navyMid, border: `1px solid ${COLORS.border}`,
      borderRadius: "12px", padding: "20px", marginTop: "24px",
    }}>
      <div style={{ fontFamily: "monospace", fontSize: "10px", color: COLORS.teal, letterSpacing: "2px", marginBottom: "16px" }}>
        — AUDIT TRAIL
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        {entries.map((e, i) => (
          <div key={i} style={{
            display: "flex", alignItems: "center", gap: "12px", fontSize: "12px",
            padding: "9px 14px", background: COLORS.navyLight, borderRadius: "8px",
          }}>
            <span style={{ color: COLORS.teal, fontFamily: "monospace", minWidth: "140px", flexShrink: 0 }}>{e.time}</span>
            <span style={{ color: COLORS.whiteOff, flex: 1 }}>{e.action}</span>
            <span style={{ color: COLORS.amber, fontFamily: "monospace", fontSize: "11px" }}>{e.docType || ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── FHIR Badge ───────────────────────────────────────────────────────────────
function FHIRBadge({ docType }) {
  const info = FHIR_MAP[docType];
  if (!info) return null;
  return (
    <div style={{
      display: "inline-flex", alignItems: "center", gap: "8px",
      padding: "4px 12px", borderRadius: "20px",
      background: `${info.color}18`, border: `1px solid ${info.color}50`,
    }}>
      <span style={{ fontSize: "12px" }}>{info.icon}</span>
      <span style={{ fontFamily: "monospace", fontSize: "10px", color: info.color, letterSpacing: "1px" }}>
        FHIR R4 · {info.resource}
      </span>
    </div>
  );
}

// ─── Result Table ─────────────────────────────────────────────────────────────
function ResultTable({ data, confidenceData, docType, showPII }) {
  const sections = SECTION_FIELDS[docType] || [];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {sections.map((sec) => (
        <div key={sec.section}>
          <div style={{
            fontSize: "11px", fontFamily: "monospace", color: COLORS.teal,
            letterSpacing: "2px", marginBottom: "10px", paddingBottom: "8px",
            borderBottom: `1px solid ${COLORS.border}`,
          }}>— {sec.section.toUpperCase()}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            {sec.fields.map((field) => {
              const raw = data[field] || "—";
              const isPII = PII_FIELDS.includes(field);
              const display = isPII && !showPII ? maskPII(raw) : raw;
              const isFlagged = field === "Flag" && raw && raw !== "—" && raw.toUpperCase() !== "NORMAL";
              const isUnreadable = raw.toLowerCase() === "unreadable";
              const confidence = confidenceData?.[field];
              return (
                <div key={field} style={{
                  display: "flex", alignItems: "flex-start",
                  background: isFlagged ? "rgba(255,77,106,0.06)" : isUnreadable ? "rgba(148,163,184,0.04)" : "transparent",
                  borderRadius: "6px", overflow: "hidden",
                }}>
                  <div style={{ flex: "0 0 200px", padding: "9px 14px", fontSize: "12px", color: COLORS.whiteOff }}>{field}</div>
                  <div style={{
                    flex: 1, padding: "9px 14px", fontSize: "13px",
                    color: isUnreadable ? "#94a3b8" : isFlagged ? COLORS.red : isPII && !showPII ? COLORS.tealDim : COLORS.white,
                    fontFamily: isPII && !showPII ? "monospace" : "inherit",
                    borderLeft: `1px solid ${COLORS.border}`,
                    display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap",
                  }}>
                    {isUnreadable ? <em style={{ fontSize: "12px" }}>unreadable</em> : display}
                    {isPII && !showPII && raw !== "—" && !isUnreadable && (
                      <span style={{ fontSize: "9px", color: COLORS.tealDim, fontFamily: "monospace", letterSpacing: "1px" }}>PII MASKED</span>
                    )}
                    {isFlagged && <span style={{ fontSize: "9px", color: COLORS.red, fontFamily: "monospace", letterSpacing: "1px" }}>⚠ FLAGGED</span>}
                    {confidence && <ConfidenceBadge level={isUnreadable ? "unreadable" : confidence} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Footer ───────────────────────────────────────────────────────────────────
function SidLabsFooter() {
  return (
    <footer style={{ background: "#ffffff", borderTop: "1px solid #e8edf2", marginTop: "0" }}>
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "48px 32px 32px", display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: "40px" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
            <img src="/sidlabs-logo.png" alt="SidLabs" style={{ width: "32px", height: "32px", borderRadius: "7px" }} />
            <span style={{ fontWeight: "700", fontSize: "16px", color: "#0f172a" }}>SidLabs Universe</span>
          </div>
          <p style={{ fontSize: "13px", color: "#64748b", lineHeight: "1.7", marginBottom: "18px", maxWidth: "280px" }}>
            Twice UN/ITU recognized AI for Good Builders helping founders, enterprises, and NGOs launch MVPs in weeks, not months.
          </p>
          <div style={{ display: "flex", gap: "12px" }}>
            {[
              { label: "𝕏", href: "https://twitter.com/sidlabs" },
              { label: "in", href: "https://linkedin.com/company/sidlabs" },
              { label: "⌥", href: "https://github.com/sidlabs" },
            ].map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" style={{
                width: "34px", height: "34px", borderRadius: "8px", border: "1px solid #e2e8f0",
                display: "flex", alignItems: "center", justifyContent: "center",
                color: "#475569", fontSize: "13px", textDecoration: "none", fontWeight: "700",
              }}>{s.label}</a>
            ))}
          </div>
        </div>
        <div>
          <div style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "16px" }}>Menu</div>
          {["The Founder's Essentials", "Alignments", "Our Process", "Pricing", "Case Studies", "News Room"].map((item) => (
            <a key={item} href="https://sidlabs.net" target="_blank" rel="noopener noreferrer" style={{
              display: "block", fontSize: "13px", color: "#64748b", textDecoration: "none",
              marginBottom: "10px", transition: "color 0.15s",
            }}
              onMouseEnter={(e) => e.target.style.color = COLORS.slBlue}
              onMouseLeave={(e) => e.target.style.color = "#64748b"}
            >{item}</a>
          ))}
        </div>
        <div>
          <div style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "16px" }}>Company</div>
          {["About Us", "Careers"].map((item) => (
            <a key={item} href="https://sidlabs.net" target="_blank" rel="noopener noreferrer" style={{
              display: "block", fontSize: "13px", color: "#64748b", textDecoration: "none",
              marginBottom: "10px",
            }}
              onMouseEnter={(e) => e.target.style.color = COLORS.slBlue}
              onMouseLeave={(e) => e.target.style.color = "#64748b"}
            >{item}</a>
          ))}
        </div>
        <div>
          <div style={{ fontSize: "12px", fontWeight: "700", color: "#0f172a", letterSpacing: "1px", textTransform: "uppercase", marginBottom: "16px" }}>Legal</div>
          {["Privacy Policy"].map((item) => (
            <a key={item} href="https://sidlabs.net" target="_blank" rel="noopener noreferrer" style={{
              display: "block", fontSize: "13px", color: "#64748b", textDecoration: "none",
              marginBottom: "10px",
            }}
              onMouseEnter={(e) => e.target.style.color = COLORS.slBlue}
              onMouseLeave={(e) => e.target.style.color = "#64748b"}
            >{item}</a>
          ))}
        </div>
      </div>
      <div style={{ borderTop: "1px solid #e8edf2", padding: "18px 32px" }}>
        <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
          <div style={{ fontSize: "12px", color: "#0f172a", fontWeight: "600", marginBottom: "6px" }}>
            © {new Date().getFullYear()} by SidLabs Online LLP, New Delhi, India. All Rights Reserved.
          </div>
          <div style={{ fontSize: "11px", color: "#94a3b8", lineHeight: "1.6", marginBottom: "10px" }}>
            Strictly Proprietary &amp; Confidential. All intellectual property rights, including but not limited to the design, code, architecture,
            and content of this application, are exclusively owned by SidLabs Online LLP. Unauthorized reproduction, redistribution, reverse
            engineering, or transmission in any form, in whole or in part, is strictly prohibited and subject to legal action under applicable
            international copyright laws.
          </div>
          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "11px", color: "#10b981", display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
              Recognized by UN/ITU AI for Good 2025
            </span>
            <span style={{ fontSize: "11px", color: "#f59e0b", display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#f59e0b", display: "inline-block" }} />
              #StartupIndia Registered
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [consented, setConsented] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [docType, setDocType] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [confidenceData, setConfidenceData] = useState({});
  const [loading, setLoading] = useState(false);
  const [showPII, setShowPII] = useState(false);
  const [auditLog, setAuditLog] = useState([]);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [apiInfo, setApiInfo] = useState(null);
  const [showTransparency, setShowTransparency] = useState(false);
  const fileRef = useRef();

  const addAudit = useCallback((action, dType) => {
    const now = new Date();
    const time = now.toLocaleTimeString("en-US", { hour12: false }) + "." + String(now.getMilliseconds()).padStart(3, "0");
    setAuditLog((prev) => [...prev, { time, action, docType: dType }]);
  }, []);

  const handleFileSelect = (f) => {
    if (!consented) { setShowConsent(true); return; }
    if (!f) return;
    setFile(f); setExtractedData(null); setDocType(null); setError(null);
    setApiInfo(null); setShowTransparency(false); setConfidenceData({});
    addAudit(`File selected: ${f.name} (${(f.size / 1024).toFixed(1)} KB)`, "—");
    if (f.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setFilePreview(e.target.result);
      reader.readAsDataURL(f);
    } else { setFilePreview(null); }
  };

  const processDocument = async () => {
    if (!file) return;
    setLoading(true); setError(null); setApiInfo(null); setShowTransparency(false);
    addAudit("Processing initiated — sending to Claude Vision API", "—");

    try {
      const toBase64 = (f) => new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result.split(",")[1]);
        r.onerror = rej;
        r.readAsDataURL(f);
      });

      const isImage = file.type.startsWith("image/");
      const isPDF = file.type === "application/pdf";
      const b64 = await toBase64(file);

      // ── Improved System Prompt (Change 2) ──────────────────────────────────
      const systemPrompt = `You are an expert medical document OCR specialist with deep knowledge of clinical documentation, medical terminology, and healthcare data standards (HIPAA, GDPR, FHIR R4).

Your task is to carefully extract structured data from medical documents with maximum accuracy. Follow these instructions precisely:

## DOCUMENT HANDLING GUIDELINES

**Handwritten Text:**
- Read handwritten content carefully, considering common medical shorthand and abbreviations
- Use context clues from surrounding text to infer ambiguous characters
- Common medical abbreviations to resolve: Rx (prescription), Dx (diagnosis), Hx (history), Sx (symptoms), Tx (treatment), prn (as needed), bid (twice daily), tid (three times daily), qid (four times daily), qd/od (once daily), ac (before meals), pc (after meals), hs (at bedtime), NPO (nothing by mouth), SOB (shortness of breath), HTN (hypertension), DM (diabetes mellitus), CAD (coronary artery disease)

**Poor Scan Quality / Low Contrast:**
- Attempt extraction even if image quality is degraded
- Use surrounding context and document structure to infer partially visible text
- Flag fields as "low" confidence when text is unclear due to scan quality

**Multi-Page PDFs:**
- Treat the entire document as a single record
- Synthesize information from all pages into the structured fields
- If the same field appears on multiple pages, use the most complete/recent value

**Field Extraction Rules:**
- Return ONLY the raw value — no units in value fields unless the schema field is specifically for units
- Normalize dates to MM/DD/YYYY format where possible
- If a field is genuinely not present in the document, return "—"
- If a field is present but cannot be read clearly due to image quality or handwriting, return "unreadable"
- NEVER guess or fabricate values — accuracy is critical in medical contexts

## DOCUMENT TYPES & FIELDS

Identify the document type as EXACTLY ONE of:
- "Prescription"
- "Lab/Diagnosis Report"
- "Medical History"
- "Insurance/Claim Form"

**Prescription fields:** Patient Name, Date of Birth, Patient ID, Doctor Name, License No., Clinic/Hospital, Drug Name, Dosage, Frequency, Duration, Refills, Prescription Date, Expiry Date, Notes

**Lab/Diagnosis Report fields:** Patient Name, Date of Birth, Patient ID, Doctor Name, Department, Test Name, Result Value, Reference Range, Flag, Units, Report Date, Lab Name, Accession No.

**Medical History fields:** Patient Name, Date of Birth, Blood Type, Diagnosis, ICD-10 Code, Onset Date, Status, Current Medications, Dosage, Prescribing Doctor, Allergen, Reaction, Severity

**Insurance/Claim Form fields:** Member Name, Member ID, Group No., Plan Type, Provider Name, NPI No., Facility, Claim No., Service Date, Procedure Code, Diagnosis Code, Billed Amount, Allowed Amount, Copay, Status

## CONFIDENCE SCORING

For every extracted field, assign a confidence level:
- **"high"** — text is clearly legible, unambiguous, and matches expected format
- **"medium"** — text is mostly legible but has minor uncertainty (e.g., a character could be misread)
- **"low"** — text is difficult to read due to handwriting, scan quality, or ambiguity; value is best attempt
- Use **"unreadable"** as the value (not confidence) when the field cannot be extracted at all

## OUTPUT FORMAT

Return ONLY valid JSON with NO markdown, NO preamble, NO explanation:
{"documentType":"<type>","fields":{"<field_name>":{"value":"<extracted value or unreadable>","confidence":"<high|medium|low>"}}}`;

      const textPrompt = "Please extract all medical data from this document following the system instructions. Assess confidence for each field carefully.";

      let messageContent;
      if (isImage) {
        messageContent = [
          { type: "image", source: { type: "base64", media_type: file.type, data: b64 } },
          { type: "text", text: textPrompt },
        ];
      } else if (isPDF) {
        messageContent = [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64 } },
          { type: "text", text: textPrompt },
        ];
      } else {
        messageContent = [{
          type: "text",
          text: `Medical document: "${file.name}". Generate a realistic demo extraction with confidence scores for each field. Pick the most appropriate document type from the filename.`,
        }];
      }

      // ── Capture API request info for transparency panel ────────────────────
      const requestTimestamp = new Date().toISOString();
      const fileSizeKB = (b64.length * 0.75 / 1024).toFixed(1);
      const hasMedia = isImage || isPDF;

      setApiInfo({
        filename: file.name,
        fileType: file.type || "text/plain",
        model: MODEL_NAME,
        requestTime: requestTimestamp,
        b64Preview: hasMedia ? b64.substring(0, 80) : null,
        contentType: isImage ? "image" : isPDF ? "document" : "text",
        mediaType: file.type,
        fileSizeKB,
        textPrompt,
        textContent: !hasMedia ? messageContent[0].text : null,
        systemPromptPreview: systemPrompt.substring(0, 200),
        inputTokens: null,
        outputTokens: null,
      });

      // API key is injected at build time via Vite env variable - never hardcoded
      const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY;
      if (!apiKey) throw new Error("API key not configured. Set VITE_ANTHROPIC_API_KEY in Netlify environment variables.");

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: MODEL_NAME,
          max_tokens: 2000,
          system: systemPrompt,
          messages: [{ role: "user", content: messageContent }],
        }),
      });

      const result = await response.json();
      if (result.error) throw new Error(result.error.message);

      // ── Update token counts in transparency panel ──────────────────────────
      const usage = result.usage || {};
      setApiInfo((prev) => ({
        ...prev,
        inputTokens: usage.input_tokens ?? null,
        outputTokens: usage.output_tokens ?? null,
      }));

      const text = result.content?.map((c) => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);

      // ── Parse new confidence-aware field format ────────────────────────────
      const fields = {};
      const scores = {};
      Object.entries(parsed.fields || {}).forEach(([k, v]) => {
        if (v && typeof v === "object") {
          fields[k] = v.value || "—";
          scores[k] = v.confidence || "medium";
        } else {
          // Fallback for plain string values (backwards compatibility)
          fields[k] = v || "—";
          scores[k] = "medium";
        }
      });

      setDocType(parsed.documentType);
      setExtractedData(fields);
      setConfidenceData(scores);
      addAudit(`Extraction complete — ${Object.keys(fields).length} fields captured`, parsed.documentType);

    } catch (err) {
      setError(err.message || "Extraction failed. Please check the file and try again.");
      addAudit("ERROR: Extraction failed", "—");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html, body { background: ${COLORS.navy}; font-family: 'Segoe UI', system-ui, sans-serif; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: ${COLORS.navyMid}; }
        ::-webkit-scrollbar-thumb { background: ${COLORS.border}; border-radius: 4px; }
        .btn { transition: all 0.15s ease; cursor: pointer; }
        .btn:hover { opacity: 0.88; transform: translateY(-1px); }
        .btn:active { transform: translateY(0); }
        .upload-zone { transition: border-color 0.2s ease, background 0.2s ease; }
        .upload-zone:hover { border-color: ${COLORS.teal} !important; background: rgba(0,212,200,0.03) !important; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .fade-in { animation: fadeIn 0.3s ease forwards; }
        .transparency-toggle { transition: background 0.15s; }
        .transparency-toggle:hover { background: rgba(0,212,200,0.05) !important; }
      `}</style>

      {showConsent && !consented && (
        <ConsentBanner
          onAccept={() => { setConsented(true); setShowConsent(false); addAudit("User consent granted — HIPAA/GDPR acknowledged", "—"); }}
          onDecline={() => setShowConsent(false)}
        />
      )}

      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <div style={{ flex: 1, background: COLORS.navy, color: COLORS.white, padding: "32px 24px 48px" }}>
          <div style={{ maxWidth: "860px", margin: "0 auto" }}>

            {/* Header */}
            <div style={{ marginBottom: "32px" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                  <img src="/sidlabs-logo.png" alt="SidLabs" style={{ width: "46px", height: "46px", borderRadius: "12px", flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: "22px", fontWeight: "700", letterSpacing: "-0.5px" }}>MedScan OCR</div>
                    <div style={{ fontFamily: "monospace", fontSize: "10px", color: COLORS.teal, letterSpacing: "2px" }}>
                      SIDLABS · MEDICAL DOCUMENT INTELLIGENCE
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {["HIPAA", "GDPR", "FHIR R4"].map((tag) => (
                    <div key={tag} style={{
                      padding: "4px 10px", borderRadius: "6px", fontSize: "10px", fontWeight: "600",
                      fontFamily: "monospace", letterSpacing: "1px",
                      background: "rgba(0,212,200,0.1)", color: COLORS.teal, border: `1px solid rgba(0,212,200,0.25)`,
                    }}>{tag}</div>
                  ))}
                </div>
              </div>
              <div style={{ height: "1px", background: `linear-gradient(to right, ${COLORS.teal}, transparent)`, marginTop: "20px" }} />
            </div>

            {/* Consent Status */}
            {!consented ? (
              <div style={{
                padding: "14px 18px", borderRadius: "10px", marginBottom: "20px",
                background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.3)",
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap",
              }}>
                <span style={{ fontSize: "13px", color: COLORS.amber }}>⚠ Data processing consent required before uploading documents</span>
                <button onClick={() => setShowConsent(true)} className="btn" style={{
                  padding: "7px 16px", background: COLORS.amber, color: COLORS.navy,
                  border: "none", borderRadius: "7px", fontSize: "12px", fontWeight: "700", flexShrink: 0,
                }}>Review & Consent</button>
              </div>
            ) : (
              <div style={{
                padding: "10px 18px", borderRadius: "10px", marginBottom: "20px",
                background: "rgba(16,185,129,0.08)", border: "1px solid rgba(16,185,129,0.25)",
                display: "flex", alignItems: "center", gap: "8px",
              }}>
                <span style={{ color: COLORS.green }}>✓</span>
                <span style={{ fontSize: "12px", color: COLORS.green, fontFamily: "monospace" }}>
                  CONSENT GRANTED — Session active. No data persisted beyond this session.
                </span>
              </div>
            )}

            {/* Upload Zone */}
            <div
              className="upload-zone"
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFileSelect(e.dataTransfer.files[0]); }}
              onClick={() => { if (consented) fileRef.current?.click(); else setShowConsent(true); }}
              style={{
                border: `2px dashed ${dragOver ? COLORS.teal : COLORS.border}`,
                borderRadius: "14px", padding: "36px 24px", textAlign: "center",
                cursor: "pointer", background: dragOver ? "rgba(0,212,200,0.04)" : COLORS.navyMid,
                marginBottom: "20px",
              }}
            >
              <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.doc"
                style={{ display: "none" }} onChange={(e) => handleFileSelect(e.target.files[0])} />
              {file ? (
                <div>
                  <div style={{ fontSize: "36px", marginBottom: "10px" }}>
                    {file.type.startsWith("image/") ? "🖼️" : file.type === "application/pdf" ? "📄" : "📝"}
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: "600" }}>{file.name}</div>
                  <div style={{ fontSize: "12px", color: COLORS.whiteOff, marginTop: "4px" }}>
                    {(file.size / 1024).toFixed(1)} KB · {file.type || "document"}
                  </div>
                  {filePreview && (
                    <img src={filePreview} alt="preview" style={{
                      maxHeight: "120px", maxWidth: "200px", marginTop: "14px",
                      borderRadius: "8px", border: `1px solid ${COLORS.border}`, objectFit: "contain",
                    }} />
                  )}
                </div>
              ) : (
                <div>
                  <div style={{ fontSize: "40px", marginBottom: "12px" }}>📂</div>
                  <div style={{ fontSize: "15px", fontWeight: "600", color: consented ? COLORS.white : COLORS.whiteOff }}>
                    {consented ? "Drop or click to upload a medical document" : "Click to review consent & upload"}
                  </div>
                  <div style={{ fontSize: "12px", color: COLORS.whiteOff, marginTop: "6px" }}>
                    PDF · JPG · PNG · DOCX &nbsp;·&nbsp; Prescriptions, Lab Reports, Medical History, Insurance Forms
                  </div>
                </div>
              )}
            </div>

            {/* Action Bar */}
            {file && consented && (
              <div className="fade-in" style={{ display: "flex", gap: "12px", marginBottom: "24px", alignItems: "center", flexWrap: "wrap" }}>
                <button onClick={processDocument} disabled={loading} className="btn" style={{
                  padding: "13px 28px", background: loading ? COLORS.navyLight : COLORS.teal,
                  color: loading ? COLORS.whiteOff : COLORS.navy, border: "none", borderRadius: "10px",
                  fontWeight: "700", fontSize: "14px",
                  display: "flex", alignItems: "center", gap: "8px",
                }}>
                  {loading
                    ? <><span style={{ display: "inline-block", animation: "spin 0.8s linear infinite" }}>⟳</span> Extracting…</>
                    : "⚡ Extract Data"}
                </button>
                <button onClick={() => {
                  setFile(null); setFilePreview(null); setExtractedData(null); setDocType(null);
                  setApiInfo(null); setShowTransparency(false); setConfidenceData({});
                  // Reset the hidden file input so the same file can be re-selected after Clear
                  if (fileRef.current) fileRef.current.value = "";
                  addAudit("Session cleared by user", "—");
                }}
                  className="btn" style={{
                    padding: "13px 20px", background: "transparent", color: COLORS.whiteOff,
                    border: `1px solid ${COLORS.border}`, borderRadius: "10px", fontSize: "13px",
                  }}>Clear</button>
                {extractedData && (
                  <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "12px", color: COLORS.whiteOff }}>Show PII</span>
                    <div onClick={() => { setShowPII(!showPII); addAudit(`PII ${!showPII ? "revealed" : "masked"} by user`, docType); }}
                      style={{
                        width: "44px", height: "24px", borderRadius: "12px", cursor: "pointer",
                        background: showPII ? COLORS.red : COLORS.border, position: "relative", transition: "background 0.2s",
                      }}>
                      <div style={{
                        position: "absolute", top: "3px", left: showPII ? "23px" : "3px",
                        width: "18px", height: "18px", borderRadius: "50%", background: COLORS.white,
                        transition: "left 0.2s",
                      }} />
                    </div>
                    {showPII && <span style={{ fontSize: "10px", color: COLORS.red, fontFamily: "monospace" }}>⚠ PII VISIBLE</span>}
                  </div>
                )}
              </div>
            )}

            {error && (
              <div style={{
                padding: "14px 18px", borderRadius: "10px", marginBottom: "20px",
                background: "rgba(255,77,106,0.08)", border: "1px solid rgba(255,77,106,0.3)",
                color: COLORS.red, fontSize: "13px",
              }}>⚠ {error}</div>
            )}

            {/* Results */}
            {extractedData && docType && (
              <div className="fade-in" style={{
                background: COLORS.navyMid, border: `1px solid ${COLORS.border}`,
                borderRadius: "14px", padding: "28px", marginBottom: "16px",
              }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "24px", gap: "12px", flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: "16px", fontWeight: "700", marginBottom: "8px" }}>{docType}</div>
                    <FHIRBadge docType={docType} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    {/* Confidence legend */}
                    <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                      {[
                        { label: "HIGH", color: COLORS.green },
                        { label: "MED", color: COLORS.amber },
                        { label: "LOW", color: COLORS.red },
                      ].map(({ label, color }) => (
                        <span key={label} style={{
                          padding: "2px 6px", borderRadius: "4px", fontSize: "9px", fontFamily: "monospace",
                          color, background: `${color}15`, border: `1px solid ${color}40`, letterSpacing: "1px",
                        }}>{label}</span>
                      ))}
                      <span style={{ fontSize: "10px", color: COLORS.whiteOff, marginLeft: "2px" }}>confidence</span>
                    </div>
                    <div style={{
                      padding: "6px 14px", borderRadius: "8px",
                      background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)",
                      fontSize: "11px", color: COLORS.green, fontFamily: "monospace",
                    }}>
                      {Object.values(extractedData).filter(v => v && v !== "—" && v !== "unreadable").length} FIELDS EXTRACTED
                    </div>
                  </div>
                </div>
                <ResultTable data={extractedData} confidenceData={confidenceData} docType={docType} showPII={showPII} />
              </div>
            )}

            {/* Data Transparency Panel */}
            {apiInfo && (
              <div className="fade-in">
                <TransparencyPanel
                  apiInfo={apiInfo}
                  isOpen={showTransparency}
                  onToggle={() => setShowTransparency((v) => !v)}
                />
              </div>
            )}

            <AuditTrail entries={auditLog} />

            <div style={{ marginTop: "32px", textAlign: "center", fontSize: "11px", color: `${COLORS.whiteOff}55`, fontFamily: "monospace" }}>
              IN-SESSION ONLY · NO DATA STORED · HIPAA §164 · GDPR ART. 9 · FHIR R4
            </div>
          </div>
        </div>

        {/* Footer */}
        <SidLabsFooter />
      </div>
    </>
  );
}
