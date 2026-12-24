import { describe, expect, test } from "@jest/globals";
import {
  Import,
  Notification,
  client,
  makeProduct,
  stockOf,
  useDatabase,
} from "../helpers/setup.js";

useDatabase();
const api = client();

const order = async (product, quantity, as = "importer") =>
  api.post("/imports/add", { as, body: { productId: product.id, quantity } });

const setStatus = (id, status, as = "exporter") =>
  api.patch(`/imports/${id}/status`, { as, body: { status } });

describe("requesting an import", () => {
  test("takes stock and records the agreed price", async () => {
    const product = await makeProduct({ currency: "BDT", unit: "kg" });
    const res = await order(product, 40);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      quantity: 40,
      totalPrice: 180,
      currency: "BDT",
      unit: "kg",
      exporterId: "exporter",
      status: "pending",
    });
    expect(await stockOf(product)).toBe(60);
    expect(await Notification.countDocuments({ recipientId: "exporter" })).toBe(1);
  });

  test("never oversells when many orders arrive together", async () => {
    const product = await makeProduct({ availableQuantity: 10 });
    const results = await Promise.all(
      Array.from({ length: 15 }, () => order(product, 1)),
    );

    expect(results.filter((r) => r.status === 201)).toHaveLength(10);
    expect(results.filter((r) => r.status === 409)).toHaveLength(5);
    expect(await stockOf(product)).toBe(0);
  });

  test.each([0, -5, 1.5, "abc", null, { $gt: 0 }, true])(
    "rejects quantity %p and leaves stock alone",
    async (quantity) => {
      const product = await makeProduct();
      expect((await order(product, quantity)).status).toBe(400);
      expect(await stockOf(product)).toBe(100);
    },
  );

  test("refuses your own product", async () => {
    const product = await makeProduct({ exporterId: "trader" });
    expect((await order(product, 1, "trader")).status).toBe(400);
    expect(await stockOf(product)).toBe(100);
  });
});

describe("changing the quantity", () => {
  test("setting it to 0 is refused and adds no stock", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 5);
    for (let i = 0; i < 3; i += 1) {
      const res = await api.put(`/imports/${body.data._id}`, {
        as: "importer",
        body: { quantity: 0 },
      });
      expect(res.status).toBe(400);
    }
    expect(await stockOf(product)).toBe(95);
  });

  test("moves exactly the difference, both ways", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 5);
    const put = (quantity) =>
      api.put(`/imports/${body.data._id}`, { as: "importer", body: { quantity } });

    const up = await put(30);
    expect(up.body.data.totalPrice).toBe(135);
    expect(await stockOf(product)).toBe(70);
    await put(2);
    expect(await stockOf(product)).toBe(98);
    expect((await put(1000)).status).toBe(409);
    expect(await stockOf(product)).toBe(98);
  });

  test("simultaneous changes keep stock and imports in balance", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 5);
    await Promise.all(
      [10, 1, 20, 3, 8].map((quantity) =>
        api.put(`/imports/${body.data._id}`, { as: "importer", body: { quantity } }),
      ),
    );
    const record = await Import.findById(body.data._id).lean();
    expect((await stockOf(product)) + record.quantity).toBe(100);
  });
});

describe("cancelling", () => {
  test("simultaneous cancels return stock once", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 25);
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        api.delete(`/imports/${body.data._id}`, { as: "importer" }),
      ),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await stockOf(product)).toBe(100);
  });

  test("exporter cancel returns stock once, and clearing it adds none", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 25);
    expect((await setStatus(body.data._id, "cancelled")).status).toBe(200);
    expect((await setStatus(body.data._id, "cancelled")).status).toBe(409);
    expect(await stockOf(product)).toBe(100);

    await api.delete(`/imports/${body.data._id}`, { as: "importer" });
    expect(await stockOf(product)).toBe(100);
  });

  test("is refused once the exporter has confirmed", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 25);
    await setStatus(body.data._id, "confirmed");
    const res = await api.delete(`/imports/${body.data._id}`, { as: "importer" });
    expect(res.status).toBe(409);
    expect(await stockOf(product)).toBe(75);
  });
});

describe("order status", () => {
  test("runs pending, confirmed, shipped, delivered and tells the importer", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 1);
    const id = body.data._id;

    expect((await setStatus(id, "shipped")).status).toBe(409);
    expect((await setStatus(id, "confirmed")).status).toBe(200);
    expect((await setStatus(id, "shipped")).status).toBe(200);
    expect((await setStatus(id, "delivered", "importer")).status).toBe(200);
    expect((await setStatus(id, "cancelled")).status).toBe(409);
    expect(await Notification.countDocuments({ recipientId: "importer" })).toBe(2);
  });

  test("only the listing's exporter can move it on", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 1);
    for (const who of ["rival", "importer", "other"]) {
      expect((await setStatus(body.data._id, "confirmed", who)).status).toBe(404);
    }
    expect((await setStatus(body.data._id, "constructor")).status).toBe(400);
  });

  test("works for imports saved before exporterId existed", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 1);
    await Import.updateOne({ _id: body.data._id }, { $unset: { exporterId: "" } });
    const list = await api.get("/imports/received", { as: "exporter" });
    expect(list.body.data).toHaveLength(1);
    expect((await setStatus(body.data._id, "confirmed")).status).toBe(200);
  });
});

describe("editing a product", () => {
  test("changing the description does not bring back sold stock", async () => {
    const product = await makeProduct();
    await order(product, 40);
    const res = await api.put(`/products/${product.id}`, {
      as: "exporter",
      body: { description: "Second flush" },
    });
    expect(res.body.data).toMatchObject({
      description: "Second flush",
      availableQuantity: 60,
    });
    expect(await stockOf(product)).toBe(60);
  });

  test("a product with open orders cannot be deleted", async () => {
    const product = await makeProduct();
    const { body } = await order(product, 1);
    const remove = () => api.delete(`/products/${product.id}`, { as: "exporter" });
    expect((await remove()).status).toBe(409);
    await setStatus(body.data._id, "cancelled");
    expect((await remove()).status).toBe(200);
  });
});
