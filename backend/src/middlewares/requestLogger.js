import { randomUUID } from "node:crypto";

// One JSON line per request, with an ID that also appears in error logs.
const requestLogger = (req, res, next) => {
  req.id = randomUUID();
  res.setHeader("X-Request-Id", req.id);

  if (process.env.NODE_ENV === "test") return next();

  const start = process.hrtime.bigint();
  res.on("finish", () => {
    console.log(
      JSON.stringify({
        level: "info",
        requestId: req.id,
        method: req.method,
        path: req.originalUrl.split("?")[0],
        status: res.statusCode,
        ms: Number((process.hrtime.bigint() - start) / 1000000n),
      }),
    );
  });
  next();
};

export default requestLogger;
