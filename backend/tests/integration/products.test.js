import { describe, expect, test } from "@jest/globals";
import { migrate } from "../../scripts/migrate.js";
import { Import, Product, client, makeProduct, useDatabase } from "../helpers/setup.js";

useDatabase();
const api = client();

const valid = {
  name: "Jute bags",
  image: "https://example.com/jute.jpg",
  price: 3.25,
  originCountry: "Bangladesh",
  availableQuantity: 500,
  currency: "bdt",
  unit: "box",
  category: "Textiles",
};
const add = (body) => api.post("/products/add", { as: "exporter", body });

describe("adding", () => {
  test("stores every field the form sends", async () => {
    const res = await add(valid);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      ...valid,
      currency: "BDT",
      exporterId: "exporter",
      exporterName: "exporter",
    });
  });

  test("ignores a rating or owner sent by the exporter", async () => {
    const res = await add({ ...valid, rating: 5, exporterId: "rival" });
    expect(res.body.data.rating).toBeUndefined();
    expect(res.body.data.exporterId).toBe("exporter");
  });

  test.each([
    ["name", "<b>x</b>"],
    ["image", "javascript:alert(1)"],
    ["price", -1],
    ["availableQuantity", 1.5],
    ["currency", "DOLLARS"],
    ["specifications", { "$where": "1" }],
  ])("rejects a bad %s", async (field, value) => {
    const res = await add({ ...valid, [field]: value });
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveLength(1);
  });

  test("another exporter cannot edit or delete it", async () => {
    const product = await makeProduct();
    const path = `/products/${product.id}`;
    expect((await api.put(path, { as: "rival", body: { price: 1 } })).status).toBe(403);
    expect((await api.delete(path, { as: "rival" })).status).toBe(403);
  });
});

describe("browsing", () => {
  test("filters, sorts and pages without repeats", async () => {
    const at = new Date();
    await Product.insertMany(
      Array.from({ length: 25 }, (_, i) => ({
        ...valid,
        name: `Item ${i}`,
        price: i % 3,
        category: i % 2 ? "Food" : "FOOD",
        availableQuantity: i === 0 ? 0 : 5,
        exporterId: "exporter",
        createdAt: at,
      })),
    );
    const ids = new Set();
    for (const page of [1, 2, 3]) {
      const res = await api.get(
        `/products/all?category=food&sortBy=price:asc&limit=10&page=${page}`,
      );
      res.body.data.forEach((p) => ids.add(p._id));
      expect(res.body.pagination.totalPages).toBe(3);
    }
    expect(ids.size).toBe(25);
    const stocked = await api.get("/products/all?availability=inStock");
    expect(stocked.body.pagination.totalCount).toBe(24);
    const { body } = await api.get("/products/filters");
    expect(body.data.categories).toEqual([
      { value: expect.stringMatching(/food/i), count: 25 },
    ]);
  });

  test("the indexes the queries rely on exist", async () => {
    const has = async (model, key) =>
      (await model.collection.indexes()).some(
        (index) => JSON.stringify(index.key) === JSON.stringify(key),
      );
    expect(await has(Product, { exporterId: 1, createdAt: -1 })).toBe(true);
    expect(await has(Import, { importerId: 1, createdAt: -1 })).toBe(true);
  });
});

describe("data from older versions", () => {
  test("is readable, and the migration tidies it", async () => {
    const { insertedIds } = await Product.collection.insertMany([
      { productName: "Old", images: ["https://e.com/a.jpg"], unitPrice: 9, country: "India", quantity: 7, exporterId: "exporter", createdAt: new Date() },
      { name: "Drifted", image: "https://e.com/b.jpg", price: 2, originCountry: "China", availableQuantity: 168, quantity: 185, exporterId: "exporter", createdAt: new Date() },
    ]);
    await Import.collection.insertOne({ productId: insertedIds[1], importerId: "importer", quantity: 1 });

    const read = async () =>
      (await api.get("/products/all?sortBy=name:asc")).body.data
        .map((p) => [p.name, p.price, p.originCountry, p.availableQuantity])
        .sort();
    const expected = [["Drifted", 2, "China", 168], ["Old", 9, "India", 7]];
    expect(await read()).toEqual(expected);

    await migrate();
    expect(await Product.countDocuments({ quantity: { $exists: true } })).toBe(2);

    await migrate({ apply: true });
    expect(await read()).toEqual(expected);
    expect(await Product.countDocuments({ quantity: { $exists: true } })).toBe(0);
    expect((await Import.findOne().lean()).exporterId).toBe("exporter");
    expect((await migrate()).every(([, count]) => count === 0)).toBe(true);
  });
});
