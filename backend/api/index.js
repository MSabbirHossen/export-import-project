import "dotenv/config";
import { createApp } from "../src/app.js";
import connectDB from "../src/config/database.js";

let app;

export default async function handler(req, res) {
  try {
    app ??= createApp();
    await connectDB();
  } catch (error) {
    console.error(
      JSON.stringify({ level: "error", message: `Startup failed: ${error.message}` }),
    );
    // Without this the browser reports a CORS error and hides the real problem.
    res.setHeader("Access-Control-Allow-Origin", "*");
    return res.status(503).json({
      success: false,
      message: "The service is temporarily unavailable. Try again shortly.",
      data: null,
      timestamp: new Date().toISOString(),
    });
  }
  return app(req, res);
}
