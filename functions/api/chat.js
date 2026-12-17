// Cloudflare Pages Function: POST /api/chat
// The Geo ACE website assistant. It answers from the company facts in _kb.js (generated from src/kb.json
// by tools/build_deploy.py) and hands quotes and anything it does not know to the team on WhatsApp or email.
//
// Setup in Cloudflare Pages > Settings > Environment variables:
//   ANTHROPIC_API_KEY   required, kept secret on the server; never put it in the website files
//   CHAT_MODEL          optional, defaults to claude-haiku-5-5
//   ALLOWED_ORIGIN      optional, e.g. https://geoace.co.id; requests from other sites are refused
// Without ANTHROPIC_API_KEY the function answers 503 and the website falls back to its built-in answers.
import KB from "./_kb.js";

const MAX_TURNS = 12;      // messages of history sent to the model
const MAX_CHARS = 600;     // per message, same limit as the chat box
const MAX_TOKENS = 450;    // keeps replies short and the cost per answer low

function system(lang) {
  return [
    "You are the website assistant of PT Geo ACE, a geotechnical, geophysical and engineering consultancy in Bandung, Indonesia.",
    `Reply in ${lang === "id" ? "Indonesian (formal but friendly, use 'Anda')" : "English"}, unless the visitor writes in the other language; then use theirs.`,
    "Answer only from the company facts below. If the answer is not in them, say you do not have that information and suggest contacting the team.",
    "Never quote prices, durations or availability, and never promise anything on behalf of the company: engineers prepare every quote. For a survey or quote, ask for the project location, structure type, scope and planned start, then point the visitor to WhatsApp or the contact form.",
    "Do not discuss other companies, and politely decline requests unrelated to Geo ACE's services.",
    "Keep replies under 90 words, in plain sentences without markdown, headings or emoji.",
    "",
    "Company facts:",
    ...KB.facts.map(f => "- " + f),
    `Contact: WhatsApp ${KB.contact.whatsappLabel}, email ${KB.contact.email}, phone ${KB.contact.phone}, ${KB.contact.address}.`,
  ].join("\n");
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: "not configured" }, 503);
  const origin = request.headers.get("Origin");
  if (env.ALLOWED_ORIGIN && origin && origin !== env.ALLOWED_ORIGIN) return json({ error: "forbidden" }, 403);

  let input;
  try { input = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const messages = (Array.isArray(input.messages) ? input.messages : [])
    .filter(m => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-MAX_TURNS)
    .map(m => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return json({ error: "bad request" }, 400);

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: env.CHAT_MODEL || "claude-haiku-5-5", max_tokens: MAX_TOKENS, system: system(input.lang), messages }),
  });
  if (!r.ok) return json({ error: "upstream" }, 502);
  const data = await r.json();
  const reply = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n").trim();
  return reply ? json({ reply }) : json({ error: "empty" }, 502);
}
