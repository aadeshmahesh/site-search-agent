import fs   from "fs";
import path from "path";

const LOG_DIR  = "./logs";
const SESSION  = new Date().toISOString().replace(/[:.]/g, "-");
const LOG_FILE = path.join(LOG_DIR, `session-${SESSION}.txt`);

if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR);

function write(lines) {
  const text = lines.join("\n") + "\n";
  fs.appendFileSync(LOG_FILE, text, "utf8");
  process.stdout.write(text);
}

function divider(char = "─", width = 70) { return char.repeat(width); }
function ts() { return new Date().toISOString(); }

// ── Session ──
export function logSessionStart(query) {
  write([
    "",
    "╔" + "═".repeat(68) + "╗",
    "║        SITE SEARCH AGENT — SESSION LOG" + " ".repeat(28) + "║",
    "╚" + "═".repeat(68) + "╝",
    `Started  : ${ts()}`,
    `Provider : Anthropic Claude (claude-sonnet-4-6)`,
    `Embeddings: Voyage AI (voyage-3-lite)`,
    `DB       : Neon Postgres + pgvector`,
    `LogFile  : ${LOG_FILE}`,
    "",
  ]);
}

export function logSystemPrompt(prompt) {
  write([
    divider(),
    "📋 SYSTEM PROMPT",
    divider(),
    prompt,
    "",
  ]);
}

export function logUserQuery(query) {
  write([
    divider(),
    "👤 USER QUERY",
    divider(),
    query,
    "",
  ]);
}

// ── LLM ──
export function logLLMRequest(turn, messages, tools) {
  write([
    divider(),
    `🤖 LLM REQUEST — Turn ${turn}  [${ts()}]`,
    divider(),
    `Model            : claude-sonnet-4-6`,
    `Messages in ctx  : ${messages.length}`,
    `Tools available  : ${tools.map(t => t.name).join(", ")}`,
    `Last msg role    : ${messages[messages.length - 1]?.role}`,
    "",
    "── Full Request Body ──",
    JSON.stringify({ messages, tools }, null, 2),
    "",
  ]);
}

export function logLLMResponse(turn, response) {
  write([
    `🧠 LLM RESPONSE — Turn ${turn}  [${ts()}]`,
    divider("·"),
    `stop_reason      : ${response.stop_reason}`,
    `Input tokens     : ${response.usage?.input_tokens  || "N/A"}`,
    `Output tokens    : ${response.usage?.output_tokens || "N/A"}`,
    "",
    "── Full Response Body ──",
    JSON.stringify(response, null, 2),
    "",
  ]);
}

export function logLLMDecision(turn, toolCalls, finalText) {
  if (toolCalls?.length > 0) {
    write([
      `🎯 LLM DECISION — Turn ${turn}`,
      divider("·"),
      `Decision : CALL ${toolCalls.length} TOOL${toolCalls.length > 1 ? "S" : ""}`,
      ...toolCalls.map((tc, i) => [
        `  Tool ${i + 1} : ${tc.name}`,
        `  Input  : ${JSON.stringify(tc.input, null, 2)}`,
      ].join("\n")),
      "",
    ]);
  } else {
    write([
      `🎯 LLM DECISION — Turn ${turn}`,
      divider("·"),
      `Decision : FINAL RESPONSE (end_turn)`,
      `Text     : ${finalText}`,
      "",
    ]);
  }
}

// ── RAG / Embeddings ──
export function logEmbeddingRequest(text, inputType) {
  write([
    `🔢 EMBEDDING REQUEST  [${ts()}]`,
    divider("·"),
    `Model      : voyage-3-lite`,
    `Input type : ${inputType}`,
    `Text       : "${text}"`,
    "",
  ]);
}

export function logEmbeddingResponse(vectorLength, previewValues) {
  write([
    `📊 EMBEDDING RESPONSE`,
    divider("·"),
    `Vector dimensions : ${vectorLength}`,
    `First 5 values    : [${previewValues.slice(0, 5).map(v => v.toFixed(4)).join(", ")}...]`,
    "",
  ]);
}

export function logVectorSearch(query, filters, resultCount) {
  write([
    `🔍 VECTOR SEARCH  [${ts()}]`,
    divider("·"),
    `Query   : "${query}"`,
    `Filters : ${JSON.stringify(filters)}`,
    `Results : ${resultCount} products found`,
    "",
  ]);
}

export function logVectorResults(results) {
  write([
    `📦 VECTOR SEARCH RESULTS`,
    divider("·"),
    ...results.map((r, i) =>
      `  ${i + 1}. [${r.product_id}] ${r.name} — $${r.price} — score: ${r.similarity?.toFixed(4) || "N/A"}`
    ),
    "",
  ]);
}

// ── Tools ──
export function logToolCall(name, input) {
  write([
    `🔧 TOOL CALL : ${name}  [${ts()}]`,
    divider("·"),
    "Input:",
    JSON.stringify(input, null, 2),
    "",
  ]);
}

export function logToolResult(name, result) {
  write([
    `📋 TOOL RESULT : ${name}`,
    divider("·"),
    "Result:",
    JSON.stringify(result, null, 2),
    "",
  ]);
}

// ── Final ──
export function logFinalResponse(text) {
  write([
    divider(),
    "✅ FINAL RESPONSE TO USER",
    divider(),
    text,
    "",
  ]);
}

export function logSessionEnd(turns, totalInputTokens, totalOutputTokens) {
  const cost = ((totalInputTokens * 3) + (totalOutputTokens * 15)) / 1_000_000;
  write([
    divider("═"),
    "SESSION COMPLETE",
    divider("─"),
    `Turns          : ${turns}`,
    `Total input    : ${totalInputTokens} tokens`,
    `Total output   : ${totalOutputTokens} tokens`,
    `Approx cost    : $${cost.toFixed(6)}`,
    `Ended at       : ${ts()}`,
    `Log saved      : ${LOG_FILE}`,
    divider("═"),
    "",
  ]);
}

export function logError(context, err) {
  write([
    `❌ ERROR in ${context}  [${ts()}]`,
    divider("·"),
    `Message : ${err.message}`,
    `Stack   : ${err.stack || "N/A"}`,
    "",
  ]);
}

export { LOG_FILE };
