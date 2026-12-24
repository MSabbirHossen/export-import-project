import { MongoMemoryServer } from "mongodb-memory-server";

export default async () => {
  const server = await MongoMemoryServer.create();
  globalThis.__MONGO__ = server;
  process.env.TEST_MONGO_URI = server.getUri();
  process.env.NODE_ENV = "test";
};
