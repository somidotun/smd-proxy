// /**
//  * SMD Extension — Proxy Server
//  *
//  * Sits between the Chrome extension and the AI provider.
//  * YOUR API key lives here in .env — never in the extension.
//  *
//  * Deploy free on Render.com (render.com/docs/free)
//  */

// require('dotenv').config();
// const express    = require('express');
// const cors       = require('cors');
// const rateLimit  = require('express-rate-limit');

// const app  = express();
// const PORT = process.env.PORT || 3000;

// // ── Middleware ────────────────────────────────────────────────────────────────
// app.use(express.json({ limit: '50kb' }));

// // CORS — only allow requests from Chrome extensions
// app.use(cors({
//   origin: (origin, cb) => {
//     // Allow Chrome extensions (chrome-extension://*) and local dev
//     if (!origin || origin.startsWith('chrome-extension://') || origin === 'http://localhost:3000') {
//       return cb(null, true);
//     }
//     cb(new Error('Not allowed by CORS'));
//   },
// }));

// // Rate limiting — 30 requests per minute per IP
// const limiter = rateLimit({
//   windowMs: 60 * 1000,
//   max: 30,
//   message: { error: 'Too many requests. Please wait a moment.' },
//   standardHeaders: true,
//   legacyHeaders: false,
// });
// app.use('/summarize', limiter);

// // ── Health check ──────────────────────────────────────────────────────────────
// app.get('/', (_req, res) => {
//   res.json({ status: 'ok', service: 'SMD Extension Proxy' });
// });

// // ── Main summarize endpoint ───────────────────────────────────────────────────
// app.post('/summarize', async (req, res) => {
//   const { content, title, style } = req.body;

//   if (!content || content.trim().length < 50) {
//     return res.status(400).json({ error: 'Not enough content to summarize.' });
//   }

//   const prompt = buildPrompt(content, title, style);

//   try {
//     const text = await callAI(prompt);
//     const summary = parseResponse(text);

//     if (!summary) {
//       return res.status(500).json({ error: 'Could not parse AI response. Try again.' });
//     }

//     return res.json({ success: true, summary });

//   } catch (err) {
//     console.error('AI call failed:', err.message);
//     return res.status(500).json({ error: err.message });
//   }
// });

// // ── AI Provider — picks based on which key is in .env ────────────────────────
// async function callAI(prompt) {
//   const openrouterKey = process.env.OPENROUTER_API_KEY;
//   const anthropicKey  = process.env.ANTHROPIC_API_KEY;
//   const openaiKey     = process.env.OPENAI_API_KEY;

//   if (openrouterKey) return callOpenRouter(openrouterKey, prompt);
//   if (anthropicKey)  return callAnthropic(anthropicKey, prompt);
//   if (openaiKey)     return callOpenAI(openaiKey, prompt);

//   throw new Error('No API key configured on the server. Add one to your .env file.');
// }

// // ── OpenRouter ────────────────────────────────────────────────────────────────
// async function callOpenRouter(apiKey, prompt) {
//   const FREE_MODELS = [
//     'deepseek/deepseek-r1:free',
//     'mistralai/mistral-7b-instruct:free',
//     'qwen/qwen3-8b:free',
//     'google/gemma-3-12b-it:free',
//     'meta-llama/llama-3.2-3b-instruct:free',
//   ];

//   let lastError = '';
//   for (const model of FREE_MODELS) {
//     try {
//       const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
//         method: 'POST',
//         headers: {
//           'Content-Type':  'application/json',
//           'Authorization': `Bearer ${apiKey}`,
//           'HTTP-Referer':  'https://smd-extension.vercel.app',
//           'X-Title':       'SMD Extension',
//         },
//         body: JSON.stringify({ model, max_tokens: 1024, messages: [{ role: 'user', content: prompt }] }),
//       });

//       if (!res.ok) {
//         const b = await res.json().catch(() => ({}));
//         lastError = b?.error?.message || `OpenRouter ${res.status}`;
//         continue;
//       }

//       const text = (await res.json())?.choices?.[0]?.message?.content;
//       if (!text || text.trim().length < 10) { lastError = `Empty from ${model}`; continue; }
//       return text;

//     } catch (err) {
//       lastError = err.message;
//       continue;
//     }
//   }
//   throw new Error(`All models failed: ${lastError}`);
// }

// // ── Anthropic ─────────────────────────────────────────────────────────────────
// async function callAnthropic(apiKey, prompt) {
//   const res = await fetch('https://api.anthropic.com/v1/messages', {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
//     body: JSON.stringify({ model: 'claude-haiku-4-5-20251001', max_tokens: 1024, messages: [{ role: 'user', content: prompt }] }),
//   });
//   if (!res.ok) {
//     const b = await res.json().catch(() => ({}));
//     throw new Error(b?.error?.message || `Anthropic ${res.status}`);
//   }
//   const text = (await res.json())?.content?.[0]?.text;
//   if (!text) throw new Error('Empty response from Anthropic');
//   return text;
// }

// // ── OpenAI ────────────────────────────────────────────────────────────────────
// async function callOpenAI(apiKey, prompt) {
//   const res = await fetch('https://api.openai.com/v1/chat/completions', {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
//     body: JSON.stringify({ model: 'gpt-4o-mini', max_tokens: 1024, messages: [{ role: 'user', content: prompt }] }),
//   });
//   if (!res.ok) {
//     const b = await res.json().catch(() => ({}));
//     throw new Error(b?.error?.message || `OpenAI ${res.status}`);
//   }
//   const text = (await res.json())?.choices?.[0]?.message?.content;
//   if (!text) throw new Error('Empty response from OpenAI');
//   return text;
// }

// // ── Prompt Builder ────────────────────────────────────────────────────────────
// function buildPrompt(content, title, style) {
//   const truncated = content.slice(0, 6000);
//   const styleGuides = {
//     detailed: 'Create 5-8 concise bullet points, 3-5 key insights, and a 2-3 sentence TL;DR.',
//     brief:    'Create exactly 3 bullet points, 2 key insights, and a 1-sentence TL;DR.',
//     academic: 'Create 5-7 bullet points with precise academic language, 4 key insights highlighting methodology/findings, and a structured abstract-style TL;DR.',
//     tldr:     'Create 3 bullet points, 2 key insights, and a detailed 3-4 sentence TL;DR paragraph.',
//   };
//   return `You are an expert content analyst. Analyze the following webpage content and produce a structured summary.

// Page Title: ${title || 'Untitled'}

// Content:
// ${truncated}

// Instructions: ${styleGuides[style] || styleGuides.detailed}

// Also extract 3-5 key phrases (2-4 words each) for highlighting.
// Estimate reading time (whole number minutes) and word count.

// Respond ONLY with valid JSON, no markdown, no extra text:
// {
//   "bullets": ["bullet 1", "bullet 2"],
//   "insights": ["insight 1", "insight 2"],
//   "tldr": "TL;DR here",
//   "keyPhrases": ["phrase 1", "phrase 2"],
//   "readingTime": 4,
//   "wordCount": 850
// }`;
// }

// // ── Response Parser ───────────────────────────────────────────────────────────
// function parseResponse(text) {
//   try {
//     const cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
//     const parsed  = JSON.parse(cleaned);
//     if (!Array.isArray(parsed.bullets)) return null;
//     return {
//       bullets:     (parsed.bullets    || []).map(String),
//       insights:    (parsed.insights   || []).map(String),
//       tldr:        String(parsed.tldr || ''),
//       keyPhrases:  (parsed.keyPhrases || []).map(String),
//       readingTime: Number(parsed.readingTime) || null,
//       wordCount:   Number(parsed.wordCount)   || null,
//     };
//   } catch { return null; }
// }

// // ── Start ─────────────────────────────────────────────────────────────────────
// app.listen(PORT, () => {
//   console.log(`SMD Proxy running on port ${PORT}`);
//   console.log(`AI provider: ${
//     process.env.OPENROUTER_API_KEY ? 'OpenRouter' :
//     process.env.ANTHROPIC_API_KEY  ? 'Anthropic'  :
//     process.env.OPENAI_API_KEY     ? 'OpenAI'     : '⚠️  NO KEY SET'
//   }`);
// });

/**
 * SMD Extension — Proxy Server
 *
 * Sits between the Chrome extension and the AI provider.
 * YOUR API key lives here in .env — never in the extension.
 *
 * Deploy free on Render.com (render.com/docs/free)
 */

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(express.json({ limit: "50kb" }));

// CORS — only allow requests from Chrome extensions
app.use(
  cors({
    origin: (origin, cb) => {
      // Allow Chrome extensions (chrome-extension://*) and local dev
      if (
        !origin ||
        origin.startsWith("chrome-extension://") ||
        origin === "http://localhost:3000"
      ) {
        return cb(null, true);
      }
      cb(new Error("Not allowed by CORS"));
    },
  }),
);

// Rate limiting — 30 requests per minute per IP
const limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: "Too many requests. Please wait a moment." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/summarize", limiter);

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/", (_req, res) => {
  res.json({ status: "ok", service: "SMD Extension Proxy" });
});

// ── Main summarize endpoint ───────────────────────────────────────────────────
app.post("/summarize", async (req, res) => {
  const { content, title, style } = req.body;

  if (!content || content.trim().length < 50) {
    return res.status(400).json({ error: "Not enough content to summarize." });
  }

  const prompt = buildPrompt(content, title, style);

  try {
    const text = await callAI(prompt);
    const summary = parseResponse(text);

    if (!summary) {
      return res
        .status(500)
        .json({ error: "Could not parse AI response. Try again." });
    }

    return res.json({ success: true, summary });
  } catch (err) {
    console.error("AI call failed:", err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── AI Provider — picks based on which key is in .env ────────────────────────
async function callAI(prompt) {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const openrouterKey = process.env.OPENROUTER_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (anthropicKey) return callAnthropic(anthropicKey, prompt);
  if (openrouterKey) return callOpenRouter(openrouterKey, prompt);
  if (openaiKey) return callOpenAI(openaiKey, prompt);

  throw new Error(
    "No API key configured on the server. Add one to your .env file.",
  );
}

// ── OpenRouter ────────────────────────────────────────────────────────────────
async function callOpenRouter(apiKey, prompt) {
  const FREE_MODELS = [
    "deepseek/deepseek-chat-v3-0324:free",
    "meta-llama/llama-4-maverick:free",
    "qwen/qwen3-235b-a22b:free",
    "qwen/qwen3-8b:free",
    "google/gemma-3-27b-it:free",
  ];

  let lastError = "";
  for (const model of FREE_MODELS) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
          "HTTP-Referer": "https://smd-extension.vercel.app",
          "X-Title": "SMD Extension",
        },
        body: JSON.stringify({
          model,
          max_tokens: 1024,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        lastError = b?.error?.message || `OpenRouter ${res.status}`;
        continue;
      }

      const text = (await res.json())?.choices?.[0]?.message?.content;
      if (!text || text.trim().length < 10) {
        lastError = `Empty from ${model}`;
        continue;
      }
      return text;
    } catch (err) {
      lastError = err.message;
      continue;
    }
  }
  throw new Error(`All models failed: ${lastError}`);
}

// ── Anthropic ─────────────────────────────────────────────────────────────────
async function callAnthropic(apiKey, prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    throw new Error(b?.error?.message || `Anthropic ${res.status}`);
  }
  const text = (await res.json())?.content?.[0]?.text;
  if (!text) throw new Error("Empty response from Anthropic");
  return text;
}

// ── OpenAI ────────────────────────────────────────────────────────────────────
async function callOpenAI(apiKey, prompt) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      max_tokens: 1024,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    throw new Error(b?.error?.message || `OpenAI ${res.status}`);
  }
  const text = (await res.json())?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Empty response from OpenAI");
  return text;
}

// ── Prompt Builder ────────────────────────────────────────────────────────────
function buildPrompt(content, title, style) {
  const truncated = content.slice(0, 6000);
  const styleGuides = {
    detailed:
      "Create 5-8 concise bullet points, 3-5 key insights, and a 2-3 sentence TL;DR.",
    brief:
      "Create exactly 3 bullet points, 2 key insights, and a 1-sentence TL;DR.",
    academic:
      "Create 5-7 bullet points with precise academic language, 4 key insights highlighting methodology/findings, and a structured abstract-style TL;DR.",
    tldr: "Create 3 bullet points, 2 key insights, and a detailed 3-4 sentence TL;DR paragraph.",
  };
  return `You are an expert content analyst. Analyze the following webpage content and produce a structured summary.

Page Title: ${title || "Untitled"}

Content:
${truncated}

Instructions: ${styleGuides[style] || styleGuides.detailed}

Also extract 3-5 key phrases (2-4 words each) for highlighting.
Estimate reading time (whole number minutes) and word count.

Respond ONLY with valid JSON, no markdown, no extra text:
{
  "bullets": ["bullet 1", "bullet 2"],
  "insights": ["insight 1", "insight 2"],
  "tldr": "TL;DR here",
  "keyPhrases": ["phrase 1", "phrase 2"],
  "readingTime": 4,
  "wordCount": 850
}`;
}

// ── Response Parser ───────────────────────────────────────────────────────────
function parseResponse(text) {
  try {
    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed.bullets)) return null;
    return {
      bullets: (parsed.bullets || []).map(String),
      insights: (parsed.insights || []).map(String),
      tldr: String(parsed.tldr || ""),
      keyPhrases: (parsed.keyPhrases || []).map(String),
      readingTime: Number(parsed.readingTime) || null,
      wordCount: Number(parsed.wordCount) || null,
    };
  } catch {
    return null;
  }
}

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`SMD Proxy running on port ${PORT}`);
  console.log(
    `AI provider: ${
      process.env.OPENROUTER_API_KEY
        ? "OpenRouter"
        : process.env.ANTHROPIC_API_KEY
          ? "Anthropic"
          : process.env.OPENAI_API_KEY
            ? "OpenAI"
            : "⚠️  NO KEY SET"
    }`,
  );
});
