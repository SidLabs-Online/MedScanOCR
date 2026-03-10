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

## ⚖️ IP Notice

© SidLabs Online LLP, New Delhi, India. All Rights Reserved.
Strictly Proprietary & Confidential.
