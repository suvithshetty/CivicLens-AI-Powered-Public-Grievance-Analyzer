/**
 * Civic helpdesk chatbot — uses Google Gemini API.
 * Set GEMINI_API_KEY in .env (get key from https://aistudio.google.com/app/apikey).
 */
const express = require("express");
const router = express.Router();

const GEMINI_URL = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

const SYSTEM_HINT = `You are a helpful civic grievance portal assistant. You answer only about:
- How to lodge a complaint, track status, use the portal.
- Complaint categories (Sanitation, Roads, Infrastructure, Streetlight, etc.).
- What to do when an issue is assigned or resolved.
Keep answers short, professional, and factual. Do not make up features. If asked about something outside the portal, say you can only help with the grievance portal.`;

// POST /api/chat — body: { message: string }
router.post("/", express.json(), async (req, res) => {
  try {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) {
      return res.status(503).json({
        reply: "Chat is not configured yet. The administrator will add the API key shortly.",
      });
    }
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message) {
      return res.status(400).json({ error: "message is required" });
    }
    const model = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
    const url = `${GEMINI_URL(model)}?key=${apiKey}`;
    const payload = {
      contents: [{ role: "user", parts: [{ text: message }] }],
      systemInstruction: { parts: [{ text: SYSTEM_HINT }] },
      generationConfig: {
        maxOutputTokens: 512,
        temperature: 0.4,
      },
    };
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const errMsg = data?.error?.message || response.statusText || "Gemini request failed";
      console.error("[Chat] Gemini error:", errMsg);
      return res.status(502).json({ reply: "The assistant is temporarily unavailable. Please try again later." });
    }
    const textPart = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const reply = textPart ? String(textPart).trim() : "I couldn't generate a response. Please try rephrasing.";
    res.json({ reply });
  } catch (err) {
    console.error("[Chat]", err.message);
    res.status(500).json({ reply: "Something went wrong. Please try again later." });
  }
});

module.exports = router;
