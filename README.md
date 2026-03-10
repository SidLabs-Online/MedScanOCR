# MedScan OCR — SidLabs Demo

HIPAA + GDPR + FHIR R4 compliant medical document intelligence demo.
Built by **SidLabs Online LLP**, New Delhi, India.

---

## 🚀 Deploy to Netlify (5 minutes)

### Option A — Netlify CLI (fastest)
```bash
# 1. Install dependencies
npm install

# 2. Install Netlify CLI
npm install -g netlify-cli

# 3. Login and deploy
netlify login
netlify init        # link to a new or existing Netlify site
netlify deploy --prod
```

### Option B — Netlify Dashboard (no CLI)
1. Push this folder to a **private** GitHub repo
2. Go to [netlify.com](https://netlify.com) → **Add new site → Import from Git**
3. Select your repo
4. Build settings are auto-detected from `netlify.toml`
5. Go to **Site Settings → Environment Variables** and add:
   ```
   VITE_ANTHROPIC_API_KEY = sk-ant-...your key...
   ```
6. Trigger a deploy — done ✅

---

## 🔑 API Key Security — IMPORTANT

| Location | Safe? | Notes |
|---|---|---|
| `.env.local` | ✅ Local only | Git-ignored, never committed |
| Netlify Env Vars | ✅ Secure | Encrypted, injected at build time |
| `netlify.toml` | ❌ NEVER | This file is committed to git |
| Hardcoded in code | ❌ NEVER | Would be visible in source |

The app uses `import.meta.env.VITE_ANTHROPIC_API_KEY` which Vite bakes into
the production bundle at **build time** — the key is never exposed as a
separate variable or endpoint in production.

---

## 🛠 Local Development

```bash
cp .env.example .env.local
# Edit .env.local and add your key

npm install
npm run dev
# Open http://localhost:5173
```

---

## 📋 Features

- **GDPR/HIPAA Consent Gate** before any document processing
- **FHIR R4 resource mapping** (MedicationRequest, DiagnosticReport, Condition, Coverage)
- **PII masking** by default with audit-logged toggle
- **Audit trail** — timestamped log of every action
- **All document types**: Prescriptions, Lab Reports, Medical History, Insurance Forms
- **All file formats**: PDF, JPG, PNG, DOCX

---

## 🔍 Data Transparency Panel (New)

After every successful scan, a collapsible **"What was sent to the API?"** panel appears below the results. It clearly shows:

- **Document filename & file type** sent in the request
- **Base64 content preview** — the first 80 characters of the encoded payload (full content is not displayed for brevity)
- **Model name** used for extraction (currently `claude-opus-4-6`)
- **Token usage** — input and output token counts as returned by the Anthropic API
- **Request timestamp** (local time)
- A privacy note confirming: *"No data is stored by SidLabs. This request was sent directly from your browser to Anthropic's API."*

The panel is **collapsed by default** and can be toggled open/closed at any time. It resets on each new scan.

---

## 🧠 Enhanced OCR Accuracy (New)

The Claude API prompt has been significantly upgraded for higher extraction accuracy:

### Model Upgrade
- Now uses **`claude-opus-4-6`** (previously `claude-sonnet-4-20250514`) for stronger vision and reasoning on complex medical documents.

### Specialist System Prompt
The model is now instructed to behave as an *expert medical document OCR specialist* with explicit handling for:

- **Handwritten text** — resolves common medical shorthand and abbreviations (Rx, Dx, prn, bid, tid, qid, HTN, DM, CAD, etc.)
- **Poor scan quality / low contrast** — attempts extraction with degraded images, uses document structure and context as aids
- **Multi-page PDFs** — synthesizes information across all pages into a single structured record
- **Medical abbreviations** — a full glossary of clinical shorthand is embedded in the prompt

### Per-Field Confidence Scores
Every extracted field now includes a **confidence badge**:

| Badge | Meaning |
|---|---|
| 🟢 HIGH | Text is clearly legible and unambiguous |
| 🟡 MED | Mostly legible with minor uncertainty |
| 🔴 LOW | Difficult to read; value is a best attempt |

### "Unreadable" Handling
If a field is present in the document but cannot be reliably read (due to handwriting quality, scan artifacts, etc.), the value is returned as **`unreadable`** rather than a guess. This is critical in medical contexts where a wrong value is worse than no value.

### Increased Token Budget
`max_tokens` raised from 1,000 to **2,000** to accommodate the richer structured output with confidence metadata.

---

## ⚖️ IP Notice

© SidLabs Online LLP, New Delhi, India. All Rights Reserved.
Strictly Proprietary & Confidential.
