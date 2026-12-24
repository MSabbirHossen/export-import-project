import cors from "cors";
import express from "express";
import helmet from "helmet";
import { isDatabaseReady } from "./config/database.js";
import { initializeFirebase } from "./config/firebase.js";
import {
  asyncHandler,
  errorHandler,
  notFoundHandler,
} from "./middlewares/errorHandler.js";
import requestLogger from "./middlewares/requestLogger.js";
import createAnalyticsRoutes from "./routes/analyticsRoutes.js";
import createImportRoutes from "./routes/importRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import createProductRoutes from "./routes/productRoutes.js";
import swaggerRoutes from "./routes/swaggerRoutes.js";
import createUserRoutes from "./routes/userRoutes.js";
import { sendError, sendSuccess } from "./utils/response.js";
import {
  corsSecurityConfig,
  createGlobalLimiter,
  createHeavyLimiter,
  createWriteLimiter,
  getTrustProxy,
  helmetConfig,
} from "./utils/security.js";

export const createApp = () => {
  initializeFirebase();

  const app = express();
  const writeLimiter = createWriteLimiter();

  app.set("trust proxy", getTrustProxy());
  // Plain key=value only: ?price[$gt]=0 stays text and never becomes an operator.
  app.set("query parser", "simple");

  app.use(requestLogger);
  app.use(helmet(helmetConfig));
  app.use(cors(corsSecurityConfig));

  // Health checks sit above the limiter so monitoring is never throttled.
  app.get("/api/health", (req, res) => sendSuccess(res, "Server is running"));
  app.get(
    "/api/health/ready",
    asyncHandler(async (req, res) =>
      (await isDatabaseReady())
        ? sendSuccess(res, "Ready")
        : sendError(res, "Database is not reachable", 503),
    ),
  );

  app.use(createGlobalLimiter());
  app.use(express.json({ limit: "100kb" }));

  app.get(["/", "/api"], (req, res) =>
    sendSuccess(res, "Import Export Hub API", {
      docs: "/api/docs",
      health: "/api/health",
    }),
  );
  app.use("/api/docs", swaggerRoutes);
  app.use("/api/users", createUserRoutes(writeLimiter));
  app.use("/api/products", createProductRoutes(writeLimiter));
  app.use("/api/imports", createImportRoutes(writeLimiter));
  app.use("/api/analytics", createAnalyticsRoutes(createHeavyLimiter()));
  app.use("/api/notifications", notificationRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
};

export default createApp;
