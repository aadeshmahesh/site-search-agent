import "dotenv/config";
import express from "express";
import cors    from "cors";
import { runSearchAgent } from "./agent.js";
import { initDB } from "./db.js";

const app  = express();
const PORT = process.env.PORT || 3003;

app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", provider: "anthropic", model: "claude-sonnet-4-6" });
});

// Main search endpoint
app.post("/search", async (req, res) => {
  const { query } = req.body;

  if (!query || !query.trim()) {
    return res.status(400).json({ error: "query is required" });
  }

  console.log(`\n[Search] "${query}"`);

  try {
    const steps = await runSearchAgent(query.trim());
    console.log(`[Done] ${steps.length} steps`);
    res.json({ steps });
  } catch (err) {
    console.error("[Error]", err.message);
    res.status(500).json({ error: err.message });
  }
});

// Init DB then start server
initDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`\n✅ Site Search Agent running on http://localhost:${PORT}`);
      console.log(`   Provider  : Anthropic Claude (claude-sonnet-4-6)`);
      console.log(`   Embeddings: Voyage AI (voyage-3-lite)`);
      console.log(`   DB        : Neon Postgres + pgvector`);
      console.log(`\n   Run seed first: npm run seed\n`);
    });
  })
  .catch(err => {
    console.error("❌ DB init failed:", err.message);
    process.exit(1);
  });
