import { afterEach, describe, expect, test } from "@jest/globals";
import {
  Import,
  Product,
  User,
  client,
  createApp,
  makeProduct,
  useDatabase,
} from "../helpers/setup.js";

useDatabase();
const api = client();
const savedEnv = { ...process.env };
afterEach(() => {
  process.env = { ...savedEnv };
});

const seedImport = (product) =>
  Import.create({
    productId: product._id,
    exporterId: product.exporterId,
    importerId: "importer",
    importerEmail: "private@example.com",
    quantity: 1,
    productName: product.name,
    productPrice: 1,
  });

describe("personal data", () => {
  test("importer details are only shown to that product's exporter", async () => {
    const product = await makeProduct();
    await seedImport(product);
    const path = `/imports/product/${product.id}`;

    expect((await api.get(path)).status).toBe(401);
    for (const as of ["rival", "other"]) {
      const res = await api.get(path, { as });
      expect(res.status).toBe(403);
      expect(res.text).not.toContain("private@example.com");
    }
    expect((await api.get(path, { as: "exporter" })).body.data).toHaveLength(1);
  });

  test("one importer cannot read or change another's import", async () => {
    const record = await seedImport(await makeProduct());
    const path = `/imports/${record.id}`;
    expect((await api.get(path, { as: "other" })).status).toBe(404);
    expect(
      (await api.put(path, { as: "other", body: { quantity: 2 } })).status,
    ).toBe(404);
    expect((await api.delete(path, { as: "other" })).status).toBe(404);
  });

  test.each([
    "import-stats",
    "top-products",
    "top-exporters",
    "sales-by-category",
    "monthly-revenue",
    "status-distribution",
    "dashboard",
    "comprehensive-report",
  ])("analytics/%s is for admins", async (name) => {
    const fresh = client();
    await seedImport(await makeProduct());
    expect((await fresh.get(`/analytics/${name}`)).status).toBe(401);
    expect((await fresh.get(`/analytics/${name}`, { as: "exporter" })).status).toBe(403);
    const res = await fresh.get(`/analytics/${name}`, { as: "boss:admin" });
    expect(res.status).toBe(200);
    expect(res.text).not.toContain("@example.com");
  });

  test("/imports/all is for admins", async () => {
    expect((await api.get("/imports/all", { as: "importer" })).status).toBe(403);
    expect((await api.get("/imports/all", { as: "boss:admin" })).status).toBe(200);
  });
});

describe("accounts", () => {
  test("a bad token gets a 401 without internal details", async () => {
    const res = await api.get("/users/profile", { as: "bad" });
    expect(res.status).toBe(401);
    expect(res.text).not.toContain("internal detail");
  });

  test("roles are enforced", async () => {
    const res = await api.post("/products/add", { as: "importer", body: {} });
    expect(res.status).toBe(403);
  });

  test("deactivated accounts are locked out", async () => {
    await User.updateOne({ uid: "importer" }, { isActive: false });
    expect((await api.get("/users/profile", { as: "importer" })).status).toBe(403);
  });

  test("a new profile is created once and keeps fields it was not sent", async () => {
    const save = (body) => api.post("/users/save-profile", { as: "fresh", body });
    const results = await Promise.all([
      save({ role: "exporter" }),
      save({ role: "exporter" }),
    ]);
    expect(results.some((r) => r.status === 200)).toBe(true);
    const res = await save({ displayName: "Fresh Farm" });
    expect(res.body.data).toMatchObject({ role: "exporter", displayName: "Fresh Farm" });
    expect(await User.countDocuments({ uid: "fresh" })).toBe(1);
  });

  test("nobody can make themselves admin or reactivate through the profile", async () => {
    await api.post("/users/save-profile", {
      as: "importer",
      body: { isAdmin: true, uid: "exporter", role: "admin" },
    });
    expect((await api.get("/imports/all", { as: "importer" })).status).toBe(403);
  });

  test("REQUIRE_VERIFIED_EMAIL blocks unverified accounts from trading", async () => {
    const product = await makeProduct();
    const body = { productId: product.id, quantity: 1 };
    process.env.REQUIRE_VERIFIED_EMAIL = "true";
    const blocked = await api.post("/imports/add", { as: "importer:unverified", body });
    expect(blocked.status).toBe(403);
    expect((await api.post("/imports/add", { as: "importer", body })).status).toBe(201);
  });
});

describe("rate limits", () => {
  test("visitors behind a proxy are counted separately", async () => {
    Object.assign(process.env, { RATE_LIMIT_MAX_REQUESTS: "3", TRUST_PROXY: "1" });
    const limited = client(createApp());
    const from = (ip) =>
      limited.get("/products/latest", { headers: { "X-Forwarded-For": ip } });

    for (let i = 0; i < 3; i += 1) expect((await from("203.0.113.1")).status).toBe(200);
    expect((await from("203.0.113.1")).status).toBe(429);
    expect((await from("203.0.113.2")).status).toBe(200);
    // A made-up first hop must not win a fresh allowance.
    expect((await from("9.9.9.9, 203.0.113.1")).status).toBe(429);
  });

  test("writes are limited per signed-in user", async () => {
    process.env.RATE_LIMIT_MAX_WRITES = "2";
    const limited = client(createApp());
    const write = (as) =>
      limited.post("/users/save-profile", { as, body: { phone: "" } });
    await write("importer");
    await write("importer");
    expect((await write("importer")).status).toBe(429);
    expect((await write("other")).status).toBe(200);
  });
});

describe("input handling", () => {
  test.each([
    "/products/all?category=(",
    "/products/all?search=(((",
    "/products/search?query=a&query=b",
    "/products/all?page=abc&limit=-4",
    "/products/all?minPrice[$gt]=0",
    "/products/all?fromDate=nonsense",
  ])("%s does not crash", async (path) => {
    expect((await api.get(path)).status).toBe(200);
  });

  test("search text is matched literally", async () => {
    await makeProduct({ name: "Tea (loose)" });
    await makeProduct({ name: "Coffee" });
    const count = async (q) =>
      (await api.get(`/products/all?search=${encodeURIComponent(q)}`)).body.data.length;
    expect(await count("(loose)")).toBe(1);
    expect(await count(".*")).toBe(0);
  });

  test("invalid JSON is a 400 and oversized bodies a 413", async () => {
    const post = (body) =>
      api.post("/users/save-profile", {
        as: "importer",
        body,
        headers: { "Content-Type": "application/json" },
      });
    expect((await post("{oops")).status).toBe(400);
    expect((await post(JSON.stringify({ a: "x".repeat(200000) }))).status).toBe(413);
  });

  test("server faults hide their cause", async () => {
    const original = Product.find;
    const log = console.error;
    console.error = () => {};
    Product.find = () => {
      throw new Error("secret connection string");
    };
    const res = await api.get("/products/latest");
    Product.find = original;
    console.error = log;
    expect(res.status).toBe(500);
    expect(res.text).not.toContain("secret");
  });

  test("spreadsheet formulas are neutralised in CSV", async () => {
    await makeProduct({ name: '=HYPERLINK("http://evil")' });
    const res = await api.get("/products/exports/my-exports/csv", { as: "exporter" });
    expect(res.text).toContain(`"'=HYPERLINK(""http://evil"")"`);
  });
});

describe("browser access", () => {
  const origin = (value, app) =>
    client(app).get("/health", { headers: { Origin: value } });

  test("only known origins get CORS headers", async () => {
    const allowed = "https://import-export-hub-client.vercel.app";
    expect((await origin(allowed)).headers["access-control-allow-origin"]).toBe(allowed);
    const denied = await origin("https://evil.example");
    expect(denied.status).toBe(200);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });

  test("localhost is refused in production, even if configured", async () => {
    process.env.FRONTEND_URL = "http://localhost:5173";
    const local = "http://localhost:5173";
    expect((await origin(local)).headers["access-control-allow-origin"]).toBe(local);
    process.env.NODE_ENV = "production";
    expect(
      (await origin(local)).headers["access-control-allow-origin"],
    ).toBeUndefined();
  });

  test("health and docs respond", async () => {
    expect((await api.get("/health/ready")).status).toBe(200);
    const docs = await api.get("/docs/json");
    expect(docs.body.paths["/imports/{importId}/status"].patch).toBeDefined();
    expect((await api.get("/docs/")).text).toContain("swagger-ui");
  });
});
