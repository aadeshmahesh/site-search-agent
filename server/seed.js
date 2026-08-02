import "dotenv/config";
import { sql, initDB } from "./db.js";
import { getBatchEmbeddings } from "./embeddings.js";


// ── 50 Sample Products ──
const catalog = [
  // Shoes
  { id: "prod_001", name: "Nike Air Zoom Pegasus 40", description: "Lightweight daily running shoe with responsive cushioning. Perfect for long distance runs and everyday training.", category: "shoes", price: 47.99, rating: 4.5, tags: ["running", "lightweight", "comfort", "daily trainer"] },
  { id: "prod_002", name: "Adidas Ultraboost 23", description: "Premium running shoe with Boost midsole for exceptional energy return. Ideal for serious runners.", category: "shoes", price: 89.99, rating: 4.8, tags: ["running", "premium", "energy return", "boost"] },
  { id: "prod_003", name: "New Balance Fresh Foam 1080", description: "Ultra cushioned running shoe for maximum comfort on long runs. Great for marathon training.", category: "shoes", price: 64.99, rating: 4.6, tags: ["running", "cushion", "marathon", "comfort"] },
  { id: "prod_004", name: "Hoka Clifton 9", description: "Maximum cushion road running shoe. Soft, lightweight, and perfect for recovery runs.", category: "shoes", price: 49.99, rating: 4.7, tags: ["running", "max cushion", "recovery", "road"] },
  { id: "prod_005", name: "Brooks Ghost 15", description: "Versatile everyday running shoe with soft cushioning. Works for all types of runners.", category: "shoes", price: 44.99, rating: 4.4, tags: ["running", "versatile", "everyday", "soft"] },
  { id: "prod_006", name: "Saucony Endorphin Speed 3", description: "Carbon fiber plated racing shoe for fast workouts and race day performance.", category: "shoes", price: 99.99, rating: 4.9, tags: ["racing", "carbon plate", "fast", "performance"] },
  { id: "prod_007", name: "ASICS Gel-Nimbus 25", description: "Premium long distance running shoe with GEL technology for superior shock absorption.", category: "shoes", price: 74.99, rating: 4.5, tags: ["running", "gel cushion", "long distance", "shock absorption"] },
  { id: "prod_008", name: "Vans Old Skool", description: "Classic skate shoe with durable canvas upper. Casual everyday sneaker with iconic style.", category: "shoes", price: 39.99, rating: 4.3, tags: ["casual", "skate", "classic", "everyday"] },
  { id: "prod_009", name: "Converse Chuck Taylor All Star", description: "Iconic canvas high-top sneaker. Timeless style for casual everyday wear.", category: "shoes", price: 34.99, rating: 4.2, tags: ["casual", "classic", "canvas", "high-top"] },
  { id: "prod_010", name: "Merrell Moab 3 Hiking Boot", description: "Waterproof hiking boot with excellent grip. Perfect for trail hiking and outdoor adventures.", category: "shoes", price: 79.99, rating: 4.6, tags: ["hiking", "waterproof", "trail", "outdoor", "grip"] },

  // Electronics
  { id: "prod_011", name: "Apple AirPods Pro 2", description: "Premium wireless earbuds with active noise cancellation and spatial audio. Best-in-class sound quality.", category: "electronics", price: 189.99, rating: 4.8, tags: ["earbuds", "wireless", "noise cancellation", "apple", "premium"] },
  { id: "prod_012", name: "Sony WH-1000XM5", description: "Industry-leading noise cancelling headphones with 30-hour battery life. Perfect for travel and work.", category: "electronics", price: 279.99, rating: 4.9, tags: ["headphones", "noise cancelling", "wireless", "travel", "sony"] },
  { id: "prod_013", name: "Anker Soundcore Q30", description: "Affordable wireless headphones with active noise cancellation and 40-hour battery. Great value.", category: "electronics", price: 44.99, rating: 4.3, tags: ["headphones", "wireless", "budget", "noise cancellation", "anker"] },
  { id: "prod_014", name: "Samsung Galaxy Buds2 Pro", description: "Compact wireless earbuds with hi-fi sound and intelligent ANC. Great for Samsung users.", category: "electronics", price: 149.99, rating: 4.5, tags: ["earbuds", "wireless", "samsung", "compact", "hi-fi"] },
  { id: "prod_015", name: "Kindle Paperwhite 11th Gen", description: "Waterproof e-reader with 6.8 inch glare-free display. Up to 10 weeks of battery life.", category: "electronics", price: 99.99, rating: 4.7, tags: ["e-reader", "kindle", "books", "waterproof", "amazon"] },
  { id: "prod_016", name: "Anker 65W USB-C Charger", description: "Compact fast charger with GaN technology. Charges laptop, phone, and tablet simultaneously.", category: "electronics", price: 29.99, rating: 4.6, tags: ["charger", "fast charging", "usb-c", "compact", "laptop"] },
  { id: "prod_017", name: "Logitech MX Master 3S", description: "Premium wireless mouse with MagSpeed scrolling. Perfect for productivity and creative work.", category: "electronics", price: 79.99, rating: 4.8, tags: ["mouse", "wireless", "productivity", "logitech", "ergonomic"] },
  { id: "prod_018", name: "Keychron K2 Mechanical Keyboard", description: "Compact wireless mechanical keyboard with RGB backlight. Great for typing and coding.", category: "electronics", price: 74.99, rating: 4.6, tags: ["keyboard", "mechanical", "wireless", "coding", "compact"] },
  { id: "prod_019", name: "Webcam Logitech C920", description: "Full HD 1080p webcam with built-in stereo microphone. Perfect for video calls and streaming.", category: "electronics", price: 49.99, rating: 4.4, tags: ["webcam", "HD", "video calls", "streaming", "logitech"] },
  { id: "prod_020", name: "Portable Charger Anker 20000mAh", description: "High capacity power bank with fast charging. Charges phone multiple times. Great for travel.", category: "electronics", price: 39.99, rating: 4.7, tags: ["power bank", "portable", "travel", "fast charging", "anker"] },

  // Clothing
  { id: "prod_021", name: "Patagonia Nano Puff Jacket", description: "Lightweight insulated jacket that packs down small. Warm, weather-resistant, and packable.", category: "clothing", price: 149.99, rating: 4.8, tags: ["jacket", "insulated", "packable", "warm", "outdoor"] },
  { id: "prod_022", name: "Uniqlo Ultra Light Down Jacket", description: "Incredibly lightweight down jacket that folds into its own pocket. Perfect for travel.", category: "clothing", price: 49.99, rating: 4.6, tags: ["jacket", "down", "lightweight", "travel", "packable"] },
  { id: "prod_023", name: "Levi's 511 Slim Jeans", description: "Classic slim fit jeans with stretch for all-day comfort. Versatile and timeless style.", category: "clothing", price: 44.99, rating: 4.4, tags: ["jeans", "slim fit", "casual", "denim", "versatile"] },
  { id: "prod_024", name: "Champion Reverse Weave Hoodie", description: "Heavy-weight fleece hoodie with shrink-resistant construction. Cozy and durable for everyday wear.", category: "clothing", price: 39.99, rating: 4.5, tags: ["hoodie", "fleece", "cozy", "casual", "warm"] },
  { id: "prod_025", name: "Nike Dri-FIT Running T-Shirt", description: "Moisture-wicking running shirt that keeps you dry and comfortable during workouts.", category: "clothing", price: 24.99, rating: 4.3, tags: ["t-shirt", "running", "moisture-wicking", "workout", "nike"] },
  { id: "prod_026", name: "Merino Wool Base Layer Top", description: "Soft merino wool base layer for cold weather. Naturally odor-resistant and temperature-regulating.", category: "clothing", price: 59.99, rating: 4.7, tags: ["base layer", "merino wool", "cold weather", "odor-resistant", "hiking"] },
  { id: "prod_027", name: "Columbia Rain Jacket", description: "Waterproof and breathable rain jacket with packable design. Essential for wet weather.", category: "clothing", price: 69.99, rating: 4.5, tags: ["rain jacket", "waterproof", "packable", "outdoor", "breathable"] },
  { id: "prod_028", name: "Adidas Jogger Track Pants", description: "Comfortable track pants with tapered fit. Great for workouts and casual wear.", category: "clothing", price: 34.99, rating: 4.2, tags: ["track pants", "jogger", "casual", "workout", "comfortable"] },
  { id: "prod_029", name: "Smartwool PhD Run Socks", description: "Merino wool running socks with targeted cushioning. Blister-resistant and moisture-wicking.", category: "clothing", price: 19.99, rating: 4.6, tags: ["socks", "running", "merino wool", "blister-resistant", "cushion"] },
  { id: "prod_030", name: "Buff Merino Wool Neck Gaiter", description: "Versatile merino neck gaiter for cold weather. Use as scarf, hat, or face covering.", category: "clothing", price: 24.99, rating: 4.4, tags: ["neck gaiter", "merino wool", "cold weather", "versatile", "outdoor"] },

  // Sports & Fitness
  { id: "prod_031", name: "Hydro Flask 32oz Water Bottle", description: "Insulated stainless steel water bottle that keeps drinks cold for 24 hours. Perfect for outdoor activities.", category: "sports", price: 39.99, rating: 4.8, tags: ["water bottle", "insulated", "stainless steel", "outdoor", "hydration"] },
  { id: "prod_032", name: "Theragun Mini Massage Gun", description: "Compact percussion massage gun for muscle recovery. Quiet motor and 3 speed settings.", category: "sports", price: 149.99, rating: 4.6, tags: ["massage gun", "recovery", "muscle", "compact", "theragun"] },
  { id: "prod_033", name: "Resistance Bands Set (5 bands)", description: "Set of 5 resistance bands with different tensions. Great for home workouts and physical therapy.", category: "sports", price: 19.99, rating: 4.4, tags: ["resistance bands", "home workout", "fitness", "physical therapy", "set"] },
  { id: "prod_034", name: "Garmin Forerunner 55 GPS Watch", description: "GPS running watch with heart rate monitor. Tracks pace, distance, and recovery time.", category: "sports", price: 149.99, rating: 4.5, tags: ["gps watch", "running", "heart rate", "garmin", "fitness tracker"] },
  { id: "prod_035", name: "Yoga Mat Manduka PRO", description: "Premium 6mm yoga mat with superior grip and cushioning. Lifetime guarantee.", category: "sports", price: 79.99, rating: 4.7, tags: ["yoga mat", "yoga", "grip", "premium", "fitness"] },
  { id: "prod_036", name: "Jump Rope Speed Cable", description: "Ball bearing speed jump rope for cardio workouts. Adjustable length and comfortable handles.", category: "sports", price: 14.99, rating: 4.3, tags: ["jump rope", "cardio", "speed", "workout", "fitness"] },
  { id: "prod_037", name: "Foam Roller 18 inch", description: "High-density foam roller for muscle recovery and myofascial release. Durable and textured.", category: "sports", price: 24.99, rating: 4.5, tags: ["foam roller", "recovery", "muscle", "myofascial", "fitness"] },
  { id: "prod_038", name: "Adjustable Dumbbell Set 5-25lb", description: "Space-saving adjustable dumbbells that replace 9 sets of weights. Perfect for home gym.", category: "sports", price: 149.99, rating: 4.7, tags: ["dumbbells", "home gym", "adjustable", "weights", "strength"] },
  { id: "prod_039", name: "Pull-up Bar Doorframe", description: "No-screw doorframe pull-up bar. Supports up to 300lbs. Easy to install and remove.", category: "sports", price: 29.99, rating: 4.2, tags: ["pull-up bar", "home gym", "strength", "upper body", "doorframe"] },
  { id: "prod_040", name: "Running Belt Waist Pack", description: "Slim running belt for carrying phone, keys, and cards. Bounce-free and sweat-resistant.", category: "sports", price: 19.99, rating: 4.3, tags: ["running belt", "waist pack", "running", "phone holder", "bounce-free"] },

  // Books
  { id: "prod_041", name: "Atomic Habits by James Clear", description: "Practical guide to building good habits and breaking bad ones. One of the best self-improvement books.", category: "books", price: 14.99, rating: 4.9, tags: ["habits", "self-improvement", "productivity", "psychology", "bestseller"] },
  { id: "prod_042", name: "Deep Work by Cal Newport", description: "Rules for focused success in a distracted world. Essential reading for knowledge workers.", category: "books", price: 12.99, rating: 4.7, tags: ["focus", "productivity", "deep work", "knowledge work", "distraction"] },
  { id: "prod_043", name: "The Pragmatic Programmer", description: "Classic software engineering guide covering best practices, tools, and career advice for developers.", category: "books", price: 39.99, rating: 4.8, tags: ["programming", "software engineering", "developer", "best practices", "career"] },
  { id: "prod_044", name: "Designing Data-Intensive Applications", description: "Comprehensive guide to building reliable, scalable, and maintainable data systems.", category: "books", price: 44.99, rating: 4.9, tags: ["data systems", "distributed systems", "scalability", "backend", "engineering"] },
  { id: "prod_045", name: "Clean Code by Robert Martin", description: "A handbook of agile software craftsmanship. Learn how to write readable, maintainable code.", category: "books", price: 34.99, rating: 4.6, tags: ["clean code", "software craftsmanship", "agile", "readable code", "programming"] },
  { id: "prod_046", name: "The Psychology of Money", description: "Timeless lessons on wealth, greed, and happiness. Explores how people think about money.", category: "books", price: 13.99, rating: 4.8, tags: ["money", "finance", "psychology", "wealth", "investing"] },
  { id: "prod_047", name: "Born to Run by Christopher McDougall", description: "Fascinating story about ultra-runners and the science of running barefoot. Inspiring and informative.", category: "books", price: 11.99, rating: 4.7, tags: ["running", "ultra marathon", "barefoot", "inspiring", "sports"] },
  { id: "prod_048", name: "Why We Sleep by Matthew Walker", description: "Science of sleep and dreams. Explains why sleep is crucial for health, memory, and performance.", category: "books", price: 13.99, rating: 4.7, tags: ["sleep", "health", "science", "memory", "performance"] },
  { id: "prod_049", name: "The Body: A Guide for Occupants", description: "Bill Bryson's fascinating exploration of the human body. Entertaining and educational.", category: "books", price: 15.99, rating: 4.6, tags: ["health", "human body", "science", "educational", "entertaining"] },
  { id: "prod_050", name: "Shoe Dog by Phil Knight", description: "Memoir by the creator of Nike. Inspiring story of building one of the world's most iconic brands.", category: "books", price: 12.99, rating: 4.8, tags: ["memoir", "nike", "entrepreneurship", "inspiring", "business"] },
];

async function seed() {


  console.log("🌱 Starting seed...");

  // Init DB tables
  await initDB();

  // Clear existing products
  await sql`DELETE FROM products`;
  console.log("🗑️  Cleared existing products");

  // Generate embeddings in batches of 10
  const batchSize = 10;
  let seeded = 0;

  for (let i = 0; i < catalog.length; i += batchSize) {
    const batch = catalog.slice(i, i + batchSize);

    // Create text for embedding: name + description + tags
    const texts = batch.map(p =>
      `${p.name}. ${p.description}. Tags: ${p.tags.join(", ")}`
    );

    console.log(`📦 Embedding batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(catalog.length/batchSize)}...`);

    // Get embeddings from Voyage AI
    const embeddings = await getBatchEmbeddings(texts, "document");

    // Insert products with embeddings
    for (let j = 0; j < batch.length; j++) {
      const product = batch[j];
      const embedding = embeddings[j];

      await sql`
        INSERT INTO products
          (product_id, name, description, category, price, rating, tags, embedding)
        VALUES (
          ${product.id},
          ${product.name},
          ${product.description},
          ${product.category},
          ${product.price},
          ${product.rating},
          ${JSON.stringify(product.tags)},
          ${JSON.stringify(embedding)}::vector
        )
        ON CONFLICT (product_id) DO UPDATE SET
          name        = EXCLUDED.name,
          description = EXCLUDED.description,
          embedding   = EXCLUDED.embedding
      `;

      seeded++;
      console.log(`  ✅ ${product.name}`);
    }

    // Small delay between batches
    if (i + batchSize < catalog.length) {
      await new Promise(r => setTimeout(r, 500));
    }
  }

  console.log(`\n✅ Seeded ${seeded} products with embeddings!`);
  process.exit(0);
}

seed().catch(err => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
