import "dotenv/config";
import { createApp } from "./app.js";
import connectDB, { disconnectDB } from "./config/database.js";

const PORT = process.env.PORT || 5000;

try {
  await connectDB();
  const server = createApp().listen(PORT, () =>
    console.log(`API listening on http://localhost:${PORT}/api`),
  );

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    // Do not hang forever on a stuck connection.
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
} catch (error) {
  console.error("Failed to start server:", error.message);
  process.exit(1);
}
