import Fastify from "fastify";
import { MongoClient } from "mongodb";

const client = await MongoClient.connect(process.env.MONGO_URL ?? "mongodb://localhost/shop");
const db = client.db();
const products = db.collection("products");

const seed = [
  ["p1", "Mechanical keyboard", "computer typing", 3499],
  ["p2", "Wireless mouse", "computer", 899],
  ["p3", "USB-C hub", "computer adapter", 1599],
  ["p4", "Noise cancelling headphones", "audio music", 5999],
  ["p5", "Bluetooth speaker", "audio music", 2199],
  ["p6", "Laptop stand", "computer desk", 1299],
];
for (const [_id, name, tags, price] of seed)
  await products.updateOne({ _id }, { $setOnInsert: { name, tags: tags.split(" "), price, stock: 25 } }, { upsert: true });

const app = Fastify({ logger: true });

app.get("/search", async (req) => {
  const q = String(req.query.q ?? "").slice(0, 50).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = new RegExp(q, "i");
  return products.find({ $or: [{ name: rx }, { tags: rx }] }).limit(24).toArray();
});

// bought together first, then products sharing a tag
app.get("/recommendations/:id", async (req, reply) => {
  const id = req.params.id;
  const product = await products.findOne({ _id: id });
  if (!product) return reply.code(404).send({ error: "No such product" });
  const together = await db.collection("orders").aggregate([
    { $match: { status: "PAID", "items.productId": id } },
    { $unwind: "$items" },
    { $match: { "items.productId": { $ne: id } } },
    { $group: { _id: "$items.productId", n: { $sum: 1 } } },
    { $sort: { n: -1 } }, { $limit: 3 },
  ]).toArray();
  const ids = together.map((t) => t._id);
  const bought = await products.find({ _id: { $in: ids } }).toArray();
  const similar = await products.find({ _id: { $nin: [id, ...ids] }, tags: { $in: product.tags } })
    .limit(3 - bought.length || 1).toArray();
  return [...bought, ...similar].slice(0, 3);
});

await app.listen({ port: 4000, host: "0.0.0.0" });
