const express = require("express");
const cors = require("cors");
const { MongoClient, ObjectId } = require("mongodb");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/todos";
const DB_NAME = process.env.DB_NAME || "todosdb";

let db, todos;

async function connectMongo() {
  const client = new MongoClient(MONGO_URI);
  await client.connect();
  db = client.db(DB_NAME);
  todos = db.collection("todos");
  await todos.createIndex({ createdAt: 1 });
  console.log("Connected to MongoDB:", MONGO_URI);
}

app.get("/health", (req, res) => res.json({ ok: true }));

// GET /todos
app.get("/todos", async (req, res) => {
  const items = await todos.find({}).sort({ createdAt: -1 }).toArray();
  res.json(items);
});

// POST /todos  body: { "text": "..." }
app.post("/todos", async (req, res) => {
  const text = (req.body?.text || "").trim();
  if (!text) return res.status(400).json({ error: "text is required" });

  const doc = { text, done: false, createdAt: new Date(), updatedAt: new Date() };
  const r = await todos.insertOne(doc);
  res.status(201).json({ ...doc, _id: r.insertedId });
});

// GET /todos/:id
app.get("/todos/:id", async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: "bad id" });

  const item = await todos.findOne({ _id: new ObjectId(id) });
  if (!item) return res.status(404).json({ error: "not found" });
  res.json(item);
});

// PUT /todos/:id  body: { "text": "...", "done": true/false }
app.put("/todos/:id", async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: "bad id" });

  const update = {};
  if (typeof req.body.text === "string") update.text = req.body.text.trim();
  if (typeof req.body.done === "boolean") update.done = req.body.done;
  update.updatedAt = new Date();

  const r = await todos.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: update },
    { returnDocument: "after" }
  );

  if (!r.value) return res.status(404).json({ error: "not found" });
  res.json(r.value);
});

// DELETE /todos/:id
app.delete("/todos/:id", async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: "bad id" });

  const r = await todos.deleteOne({ _id: new ObjectId(id) });
  if (!r.deletedCount) return res.status(404).json({ error: "not found" });
  res.json({ deleted: true });
});

connectMongo()
  .then(() => app.listen(PORT, () => console.log(`API on :${PORT}`)))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

