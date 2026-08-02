import { useState } from "react";

const SERVER_URL = "http://localhost:3003";

const STEP_CONFIG = {
  tool_call:   { icon: "🔧", label: "Tool Call",   bg: "#eff6ff", border: "#bfdbfe", color: "#1e40af" },
  tool_result: { icon: "📋", label: "Tool Result", bg: "#f0fdf4", border: "#bbf7d0", color: "#166534" },
  final:       { icon: "✅", label: "Results",     bg: "#fefce8", border: "#fde68a", color: "#92400e" },
};

const TOOL_LABELS = {
  search_products:   "🔍 Vector Search (pgvector + Voyage AI)",
  filter_results:    "⚡ Filter & Rank Results",
  get_product_detail:"📦 Get Product Detail",
};

const SAMPLES = [
  "comfortable running shoes under $50",
  "wireless noise cancelling headphones for travel",
  "warm jacket that packs small",
  "books about productivity and focus",
  "home gym equipment under $30",
  "waterproof hiking gear",
];

// ── Product Card ──
function ProductCard({ product }) {
  const stars = "★".repeat(Math.round(product.rating)) + "☆".repeat(5 - Math.round(product.rating));

  return (
    <div style={{
      background: "white", border: "1px solid #e2e8f0",
      borderRadius: "10px", padding: "16px",
      display: "flex", flexDirection: "column", gap: "6px",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a", lineHeight: 1.3, flex: 1 }}>
          {product.name}
        </div>
        <div style={{ fontSize: "14px", fontWeight: 700, color: "#059669", marginLeft: "12px", whiteSpace: "nowrap" }}>
          ${product.price}
        </div>
      </div>
      <div style={{ fontSize: "11px", color: "#f59e0b" }}>{stars} {product.rating}/5</div>
      <div style={{ fontSize: "12px", color: "#64748b", lineHeight: 1.5 }}>{product.description}</div>
      <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "4px" }}>
        <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "20px",
          background: "#eff6ff", color: "#3b82f6", border: "1px solid #bfdbfe" }}>
          {product.category}
        </span>
        {product.similarity && (
          <span style={{ fontSize: "10px", padding: "2px 7px", borderRadius: "20px",
            background: "#f0fdf4", color: "#059669", border: "1px solid #bbf7d0" }}>
            {(product.similarity * 100).toFixed(0)}% match
          </span>
        )}
      </div>
    </div>
  );
}

// ── Step Card ──
function StepCard({ step }) {
  const [expanded, setExpanded] = useState(false);
  const config = STEP_CONFIG[step.type] || STEP_CONFIG.final;
  const label  = TOOL_LABELS[step.name] || step.name;

  // Extract products from tool results
  const products = step.result?.products || step.result?.product ? [step.result.product] : null;

  return (
    <div style={{
      border: `1px solid ${config.border}`, borderRadius: "10px",
      marginBottom: "10px", background: config.bg, overflow: "hidden",
    }}>
      {/* Header */}
      <div
        onClick={() => step.type !== "final" && setExpanded(!expanded)}
        style={{ display: "flex", alignItems: "center", gap: "10px",
          padding: "12px 16px", cursor: step.type !== "final" ? "pointer" : "default" }}
      >
        <span style={{ fontSize: "18px" }}>{config.icon}</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, color: config.color, fontSize: "11px",
            textTransform: "uppercase", letterSpacing: "0.05em" }}>
            {config.label}
          </div>
          {step.name && (
            <div style={{ fontSize: "13px", color: "#374151", marginTop: "2px" }}>{label}</div>
          )}
          {step.result?.found !== undefined && (
            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
              {step.result.found} products found
            </div>
          )}
          {step.result?.filtered_count !== undefined && (
            <div style={{ fontSize: "12px", color: "#64748b", marginTop: "2px" }}>
              {step.result.showing} products after filtering
            </div>
          )}
        </div>
        {step.type !== "final" && (
          <span style={{ color: "#9ca3af", fontSize: "12px" }}>{expanded ? "▲" : "▼"}</span>
        )}
      </div>

      {/* Final response — show products */}
      {step.type === "final" && step.content && (
        <div style={{ padding: "0 16px 16px" }}>
          <p style={{ fontSize: "14px", color: "#92400e", lineHeight: 1.6, marginBottom: "12px" }}>
            {step.content}
          </p>
        </div>
      )}

      {/* Product results in tool_result */}
      {step.type === "tool_result" && products && products.length > 0 && (
        <div style={{ padding: "0 16px 16px", display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "10px" }}>
          {products.slice(0, 6).map((p, i) => p && <ProductCard key={i} product={p} />)}
        </div>
      )}

      {/* Expandable raw data */}
      {expanded && (
        <div style={{ padding: "0 16px 14px" }}>
          {step.args && (
            <div style={{ marginBottom: "8px" }}>
              <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "4px",
                fontFamily: "monospace", textTransform: "uppercase" }}>Input</div>
              <pre style={{ margin: 0, fontSize: "11px", color: "#1e40af",
                background: "#dbeafe", padding: "8px", borderRadius: "6px", overflowX: "auto" }}>
                {JSON.stringify(step.args, null, 2)}
              </pre>
            </div>
          )}
          {step.result && !products && (
            <div>
              <div style={{ fontSize: "10px", color: "#6b7280", marginBottom: "4px",
                fontFamily: "monospace", textTransform: "uppercase" }}>Raw Result</div>
              <pre style={{ margin: 0, fontSize: "11px", color: "#166534",
                background: "#dcfce7", padding: "8px", borderRadius: "6px", overflowX: "auto" }}>
                {JSON.stringify(step.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main App ──
export default function App() {
  const [query,   setQuery]   = useState("");
  const [steps,   setSteps]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const handleSearch = async () => {
    if (!query.trim() || loading) return;
    setLoading(true);
    setSteps([]);
    setError("");

    try {
      const res  = await fetch(`${SERVER_URL}/search`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ query }),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setSteps(data.steps);
    } catch (err) {
      setError(err.message.includes("fetch")
        ? "Cannot connect to server. Make sure server is running on port 3003."
        : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f1f5f9", padding: "40px 16px",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
          <div style={{ fontSize: "48px", marginBottom: "8px" }}>🔍</div>
          <h1 style={{ margin: 0, fontSize: "24px", fontWeight: 700, color: "#0f172a" }}>
            Site Search Agent
          </h1>
          <p style={{ margin: "6px 0 0", color: "#64748b", fontSize: "14px" }}>
            Semantic Search · Voyage AI Embeddings · pgvector · Anthropic Claude
          </p>
        </div>

        {/* Search Box */}
        <div style={{ background: "white", borderRadius: "12px", padding: "20px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.1)", marginBottom: "20px" }}>

          <div style={{ display: "flex", gap: "10px", marginBottom: "14px" }}>
            <input
              type="text"
              placeholder='e.g. "comfortable running shoes under $50"'
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              style={{ flex: 1, padding: "12px 16px", borderRadius: "8px",
                border: "1px solid #e2e8f0", fontSize: "15px", outline: "none" }}
            />
            <button
              onClick={handleSearch}
              disabled={loading || !query.trim()}
              style={{ padding: "12px 24px", background: loading ? "#94a3b8" : "#3b82f6",
                color: "white", border: "none", borderRadius: "8px",
                cursor: loading ? "not-allowed" : "pointer", fontSize: "15px", fontWeight: 600,
                whiteSpace: "nowrap" }}
            >
              {loading ? "⏳..." : "Search →"}
            </button>
          </div>

          {/* Sample queries */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {SAMPLES.map((s, i) => (
              <button
                key={i}
                onClick={() => setQuery(s)}
                style={{ fontSize: "11px", padding: "4px 10px", borderRadius: "20px",
                  border: "1px solid #e2e8f0", background: "#f8fafc",
                  cursor: "pointer", color: "#475569" }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div style={{ padding: "12px 16px", background: "#fef2f2",
            border: "1px solid #fecaca", borderRadius: "10px",
            color: "#dc2626", marginBottom: "16px", fontSize: "14px" }}>
            ❌ {error}
          </div>
        )}

        {/* Steps */}
        {steps.length > 0 && (
          <div style={{ background: "white", borderRadius: "12px", padding: "20px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
            <h3 style={{ margin: "0 0 16px", fontSize: "15px", color: "#374151", fontWeight: 700 }}>
              Agent Steps ({steps.length}) — click tool steps to expand
            </h3>
            {steps.map((step, i) => <StepCard key={i} step={step} />)}
          </div>
        )}

      </div>
    </div>
  );
}
