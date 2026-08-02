import "dotenv/config";

// ── Generate single embedding using Voyage AI ──
export async function getEmbedding(text, inputType = "query") {
  const response = await fetch("https://api.voyageai.com/v1/embeddings", {
    method:  "POST",
    headers: {
      "Content-Type":  "application/json",
      "Authorization": `Bearer ${process.env.VOYAGE_API_KEY}`,  // ← Voyage AI key
    },
    body: JSON.stringify({
      model:      "voyage-3-lite",
      input:      [text],
      input_type: inputType,   // "document" for indexing, "query" for search
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Voyage AI error: ${err}`);
  }

  const data = await response.json();
  return data.data[0].embedding;   // [0.23, 0.87, ...] — 512 numbers
}

// ── Generate embeddings for multiple texts (batch) ──
export async function getBatchEmbeddings(texts, inputType = "document") {
  const response = await fetch("https://api.voyageai.com/v1/embeddings", {
    method:  "POST",
    headers: {
      "Content-Type":  "application/json",
      "Authorization": `Bearer ${process.env.VOYAGE_API_KEY}`,  // ← Voyage AI key
    },
    body: JSON.stringify({
      model:      "voyage-3-lite",
      input:      texts,
      input_type: inputType,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Voyage AI batch error: ${err}`);
  }

  const data = await response.json();
  return data.data.map(d => d.embedding);
}
