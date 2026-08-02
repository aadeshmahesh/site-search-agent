import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { searchProducts, filterAndRank } from "./rag.js";
import { neon } from "@neondatabase/serverless";
import {
  logSessionStart, logSystemPrompt, logUserQuery,
  logLLMRequest, logLLMResponse, logLLMDecision,
  logToolCall, logToolResult,
  logFinalResponse, logSessionEnd, logError,
} from "./logger.js";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const sql    = neon(process.env.DATABASE_URL);

// ── Tool Definitions — Anthropic format ──
const tools = [
  {
    name:        "search_products",
    description: "Search the product catalog using semantic similarity. Returns products matching the meaning of the query — not just exact keywords. ALWAYS call this first.",
    input_schema: {
      type: "object",
      properties: {
        query:    { type: "string",  description: "Natural language search query e.g. 'comfortable running shoes'" },
        category: { type: "string",  description: "Optional category filter: shoes, electronics, clothing, sports, books" },
        limit:    { type: "number",  description: "Max results to return (default 10)" },
      },
      required: ["query"],
    },
  },
  {
    name:        "filter_results",
    description: "Filter and sort search results by price, rating, category, or relevance. Call after search_products.",
    input_schema: {
      type: "object",
      properties: {
        results:   { type: "array",   description: "Results from search_products" },
        max_price: { type: "number",  description: "Maximum price filter" },
        min_price: { type: "number",  description: "Minimum price filter" },
        min_rating:{ type: "number",  description: "Minimum rating (0-5)" },
        category:  { type: "string",  description: "Category filter" },
        sort_by:   { type: "string",  description: "Sort order: relevance, price_asc, price_desc, rating" },
        top_n:     { type: "number",  description: "Return only top N results" },
      },
      required: ["results"],
    },
  },
  {
    name:        "get_product_detail",
    description: "Get full details of a specific product by ID. Call when user asks about a specific item.",
    input_schema: {
      type: "object",
      properties: {
        product_id: { type: "string", description: "Product ID e.g. prod_001" },
      },
      required: ["product_id"],
    },
  },
];

// ── Tool Executor ──
async function executeTool(name, input) {
  logToolCall(name, input);
  let result;

  switch (name) {

    case "search_products": {
      const rows = await searchProducts(input.query, {
        category: input.category,
        limit:    input.limit || 10,
      });

      result = {
        query:   input.query,
        found:   rows.length,
        products: rows.map(r => ({
          product_id:  r.product_id,
          name:        r.name,
          description: r.description,
          category:    r.category,
          price:       r.price,
          rating:      r.rating,
          tags:        r.tags,
          similarity:  parseFloat(r.similarity?.toFixed(4) || "0"),
        })),
      };
      break;
    }

    case "filter_results": {
      const filtered = filterAndRank(input.results, {
        maxPrice:  input.max_price,
        minPrice:  input.min_price,
        minRating: input.min_rating,
        category:  input.category,
        sortBy:    input.sort_by || "relevance",
      });

      const topN = input.top_n || filtered.length;

      result = {
        filtered_count: filtered.length,
        showing:        Math.min(topN, filtered.length),
        products:       filtered.slice(0, topN),
      };
      break;
    }

    case "get_product_detail": {
      const rows = await sql`
        SELECT * FROM products
        WHERE product_id = ${input.product_id}
        LIMIT 1
      `;

      result = rows.length > 0
        ? { found: true,  product: rows[0] }
        : { found: false, message: `Product ${input.product_id} not found` };
      break;
    }

    default:
      result = { error: `Unknown tool: ${name}` };
  }

  logToolResult(name, result);
  return result;
}

// ── System Prompt ──
const SYSTEM_PROMPT = `You are a helpful product search assistant for an online store.

When a user searches for products:
1. ALWAYS call search_products first with their natural language query
2. If user mentions price limits → call filter_results with max_price/min_price
3. If user asks about a specific product → call get_product_detail
4. Present results in a friendly, helpful way with key details

Available categories: shoes, electronics, clothing, sports, books

Be conversational and helpful. Highlight why each result matches the query.
If no results match, suggest alternative search terms.`;

// ── Agentic Loop ──
export async function runSearchAgent(userQuery) {
  logSessionStart(userQuery);
  logSystemPrompt(SYSTEM_PROMPT);
  logUserQuery(userQuery);

  const messages = [{ role: "user", content: userQuery }];
  const steps    = [];
  const maxTurns = 10;

  let turn             = 0;
  let totalInputTokens  = 0;
  let totalOutputTokens = 0;

  while (turn < maxTurns) {
    turn++;

    try {
      // ── Log full LLM request ──
      logLLMRequest(turn, messages, tools);

      // ── Call Anthropic ──
      const response = await client.messages.create({
        model:      "claude-sonnet-4-6",
        max_tokens: 1024,
        system:     SYSTEM_PROMPT,
        tools,
        messages,
      });

      // ── Log full LLM response ──
      logLLMResponse(turn, response);

      // ── Track tokens ──
      totalInputTokens  += response.usage?.input_tokens  || 0;
      totalOutputTokens += response.usage?.output_tokens || 0;

      // ── Extract tool calls ──
      const toolCalls = response.content.filter(b => b.type === "tool_use");
      const textBlock = response.content.find(b => b.type === "text");

      logLLMDecision(turn, toolCalls, textBlock?.text);

      // ── Final response ──
      if (response.stop_reason === "end_turn") {
        const finalText = response.content
          .filter(b => b.type === "text")
          .map(b => b.text)
          .join("");

        logFinalResponse(finalText);
        steps.push({ type: "final", content: finalText });
        break;
      }

      // ── Execute tool calls ──
      if (toolCalls.length > 0) {
        messages.push({ role: "assistant", content: response.content });

        const toolResults = [];

        for (const toolCall of toolCalls) {
          steps.push({
            type: "tool_call",
            name: toolCall.name,
            args: toolCall.input,
          });

          const toolResult = await executeTool(toolCall.name, toolCall.input);

          steps.push({
            type:   "tool_result",
            name:   toolCall.name,
            result: toolResult,
          });

          toolResults.push({
            type:        "tool_result",
            tool_use_id: toolCall.id,
            content:     JSON.stringify(toolResult),
          });
        }

        messages.push({ role: "user", content: toolResults });
        continue;
      }

      // Safety exit
      console.warn("[Agent] No tool calls and no end_turn — exiting");
      break;

    } catch (err) {
      logError(`Turn ${turn}`, err);
      throw err;
    }
  }

  logSessionEnd(turn, totalInputTokens, totalOutputTokens);
  return steps;
}
