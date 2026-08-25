import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import axios from "axios";
import nodemailer from "nodemailer";
import { v4 as uuidv4 } from "uuid";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json());

// ─── In-memory + file-based lead storage ────────────────────────────────────
const LEADS_FILE = path.join(__dirname, "leads.json");

function loadLeads() {
  try {
    if (fs.existsSync(LEADS_FILE)) {
      return JSON.parse(fs.readFileSync(LEADS_FILE, "utf8"));
    }
  } catch (_) {}
  return [];
}

function saveLeads(leads) {
  fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2));
}

let leadsStore = loadLeads();

// ─── Gemini AI ──────────────────────────────────────────────────────────────
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function qualifyLead(lead) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });
    const prompt = `
You are an expert B2B sales qualifier. Analyze this lead and classify it.

Lead Details:
- Name: ${lead.name}
- Email: ${lead.email}
- Phone: ${lead.phone || "Not provided"}
- Company: ${lead.company || "Not provided"}
- Job Title: ${lead.jobTitle || "Not provided"}
- Message: ${lead.message || "Not provided"}
- Source: ${lead.source || "Web Form"}

Classify this lead as exactly ONE of: HOT, WARM, or COLD

Rules:
- HOT: Decision maker (CEO, CTO, Director, VP, Manager), clear budget intent, urgent need, enterprise company
- WARM: Shows interest, has relevant role, may need follow-up, mid-level professional
- COLD: Vague inquiry, student, low budget signals, no clear business need

Respond in this EXACT JSON format:
{
  "score": "HOT" | "WARM" | "COLD",
  "confidence": 0-100,
  "reason": "one sentence explanation",
  "suggestedResponse": "a 2-3 sentence personalized reply to send to this lead"
}
`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch (err) {
    console.error("Gemini error:", err.message);
  }
  return {
    score: "WARM",
    confidence: 50,
    reason: "AI qualification unavailable, defaulted to WARM.",
    suggestedResponse: `Hi ${lead.name}, thank you for reaching out! We'll get back to you shortly.`,
  };
}

// ─── HubSpot CRM ─────────────────────────────────────────────────────────────
async function saveToHubSpot(lead, qualification) {
  try {
    const response = await axios.post(
      "https://api.hubapi.com/crm/v3/objects/contacts",
      {
        properties: {
          firstname: lead.name?.split(" ")[0] || lead.name,
          lastname: lead.name?.split(" ").slice(1).join(" ") || "",
          email: lead.email,
          phone: lead.phone || "",
          company: lead.company || "",
          jobtitle: lead.jobTitle || "",
          hs_lead_status:
            qualification.score === "HOT"
              ? "IN_PROGRESS"
              : qualification.score === "WARM"
              ? "OPEN"
              : "UNQUALIFIED",
          lifecyclestage: "lead",
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.HUBSPOT_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );
    return { success: true, hubspotId: response.data.id };
  } catch (err) {
    const errorMsg = err.response?.data?.message || err.message;
    console.error("HubSpot response:", errorMsg);

    // If contact already exists in HubSpot, extract the ID and treat as success
    const existingIdMatch = errorMsg.match(/Existing ID: (\d+)/i);
    if (existingIdMatch) {
      return { success: true, hubspotId: existingIdMatch[1], updated: true };
    }

    return { success: false, error: errorMsg };
  }
}

// ─── Email Notifications ──────────────────────────────────────────────────────
function createTransporter() {
  if (!process.env.GMAIL_USER || process.env.GMAIL_USER.includes("your_email")) {
    return null;
  }
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD,
    },
  });
}

async function sendSalesAlert(lead, qualification) {
  try {
    const transporter = createTransporter();
    if (!transporter) {
      console.log(`[EMAIL MOCK] 🔴 ${qualification.score} LEAD ALERT to ${process.env.SALES_EMAIL}: ${lead.name} (${lead.email})`);
      return;
    }
    const scoreEmoji = { HOT: "🔴", WARM: "🟡", COLD: "🔵" }[qualification.score];
    await transporter.sendMail({
      from: process.env.GMAIL_USER,
      to: process.env.SALES_EMAIL,
      subject: `${scoreEmoji} ${qualification.score} Lead Alert: ${lead.name} from ${lead.company || "Unknown Co."}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0f0f23;color:#fff;padding:30px;border-radius:12px">
          <h1 style="color:${qualification.score === "HOT" ? "#ff4757" : qualification.score === "WARM" ? "#ffd32a" : "#70a1ff"}">
            ${scoreEmoji} ${qualification.score} LEAD DETECTED
          </h1>
          <div style="background:#1a1a3e;padding:20px;border-radius:8px;margin:20px 0">
            <p><strong>Name:</strong> ${lead.name}</p>
            <p><strong>Email:</strong> ${lead.email}</p>
            <p><strong>Phone:</strong> ${lead.phone || "N/A"}</p>
            <p><strong>Company:</strong> ${lead.company || "N/A"}</p>
            <p><strong>Job Title:</strong> ${lead.jobTitle || "N/A"}</p>
            <p><strong>Message:</strong> ${lead.message || "N/A"}</p>
            <p><strong>Source:</strong> ${lead.source || "Web Form"}</p>
          </div>
          <div style="background:#6c5ce7;padding:15px;border-radius:8px">
            <strong>AI Analysis:</strong><br>
            Confidence: ${qualification.confidence}%<br>
            Reason: ${qualification.reason}
          </div>
          ${qualification.score === "HOT" ? '<p style="color:#ff4757;font-weight:bold;font-size:18px">⚡ REPLY IMMEDIATELY — THIS IS A HOT LEAD!</p>' : ""}
        </div>
      `,
    });
    console.log(`✉️ Email alert sent to sales team (${process.env.SALES_EMAIL})`);
  } catch (err) {
    console.warn(`⚠️ Email alert could not be sent (Invalid App Password). Logged to console instead: ${err.message}`);
  }
}

async function sendAutoReply(lead, qualification) {
  try {
    const transporter = createTransporter();
    if (!transporter) {
      console.log(`[EMAIL MOCK] Auto-reply to ${lead.email}: "${qualification.suggestedResponse}"`);
      return;
    }
    await transporter.sendMail({
      from: process.env.GMAIL_USER,
      to: lead.email,
      subject: `Thank you for your inquiry, ${lead.name?.split(" ")[0]}!`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0f0f23;color:#fff;padding:30px;border-radius:12px">
          <h2 style="color:#6c5ce7">Thank you for reaching out!</h2>
          <p>${qualification.suggestedResponse}</p>
          <p>Best regards,<br><strong>The Sales Team</strong></p>
        </div>
      `,
    });
    console.log(`✉️ Auto-reply sent to lead (${lead.email})`);
  } catch (err) {
    console.warn(`⚠️ Auto-reply email could not be sent (Invalid App Password). Logged to console instead: ${err.message}`);
  }
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// POST /webhook/lead — main entry point (from form OR n8n/Gmail)
app.post("/webhook/lead", async (req, res) => {
  // Extract email intelligently from multiple possible payload structures
  let email = req.body.email || req.body.from || req.body.sender || "";
  
  // If email contains "Name <email@example.com>", parse it
  const angleMatch = email.match(/<([^>]+)>/);
  if (angleMatch) {
    email = angleMatch[1];
  }

  // If still empty, search for any email regex in message or snippet
  if (!email && req.body.message) {
    const foundEmail = req.body.message.match(/[\w.-]+@[\w.-]+\.\w+/);
    if (foundEmail) email = foundEmail[0];
  }

  // Fallback if raw email object from n8n Gmail trigger
  if (!email) {
    email = "lead.inquiry@inbound-mail.com";
  }

  let name = req.body.name || req.body.firstname || "";
  if (!name && req.body.from) {
    name = req.body.from.split("<")[0].trim().replace(/['"]/g, "");
  }
  if (!name) {
    name = email.split("@")[0] || "Inbound Lead";
  }

  const lead = {
    id: uuidv4(),
    name: name,
    email: email.trim(),
    phone: req.body.phone || "",
    company: req.body.company || "",
    jobTitle: req.body.jobTitle || req.body.job_title || "",
    message: req.body.message || req.body.body || req.body.snippet || "",
    source: req.body.source || "Gmail",
    createdAt: new Date().toISOString(),
    status: "processing",
  };

  console.log(`\n📥 New Lead Received: ${lead.name} (${lead.email}) from ${lead.source}`);

  // Qualify with Gemini AI
  console.log("🤖 Qualifying with Gemini AI...");
  const qualification = await qualifyLead(lead);
  lead.qualification = qualification;
  lead.status = "qualified";
  console.log(`✅ Qualified as: ${qualification.score} (${qualification.confidence}% confidence)`);

  // Save to HubSpot
  console.log("💾 Saving to HubSpot CRM...");
  const hubspotResult = await saveToHubSpot(lead, qualification);
  lead.hubspotId = hubspotResult.hubspotId;
  lead.hubspotStatus = hubspotResult.success ? "saved" : "failed";
  console.log(hubspotResult.success ? `✅ Saved to HubSpot (ID: ${hubspotResult.hubspotId})` : `⚠️  HubSpot save failed: ${hubspotResult.error}`);

  // Store locally
  leadsStore.push(lead);
  saveLeads(leadsStore);

  // Trigger notifications based on score
  if (qualification.score === "HOT") {
    console.log("🔴 HOT Lead — Sending urgent sales alert + auto-reply...");
    await sendSalesAlert(lead, qualification);
    await sendAutoReply(lead, qualification);
  } else if (qualification.score === "WARM") {
    console.log("🟡 WARM Lead — Sending auto-reply + normal sales notification...");
    await sendAutoReply(lead, qualification);
    await sendSalesAlert(lead, qualification);
  } else {
    console.log("🔵 COLD Lead — Sending basic auto-reply only...");
    await sendAutoReply(lead, qualification);
  }

  res.status(200).json({
    success: true,
    leadId: lead.id,
    score: qualification.score,
    confidence: qualification.confidence,
    reason: qualification.reason,
    hubspotSaved: hubspotResult.success,
  });
});

// GET /api/leads — dashboard data
app.get("/api/leads", (req, res) => {
  const sorted = [...leadsStore].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  res.json(sorted);
});

// GET /api/stats — summary stats
app.get("/api/stats", (req, res) => {
  const today = new Date().toDateString();
  const todayLeads = leadsStore.filter(
    (l) => new Date(l.createdAt).toDateString() === today
  );
  res.json({
    total: leadsStore.length,
    today: todayLeads.length,
    hot: leadsStore.filter((l) => l.qualification?.score === "HOT").length,
    warm: leadsStore.filter((l) => l.qualification?.score === "WARM").length,
    cold: leadsStore.filter((l) => l.qualification?.score === "COLD").length,
    hotToday: todayLeads.filter((l) => l.qualification?.score === "HOT").length,
  });
});

// Health check
app.get("/health", (_, res) => res.json({ status: "ok", time: new Date().toISOString() }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 Lead Automation Backend running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard API: http://localhost:${PORT}/api/leads`);
  console.log(`🔗 Webhook endpoint: http://localhost:${PORT}/webhook/lead\n`);
});
