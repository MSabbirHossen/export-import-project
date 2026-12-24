import { sendError } from "../utils/response.js";

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.name === "ValidationError" && err.errors) {
    return sendError(
      res,
      "Validation error",
      400,
      Object.values(err.errors).map((e) => e.message),
    );
  }
  if (err.name === "CastError") return sendError(res, "Invalid ID format", 400);
  if (err.code === 11000) return sendError(res, "That record already exists", 409);

  const statusCode = err.statusCode || err.status || 500;

  // Body-parser and similar errors are safe to describe; server faults are not.
  if (statusCode < 500) return sendError(res, err.message, statusCode);

  console.error(
    JSON.stringify({
      level: "error",
      requestId: req.id,
      method: req.method,
      path: req.path,
      message: err.message,
      stack: err.stack,
    }),
  );
  return sendError(res, "Something went wrong on our side. Try again.", 500);
};

export const notFoundHandler = (req, res) =>
  sendError(res, "Route not found", 404);

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
