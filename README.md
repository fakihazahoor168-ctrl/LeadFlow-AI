# ⚡ LeadFlow AI — Intelligent Lead Automation System

An AI-powered lead qualification and automation system that captures leads from a **React web form** and **Gmail**, qualifies them using **Google Gemini AI**, saves to **HubSpot CRM**, and routes follow-up actions via **n8n automation**.

---

## 🏗️ Architecture

```
[React Web Form] ──────────────────────────────────────────┐
                                                            ↓
[Gmail] ──→ [n8n Gmail Trigger] ──→ [Node.js Webhook :5000]
                                            ↓
                                    [Gemini AI Qualify]
                                            ↓
                                    [HubSpot CRM Save]
                                            ↓
                        ┌───────────────────┼──────────────────┐
                        ↓                   ↓                  ↓
                  🔴 HOT Lead         🟡 WARM Lead       🔵 COLD Lead
              Sales Alert Email    Helpful Auto-Reply   Basic Auto-Reply
              Urgent HubSpot Note  Normal Sales Notify  No Sales Alert

[React Dashboard :5173/dashboard] ← Real-time leads from API
```

---

## 🚀 Quick Start

### 1. Backend

```bash
cd backend
# Add your keys in .env (already configured)
npm start
```

Backend runs at: `http://localhost:5000`

### 2. Frontend

```bash
cd frontend
npm run dev
```

Frontend runs at: `http://localhost:5173`

---

## 🔑 Environment Variables (`backend/.env`)

| Variable | Description | Status |
|---|---|---|
| `HUBSPOT_API_KEY` | HubSpot Private App Token | ✅ Configured |
| `GEMINI_API_KEY` | Google Gemini API Key | ✅ Configured |
| `GMAIL_USER` | Your Gmail address | ⚠️ Add to enable emails |
| `GMAIL_APP_PASSWORD` | Gmail App Password | ⚠️ Add to enable emails |
| `SALES_EMAIL` | Sales team email for alerts | ⚠️ Add your team's email |

### How to get Gmail App Password:
1. Go to **myaccount.google.com**
2. Security → 2-Step Verification → App Passwords
3. Create new → Copy the 16-character password
4. Paste into `.env` as `GMAIL_APP_PASSWORD`

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/webhook/lead` | Submit a new lead (form or n8n) |
| `GET` | `/api/leads` | Get all leads for dashboard |
| `GET` | `/api/stats` | Get summary statistics |
| `GET` | `/health` | Health check |

### Submit Lead (example):
```bash
curl -X POST http://localhost:5000/webhook/lead \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@company.com",
    "phone": "+1 555 0100",
    "company": "Acme Corp",
    "jobTitle": "CEO",
    "message": "We need enterprise CRM for 500 users, budget 300k",
    "source": "Web Form"
  }'
```

---

## 🤖 Lead Scoring Rules (Gemini AI)

| Score | Who | Action |
|---|---|---|
| 🔴 **HOT** | Decision makers (CEO, CTO, VP, Director) with budget & urgency | Instant sales alert + auto-reply |
| 🟡 **WARM** | Mid-level professionals showing interest | Helpful auto-reply + normal sales notify |
| 🔵 **COLD** | Students, vague inquiries, no budget | Basic auto-reply only |

---

## 🔗 n8n Workflow Setup

1. Go to [n8n.io](https://n8n.io) and sign up
2. Create a new workflow → Import from file
3. Upload `n8n/lead-automation-workflow.json`
4. Configure Gmail credentials in n8n
5. Set `SALES_EMAIL` environment variable
6. Activate the workflow

The workflow watches your Gmail inbox and automatically sends new inquiries to the webhook.

---

## 📁 Project Structure

```
Task2/
├── frontend/              # React + Vite dashboard & form
│   └── src/
│       ├── App.jsx        # Router + Navbar
│       ├── pages/
│       │   ├── LeadForm.jsx   # Lead submission form
│       │   └── Dashboard.jsx  # Real-time leads dashboard
│       └── index.css      # Dark glassmorphism design
├── backend/               # Node.js + Express API
│   ├── server.js          # Main server (webhook + API)
│   ├── leads.json         # Local lead storage (auto-created)
│   └── .env               # Configuration (API keys)
├── n8n/
│   └── lead-automation-workflow.json  # Import into n8n
└── README.md
```

---

## ✅ What's Working

- [x] React web form with premium dark UI
- [x] Real-time dashboard with Hot/Warm/Cold filtering
- [x] Gemini AI lead qualification (gemini-3.6-flash)
- [x] HubSpot CRM contact creation
- [x] Email mock (logs to console, enable by adding Gmail credentials)
- [x] n8n workflow JSON ready to import
- [x] Local JSON storage as fallback
- [x] Auto-refresh dashboard every 30 seconds

## 🔮 Future Improvements

- Real-time WebSocket updates (vs polling)
- SMS alerts via Twilio for HOT leads
- Analytics charts (lead trends over time)
- Full OAuth2 Gmail integration
- Webhook signature verification for security
- Lead assignment to specific sales reps
