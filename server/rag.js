import { neon } from "@neondatabase/serverless";
import { getEmbedding } from "./embeddings.js";
import {
  logEmbeddingRequest,
  logEmbeddingResponse,
  logVectorSearch,
  logVectorResults,
} from "./logger.js";

const sql = neon(process.env.DATABASE_URL);

// ── Semantic search using pgvector ──
export async function searchProducts(query, filters = {}) {
  const { category, maxPrice, minPrice, limit = 10 } = filters;

  // Step 1 — embed the query
  logEmbeddingRequest(query, "query");
  const queryVector = await getEmbedding(query, "query");
  logEmbeddingResponse(queryVector.length, queryVector);

  // Step 2 — build dynamic WHERE clause
  const conditions = [];
  const values     = [];
  let   paramIdx  = 2;   // $1 = vector, starts at $2

  if (category) {
    conditions.push(`category = $${paramIdx}`);
    values.push(category);
    paramIdx++;
  }

  if (maxPrice !== undefined) {
    conditions.push(`price <= $${paramIdx}`);
    values.push(maxPrice);
    paramIdx++;
  }

  if (minPrice !== undefined) {
    conditions.push(`price >= $${paramIdx}`);
    values.push(minPrice);
    paramIdx++;
  }

  const whereClause = conditions.length > 0
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  logVectorSearch(query, filters, limit);

  // Step 3 — cosine similarity search
  // 1 - (vector <=> query) = similarity score (higher = more similar)
  const results = await sql(
    `SELECT
       product_id,
       name,
       description,
       category,
       price,
       rating,
       tags,
       1 - (embedding <=> $1::vector) AS similarity
     FROM products
     ${whereClause}
     ORDER BY embedding <=> $1::vector
     LIMIT ${limit}`,
    [JSON.stringify(queryVector), ...values]
  );

  logVectorResults(results);
  return results;
}

// ── Filter and rank results ──
export function filterAndRank(results, filters = {}) {
  const { maxPrice, minPrice, minRating, category, sortBy = "relevance" } = filters;

  let filtered = [...results];

  if (maxPrice !== undefined)
    filtered = filtered.filter(p => p.price <= maxPrice);

  if (minPrice !== undefined)
    filtered = filtered.filter(p => p.price >= minPrice);

  if (minRating !== undefined)
    filtered = filtered.filter(p => p.rating >= minRating);

  if (category)
    filtered = filtered.filter(p => p.category === category);

  // Sort
  if (sortBy === "price_asc")
    filtered.sort((a, b) => a.price - b.price);
  else if (sortBy === "price_desc")
    filtered.sort((a, b) => b.price - a.price);
  else if (sortBy === "rating")
    filtered.sort((a, b) => b.rating - a.rating);
  else
    filtered.sort((a, b) => (b.similarity || 0) - (a.similarity || 0));

  return filtered;
}
