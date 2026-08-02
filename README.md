# 🔍 Site Search Agent

AI-powered semantic product search using real vector embeddings.
Anthropic Claude + Voyage AI embeddings + Neon pgvector.

New concepts vs Projects 1 and 2:
  - Real embeddings (Voyage AI voyage-3-lite, 512 dimensions)
  - pgvector cosine similarity search in Neon Postgres
  - Two-phase RAG pipeline (indexing + querying)
  - Vocabulary mismatch solved — "footwear for jogging" finds running shoes

---

## Quick Start

Step 1: Install
  cd server && npm install
  cd ../client && npm install

Step 2: Configure
  cd server
  cp .env.example .env
  Fill in:
    ANTHROPIC_API_KEY=sk-ant-xxxx
    VOYAGE_API_KEY=pa-xxxxxxxxxxxx
    DATABASE_URL=postgresql://...

Step 3: Seed database (run once)
  cd server
  npm run seed
  Embeds 50 products via Voyage AI and stores in pgvector
  Takes 2-3 minutes on free Voyage AI tier

Step 4: Start
  Terminal 1: cd server && npm run dev   (port 3003)
  Terminal 2: cd client && npm run dev   (port 5175)

---

## How It Works — Full Detailed Flow

==========================================================
PHASE 1 — INDEXING (seed.js, runs once)
==========================================================

Product catalog (50 products)
        |
        v
For each product, create text:
  "Nike Air Zoom Pegasus 40.
   Lightweight daily running shoe with responsive cushioning.
   Tags: running, lightweight, comfort, daily trainer"
        |
        v
Voyage AI API Request:
  POST https://api.voyageai.com/v1/embeddings
  Authorization: Bearer pa-xxxxxxxxxxxx
  {
    "model":      "voyage-3-lite",
    "input":      ["Nike Air Zoom Pegasus 40. Lightweight..."],
    "input_type": "document"
  }
        |
        v
Voyage AI Response:
  {
    "data": [{
      "embedding": [0.023, 0.187, -0.045, 0.312, ...]
    }]
  }
  (512 numbers per product)
        |
        v
Stored in Neon Postgres:
  INSERT INTO products
    (product_id, name, description, category, price, rating, tags, embedding)
  VALUES
    ('prod_001', 'Nike Air Zoom...', '...', 'shoes', 47.99, 4.5, [...], '[0.023, 0.187...]'::vector)

After seeding:
  50 rows in products table
  Each row has 512-dimensional vector
  ivfflat index for fast similarity search

==========================================================
PHASE 2 — QUERYING (every search)
==========================================================

----------------------------------------------------------
STEP 1 — User Input
----------------------------------------------------------

  "comfortable running shoes under $50"

----------------------------------------------------------
STEP 2 — System Prompt (sent every turn, never changes)
----------------------------------------------------------

  You are a helpful product search assistant for an online store.

  When a user searches for products:
  1. ALWAYS call search_products first with their natural language query
  2. If user mentions price limits → call filter_results with max_price/min_price
  3. If user asks about a specific product → call get_product_detail
  4. Present results in a friendly, helpful way with key details

  Available categories: shoes, electronics, clothing, sports, books

----------------------------------------------------------
STEP 3 — Tool Definitions (sent every turn, never changes)
----------------------------------------------------------

  [
    {
      "name": "search_products",
      "description": "Search the product catalog using semantic similarity.
                      Returns products matching the MEANING of the query.
                      ALWAYS call this first.",
      "input_schema": {
        "type": "object",
        "properties": {
          "query":    { "type": "string",  "description": "Natural language search query" },
          "category": { "type": "string",  "description": "Optional: shoes, electronics, clothing, sports, books" },
          "limit":    { "type": "number",  "description": "Max results (default 10)" }
        },
        "required": ["query"]
      }
    },
    {
      "name": "filter_results",
      "description": "Filter and sort search results by price, rating, or category.",
      "input_schema": {
        "type": "object",
        "properties": {
          "results":    { "type": "array"  },
          "max_price":  { "type": "number" },
          "min_price":  { "type": "number" },
          "min_rating": { "type": "number" },
          "category":   { "type": "string" },
          "sort_by":    { "type": "string", "description": "relevance, price_asc, price_desc, rating" },
          "top_n":      { "type": "number" }
        },
        "required": ["results"]
      }
    },
    {
      "name": "get_product_detail",
      "description": "Get full details of a specific product by ID.",
      "input_schema": {
        "type": "object",
        "properties": {
          "product_id": { "type": "string", "description": "e.g. prod_001" }
        },
        "required": ["product_id"]
      }
    }
  ]

----------------------------------------------------------
STEP 4 — LLM Request Turn 1
----------------------------------------------------------

  {
    "model":   "claude-sonnet-4-6",
    "system":  "...system prompt above...",
    "tools":   [...3 tool definitions...],
    "messages": [
      {
        "role":    "user",
        "content": "comfortable running shoes under $50"
      }
    ]
  }

----------------------------------------------------------
STEP 5 — LLM Response Turn 1
----------------------------------------------------------

  {
    "stop_reason": "tool_use",
    "content": [
      {
        "type": "text",
        "text": "Let me search for comfortable running shoes for you."
      },
      {
        "type":  "tool_use",
        "id":    "tool_001",
        "name":  "search_products",
        "input": {
          "query":    "comfortable running shoes",
          "category": "shoes",
          "limit":    10
        }
      }
    ],
    "usage": {
      "input_tokens":  420,
      "output_tokens": 85
    }
  }

  stop_reason: "tool_use" → loop continues

----------------------------------------------------------
STEP 6 — RAG Execution: search_products
----------------------------------------------------------

  Query: "comfortable running shoes"
        |
        v
  Voyage AI embedding request (input_type: "query"):
    POST https://api.voyageai.com/v1/embeddings
    {
      "model":      "voyage-3-lite",
      "input":      ["comfortable running shoes"],
      "input_type": "query"
    }
        |
        v
  Query vector: [0.021, 0.185, -0.041, 0.308, ...]  (512 numbers)
        |
        v
  pgvector cosine similarity search:
    SELECT
      product_id, name, price, rating,
      1 - (embedding <=> '[0.021, 0.185...]'::vector) AS similarity
    FROM products
    WHERE category = 'shoes'
    ORDER BY embedding <=> '[0.021, 0.185...]'::vector
    LIMIT 10

  Results returned with similarity scores:
    prod_001  Nike Air Zoom Pegasus 40  $47.99  similarity: 0.9421
    prod_005  Brooks Ghost 15           $44.99  similarity: 0.9187
    prod_004  Hoka Clifton 9            $49.99  similarity: 0.9043
    prod_003  New Balance Fresh Foam    $64.99  similarity: 0.8876
    prod_002  Adidas Ultraboost 23      $89.99  similarity: 0.8654
    prod_007  ASICS Gel-Nimbus 25       $74.99  similarity: 0.8521
    prod_006  Saucony Endorphin Speed   $99.99  similarity: 0.8234
    prod_008  Vans Old Skool            $39.99  similarity: 0.6123
    prod_009  Converse Chuck Taylor     $34.99  similarity: 0.5876
    prod_010  Merrell Moab 3 Hiking     $79.99  similarity: 0.5234

----------------------------------------------------------
STEP 7 — LLM Request Turn 2
----------------------------------------------------------

  {
    "model":  "claude-sonnet-4-6",
    "system": "...same system prompt...",
    "tools":  [...same tools...],
    "messages": [
      {
        "role":    "user",
        "content": "comfortable running shoes under $50"
      },
      {
        "role":    "assistant",
        "content": [
          { "type": "text",     "text": "Let me search..." },
          { "type": "tool_use", "id": "tool_001", "name": "search_products",
            "input": { "query": "comfortable running shoes", "category": "shoes" } }
        ]
      },
      {
        "role": "user",
        "content": [
          {
            "type":        "tool_result",
            "tool_use_id": "tool_001",
            "content":     "{\"found\": 10, \"products\": [...]}"
          }
        ]
      }
    ]
  }

----------------------------------------------------------
STEP 8 — LLM Response Turn 2
----------------------------------------------------------

  {
    "stop_reason": "tool_use",
    "content": [
      {
        "type":  "tool_use",
        "id":    "tool_002",
        "name":  "filter_results",
        "input": {
          "results":   [...10 products from search...],
          "max_price": 50,
          "sort_by":   "relevance",
          "top_n":     3
        }
      }
    ],
    "usage": {
      "input_tokens":  890,
      "output_tokens": 120
    }
  }

  stop_reason: "tool_use" → loop continues

----------------------------------------------------------
STEP 9 — filter_results Execution
----------------------------------------------------------

  Input: 10 products + max_price: 50
        |
        v
  Filter: keep only price <= 50
    Nike Air Zoom Pegasus  $47.99  ✅ keep
    Brooks Ghost 15        $44.99  ✅ keep
    Hoka Clifton 9         $49.99  ✅ keep
    New Balance 1080       $64.99  ❌ removed
    Adidas Ultraboost      $89.99  ❌ removed
    ...rest removed
        |
        v
  Sort by relevance (similarity score)
  Return top 3

----------------------------------------------------------
STEP 10 — LLM Request Turn 3
----------------------------------------------------------

  {
    "messages": [
      { "role": "user",      "content": "comfortable running shoes under $50" },
      { "role": "assistant", "content": [ ...search tool_use... ] },
      { "role": "user",      "content": [ ...search tool_result... ] },
      { "role": "assistant", "content": [ ...filter tool_use... ] },
      {
        "role": "user",
        "content": [
          {
            "type":        "tool_result",
            "tool_use_id": "tool_002",
            "content":     "{\"filtered_count\": 3, \"products\": [Nike, Brooks, Hoka]}"
          }
        ]
      }
    ]
  }

----------------------------------------------------------
STEP 11 — LLM Response Turn 3 (Final)
----------------------------------------------------------

  {
    "stop_reason": "end_turn",
    "content": [
      {
        "type": "text",
        "text": "Here are 3 comfortable running shoes under $50:

                 1. Nike Air Zoom Pegasus 40 — $47.99 ⭐ 4.5
                    Lightweight daily trainer with responsive cushioning.
                    Perfect for everyday runs.

                 2. Brooks Ghost 15 — $44.99 ⭐ 4.4
                    Versatile everyday shoe with soft cushioning.
                    Works for all types of runners.

                 3. Hoka Clifton 9 — $49.99 ⭐ 4.7
                    Maximum cushion road shoe. Soft and lightweight,
                    great for recovery runs."
      }
    ],
    "usage": {
      "input_tokens":  1240,
      "output_tokens": 185
    }
  }

  stop_reason: "end_turn" → loop exits → shown to user

---

## Vocabulary Mismatch — The Key Test

  Keyword search:
    "footwear for jogging" → searches "footwear" "jogging"
    → NO products match (wrong words) ❌

  Vector search (what we built):
    "footwear for jogging"
    → Voyage AI embeds query → [0.019, 0.181, ...]
    → Compare against stored vectors
    → Nike Air Zoom: similarity 0.89 ✅
    → Brooks Ghost:  similarity 0.86 ✅
    → Found running shoes even with different words ✅

---

## What's in the Log Files

  Every session creates server/logs/session-*.txt:

  Session header (provider, model, DB)
  System prompt
  User query
  Embedding request → query text sent to Voyage AI
  Embedding response → 512 vector numbers (first 5 shown)
  LLM Request Turn 1 → full messages[] + tools JSON
  LLM Response Turn 1 → full Anthropic response + token counts
  LLM Decision → which tool chosen and input
  Tool call → exact input sent to tool
  Vector search → similarity scores for each product
  Vector results → ranked product list
  Tool result → full result returned to LLM
  LLM Request Turn 2 → updated messages[] with tool results
  LLM Response Turn 2 → next tool decision
  (repeats per turn)
  Final response → text shown to user
  Session complete → total tokens + approx cost in USD

---

## What's New vs Previous Projects

  Project 1 (Calendar):
    No RAG, no DB, 2 tools, keyword only

  Project 2 (IT Support):
    JSON keyword RAG, no DB, 5 tools

  Project 3 (Site Search):   ← this project
    Real embeddings (Voyage AI) ✅
    pgvector in Neon Postgres ✅
    Cosine similarity scoring ✅
    Vocabulary mismatch solved ✅
    Metadata filtering (price, rating) ✅
    Token cost logged per session ✅

---

## Project Structure

  server/
    index.js       Express server (port 3003)
    agent.js       Agentic loop + Anthropic SDK
    rag.js         pgvector search + filter/rank
    embeddings.js  Voyage AI embedding calls
    db.js          Neon Postgres + pgvector schema
    seed.js        Seed 50 products with embeddings
    logger.js      Full session logging
    .env.example   Environment variables template

  client/
    src/App.jsx    React UI with product cards (port 5175)

---

## Environment Variables

  ANTHROPIC_API_KEY   Claude for LLM reasoning
  VOYAGE_API_KEY      Voyage AI for embeddings
  DATABASE_URL        Neon Postgres connection string

---

## Try These Searches

  Exact match:
    running shoes

  Price filter:
    running shoes under $50

  Vocabulary mismatch test:
    footwear for jogging

  Natural language:
    something to listen to music on the go

  Home fitness:
    I want to get fit at home without going to gym

  Gift ideas:
    gifts under $20 for someone who loves fitness

  Cold weather:
    warm layers for cold weather outdoor adventures
