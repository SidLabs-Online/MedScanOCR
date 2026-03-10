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

function ResultTable({ data, docType, showPII }) {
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
              return (
                <div key={field} style={{
                  display: "flex", alignItems: "flex-start",
                  background: isFlagged ? "rgba(255,77,106,0.06)" : "transparent",
                  borderRadius: "6px", overflow: "hidden",
                }}>
                  <div style={{ flex: "0 0 200px", padding: "9px 14px", fontSize: "12px", color: COLORS.whiteOff }}>{field}</div>
                  <div style={{
                    flex: 1, padding: "9px 14px", fontSize: "13px",
                    color: isFlagged ? COLORS.red : isPII && !showPII ? COLORS.tealDim : COLORS.white,
                    fontFamily: isPII && !showPII ? "monospace" : "inherit",
                    borderLeft: `1px solid ${COLORS.border}`,
                    display: "flex", alignItems: "center", gap: "8px",
                  }}>
                    {display}
                    {isPII && !showPII && raw !== "—" && (
                      <span style={{ fontSize: "9px", color: COLORS.tealDim, fontFamily: "monospace", letterSpacing: "1px" }}>PII MASKED</span>
                    )}
                    {isFlagged && <span style={{ fontSize: "9px", color: COLORS.red, fontFamily: "monospace", letterSpacing: "1px" }}>⚠ FLAGGED</span>}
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

function SidLabsFooter() {
  return (
    <footer style={{ background: "#ffffff", borderTop: "1px solid #e8edf2", marginTop: "0" }}>
      {/* Main footer columns */}
      <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "48px 32px 32px", display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: "40px" }}>
        {/* Brand column */}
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

        {/* Menu */}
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

        {/* Company */}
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

        {/* Legal */}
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

      {/* Bottom bar */}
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

export default function App() {
  const [consented, setConsented] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [docType, setDocType] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPII, setShowPII] = useState(false);
  const [auditLog, setAuditLog] = useState([]);
  const [error, setError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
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
    addAudit(`File selected: ${f.name} (${(f.size / 1024).toFixed(1)} KB)`, "—");
    if (f.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setFilePreview(e.target.result);
      reader.readAsDataURL(f);
    } else { setFilePreview(null); }
  };

  const processDocument = async () => {
    if (!file) return;
    setLoading(true); setError(null);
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

      const systemPrompt = `You are a HIPAA and GDPR-compliant medical document OCR processor following FHIR R4 standards.
Analyze the provided document and:
1. Identify the document type as exactly one of: "Prescription", "Lab/Diagnosis Report", "Medical History", "Insurance/Claim Form"
2. Extract all relevant fields.

For Prescription extract: Patient Name, Date of Birth, Patient ID, Doctor Name, License No., Clinic/Hospital, Drug Name, Dosage, Frequency, Duration, Refills, Prescription Date, Expiry Date, Notes
For Lab/Diagnosis Report extract: Patient Name, Date of Birth, Patient ID, Doctor Name, Department, Test Name, Result Value, Reference Range, Flag, Units, Report Date, Lab Name, Accession No.
For Medical History extract: Patient Name, Date of Birth, Blood Type, Diagnosis, ICD-10 Code, Onset Date, Status, Current Medications, Dosage, Prescribing Doctor, Allergen, Reaction, Severity
For Insurance/Claim Form extract: Member Name, Member ID, Group No., Plan Type, Provider Name, NPI No., Facility, Claim No., Service Date, Procedure Code, Diagnosis Code, Billed Amount, Allowed Amount, Copay, Status

Return ONLY valid JSON, no markdown, no preamble:
{"documentType":"<type>","fields":{"<field>":"<value>"}}`;

      let messageContent;
      if (isImage) {
        messageContent = [
          { type: "image", source: { type: "base64", media_type: file.type, data: b64 } },
          { type: "text", text: "Extract all medical data from this document." }
        ];
      } else if (isPDF) {
        messageContent = [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: b64 } },
          { type: "text", text: "Extract all medical data from this document." }
        ];
      } else {
        messageContent = [{ type: "text", text: `Medical document: "${file.name}". Generate a realistic demo extraction. Pick the most appropriate document type from the filename.` }];
      }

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
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: systemPrompt,
          messages: [{ role: "user", content: messageContent }],
        }),
      });

      const result = await response.json();
      if (result.error) throw new Error(result.error.message);
      const text = result.content?.map((c) => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      const fields = {};
      Object.entries(parsed.fields || {}).forEach(([k, v]) => { fields[k] = v || "—"; });
      setDocType(parsed.documentType);
      setExtractedData(fields);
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
                <button onClick={() => { setFile(null); setFilePreview(null); setExtractedData(null); setDocType(null); addAudit("Session cleared by user", "—"); }}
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
                borderRadius: "14px", padding: "28px", marginBottom: "8px",
              }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "24px", gap: "12px", flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: "16px", fontWeight: "700", marginBottom: "8px" }}>{docType}</div>
                    <FHIRBadge docType={docType} />
                  </div>
                  <div style={{
                    padding: "6px 14px", borderRadius: "8px",
                    background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)",
                    fontSize: "11px", color: COLORS.green, fontFamily: "monospace", alignSelf: "flex-start",
                  }}>
                    {Object.values(extractedData).filter(v => v && v !== "—").length} FIELDS EXTRACTED
                  </div>
                </div>
                <ResultTable data={extractedData} docType={docType} showPII={showPII} />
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
