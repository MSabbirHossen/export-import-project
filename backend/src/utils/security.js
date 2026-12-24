import rateLimit from "express-rate-limit";
import { sendError } from "./response.js";

const isProduction = () => process.env.NODE_ENV === "production";
const positiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return parsed > 0 ? parsed : fallback;
};

const limiter = (options) =>
  rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) =>
      sendError(res, "Too many requests. Wait a moment and try again.", 429),
    ...options,
  });

// How many proxies sit in front of the app. Without this every visitor behind
// the platform's proxy shares one IP address, and so one rate limit.
export const getTrustProxy = () => {
  if (process.env.TRUST_PROXY !== undefined) {
    return positiveInt(process.env.TRUST_PROXY, false);
  }
  return isProduction() ? 1 : false;
};

export const createGlobalLimiter = () =>
  limiter({
    windowMs: positiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
    limit: positiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 1000),
  });

// Must run after verifyAuth: it counts per signed-in user.
export const createWriteLimiter = () =>
  limiter({
    windowMs: 60 * 60 * 1000,
    limit: positiveInt(process.env.RATE_LIMIT_MAX_WRITES, 100),
    keyGenerator: (req) => req.user.uid,
  });

// For endpoints that scan or export a lot of data.
export const createHeavyLimiter = () =>
  limiter({ windowMs: 15 * 60 * 1000, limit: 30 });

const PRODUCTION_ORIGINS = [
  "https://import-export-hub-client.vercel.app",
  "https://import-export-hub-bf41a.web.app",
  "https://import-export-hub-bf41a.firebaseapp.com",
];

const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const PREVIEW_ORIGIN =
  /^https:\/\/import-export-hub-client-[a-z0-9-]+\.vercel\.app$/;

export const isAllowedOrigin = (origin) => {
  const configured = [
    process.env.FRONTEND_URL,
    process.env.FRONTEND_URLS,
    process.env.ALLOWED_ORIGINS,
  ]
    .filter(Boolean)
    .flatMap((value) => value.split(","))
    .map((value) => value.trim().replace(/\/$/, ""))
    .filter((value) => !(isProduction() && LOCAL_ORIGIN.test(value)));

  return (
    PRODUCTION_ORIGINS.includes(origin) ||
    configured.includes(origin) ||
    (!isProduction() && LOCAL_ORIGIN.test(origin)) ||
    (process.env.ALLOW_VERCEL_PREVIEWS === "true" &&
      PREVIEW_ORIGIN.test(origin))
  );
};

// Unknown origins get no CORS headers, so browsers block the response.
export const corsSecurityConfig = {
  origin: (origin, callback) =>
    callback(null, !origin || isAllowedOrigin(origin)),
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["Content-Disposition", "X-Request-Id"],
  maxAge: 86400,
};

export const helmetConfig = {
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginResourcePolicy: { policy: "cross-origin" },
  frameguard: { action: "deny" },
};
