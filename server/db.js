import "dotenv/config";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

const sql = neon(process.env.DATABASE_URL);
export const db = drizzle(sql);
export { sql };

// ── Initialize DB — run once ──
export async function initDB() {
  // Enable pgvector extension
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;

  // Create products table with vector column using raw SQL
  await sql`
    CREATE TABLE IF NOT EXISTS products (
      id          SERIAL PRIMARY KEY,
      product_id  TEXT NOT NULL UNIQUE,
      name        TEXT NOT NULL,
      description TEXT NOT NULL,
      category    TEXT NOT NULL,
      price       REAL NOT NULL,
      rating      REAL NOT NULL,
      tags        JSONB NOT NULL,
      embedding   vector(512)
    )
  `;

  // Index for fast similarity search
  await sql`
    CREATE INDEX IF NOT EXISTS products_embedding_idx
    ON products USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 10)
  `;

  console.log("✅ DB initialized");
}
