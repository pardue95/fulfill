// Fills the gift catalog, and with --demo adds sample accounts and wishlists.
//   npm run seed -w @fullfill/api            catalog only (safe to run any time)
//   npm run seed -w @fullfill/api -- --demo  catalog plus demo accounts
// Never deletes anything.
import { loadConfig } from "./config.js";
import { connectDatabase, disconnectDatabase } from "./db.js";
import { CatalogGift, User, Wishlist } from "./models/index.js";
import { hashPassword } from "./auth/password.js";

const CATALOG = [
  ["Convertible crib", "Grows into a toddler bed"],
  ["Crib mattress", "Firm, waterproof cover"],
  ["Fitted crib sheets (set of 3)", "Breathable cotton"],
  ["Swaddle blankets (set of 4)", "Muslin, 47 × 47 in"],
  ["Sleep sacks (2)", "0–6 months"],
  ["Video baby monitor", "With night vision"],
  ["Car seat", "Rear-facing infant seat with base"],
  ["Stroller", "Folds with one hand"],
  ["Baby carrier", "Front and back carry"],
  ["Diaper bag backpack", "With changing pad"],
  ["Diapers, size 1", "Box of 120"],
  ["Diapers, newborn", "Box of 80"],
  ["Baby wipes (6 packs)", "Fragrance-free"],
  ["Changing pad", "Contoured, with cover"],
  ["Bottles (set of 4)", "Anti-colic, 8 oz"],
  ["Bottle drying rack", "Holds 12 bottles"],
  ["Burp cloths (pack of 6)", "Absorbent cotton"],
  ["Bouncer seat", "Gentle vibration"],
  ["Play mat", "With hanging toys"],
  ["Bath tub", "Newborn sling insert"],
  ["Hooded towels (2)", "Soft terry"],
  ["Board books (set of 5)", "First words and animals"],
  ["Onesies (5-pack)", "0–3 months"],
  ["Pacifiers (4-pack)", "0–6 months"],
  ["White noise machine", "Portable, with night light"],
] as const;

const config = loadConfig();
await connectDatabase(config.MONGODB_URI);

for (const [title, description] of CATALOG) {
  await CatalogGift.updateOne({ title }, { $setOnInsert: { title, description } }, { upsert: true });
}
console.log(`Catalog: ${CATALOG.length} gifts`);

if (process.argv.includes("--demo")) {
  if (config.NODE_ENV === "production" && !process.argv.includes("--yes")) {
    throw new Error("Refusing to add demo accounts in production without --yes");
  }
  const password = process.env.SEED_PASSWORD ?? "password123";
  const passwordHash = await hashPassword(password);
  const demo = [
    { username: "maria", email: "maria@example.com", role: "mother" },
    { username: "jen", email: "jen@example.com", role: "mother" },
    { username: "tom", email: "tom@example.com", role: "gifter" },
    { username: "ana", email: "ana@example.com", role: "gifter" },
  ] as const;

  const catalog = await CatalogGift.find().limit(8);
  for (const person of demo) {
    const existing = await User.findOne({ email: person.email });
    if (existing) continue;
    const user = await User.create({ ...person, passwordHash });
    if (user.role === "mother") {
      await Wishlist.create({
        owner: user._id,
        title: `Baby ${user.username[0]!.toUpperCase()}${user.username.slice(1)}`,
        description: "Thank you for celebrating with us!",
        gender: user.username === "maria" ? "girl" : "surprise",
        gifts: catalog.map((item) => ({ title: item.title, description: item.description, catalogGift: item._id })),
      });
    }
  }
  console.log(`Demo accounts: ${demo.map((d) => `${d.email} (${d.role})`).join(", ")}`);
  console.log(`Demo password: ${password}`);
}

await disconnectDatabase();
