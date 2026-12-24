import express from "express";
import verifyAuth from "../middlewares/auth.js";
import { requireAdmin, requireRole } from "../middlewares/authorize.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import {
  getPlatformStatistics,
  getProductStatistics,
  getImportStatistics,
  getTopProducts,
  getTopExportersAnalytics,
  getImportTrendsAnalytics,
  getSalesByCategoryAnalytics,
  getUserStatisticsAnalytics,
  getMonthlyRevenueAnalytics,
  getImportStatusDistributionAnalytics,
  getDashboardAnalytics,
  exportProductsToCSV,
  exportImportsToCSV,
  generateComprehensiveReport,
} from "../controllers/analyticsController.js";

// Public: counts only. Signed-in: your own numbers. Everything about revenue,
// orders or individual exporters is for admins.
const createAnalyticsRoutes = (heavyLimiter) => {
  const router = express.Router();
  const admin = [verifyAuth, requireAdmin];

  router.use(heavyLimiter);

  router.get("/platform-stats", asyncHandler(getPlatformStatistics));
  router.get("/product-stats", asyncHandler(getProductStatistics));
  router.get("/export/products", asyncHandler(exportProductsToCSV));

  router.get("/user-stats", verifyAuth, asyncHandler(getUserStatisticsAnalytics));
  router.get(
    "/export/imports",
    verifyAuth,
    requireRole(["importer"]),
    asyncHandler(exportImportsToCSV),
  );

  router.get("/import-stats", admin, asyncHandler(getImportStatistics));
  router.get("/top-products", admin, asyncHandler(getTopProducts));
  router.get("/top-exporters", admin, asyncHandler(getTopExportersAnalytics));
  router.get("/sales-by-category", admin, asyncHandler(getSalesByCategoryAnalytics));
  router.get("/import-trends", admin, asyncHandler(getImportTrendsAnalytics));
  router.get("/monthly-revenue", admin, asyncHandler(getMonthlyRevenueAnalytics));
  router.get(
    "/status-distribution",
    admin,
    asyncHandler(getImportStatusDistributionAnalytics),
  );
  router.get("/dashboard", admin, asyncHandler(getDashboardAnalytics));
  router.get(
    "/comprehensive-report",
    admin,
    asyncHandler(generateComprehensiveReport),
  );
  return router;
};

export default createAnalyticsRoutes;
