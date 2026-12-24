import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, jest } from "@jest/globals";
import mongoose from "mongoose";
import request from "supertest";

// Only Firebase is replaced. A token is "uid" or "uid:claim" in tests; the
// routes, validation, limits and database underneath are the real ones.
jest.unstable_mockModule("../../src/config/firebase.js", () => ({
  initializeFirebase: () => {},
  verifyToken: async (token) => {
    if (token === "bad") throw new Error("internal detail about the token");
    const [uid, claim] = token.split(":");
    return {
      uid,
      email: `${uid}@example.com`,
      name: uid,
      email_verified: claim !== "unverified",
      admin: claim === "admin",
    };
  },
}));

export const { createApp } = await import("../../src/app.js");
export const { default: Product } = await import("../../src/models/Product.js");
export const { default: Import } = await import("../../src/models/Import.js");
export const { default: User } = await import("../../src/models/User.js");
export const { default: Notification } = await import(
  "../../src/models/Notification.js"
);

export const client = (app = createApp()) => {
  const send = (method) => (path, { as, body, headers = {} } = {}) => {
    const req = request(app)[method](`/api${path}`).set(headers);
    if (as) req.set("Authorization", `Bearer ${as}`);
    return body === undefined ? req : req.send(body);
  };
  return Object.fromEntries(
    ["get", "post", "put", "patch", "delete"].map((m) => [m, send(m)]),
  );
};

export const makeProduct = (overrides = {}) =>
  Product.create({
    name: "Black tea",
    image: "https://example.com/tea.jpg",
    price: 4.5,
    originCountry: "Bangladesh",
    availableQuantity: 100,
    exporterId: "exporter",
    ...overrides,
  });

export const stockOf = async (product) =>
  (await Product.findById(product._id).lean()).availableQuantity;

export const useDatabase = () => {
  beforeAll(async () => {
    await mongoose.connect(process.env.TEST_MONGO_URI, { dbName: randomUUID() });
    await Promise.all([Product.init(), Import.init(), User.init()]);
  });
  beforeEach(async () => {
    await Promise.all(
      [Product, Import, User, Notification].map((model) => model.deleteMany({})),
    );
    const person = (uid, role) => ({
      uid,
      role,
      email: `${uid}@example.com`,
      displayName: uid,
    });
    await User.create([
      person("exporter", "exporter"),
      person("rival", "exporter"),
      person("importer", "importer"),
      person("other", "importer"),
      person("trader", "both"),
    ]);
  });
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
};
