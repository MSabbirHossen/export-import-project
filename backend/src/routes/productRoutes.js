import express from "express";
import verifyAuth from "../middlewares/auth.js";
import { requireRole, requireVerifiedEmail } from "../middlewares/authorize.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import { validateIdParam } from "../middlewares/validateImport.js";
import {
  validateAddProduct,
  validateUpdateProduct,
} from "../middlewares/validateProduct.js";
import {
  addProduct,
  deleteProduct,
  exportExporterProductsToCSV,
  getAllProducts,
  getExporterProducts,
  getLatestProducts,
  getProductById,
  getProductFilters,
  searchProducts,
  updateProduct,
} from "../controllers/productController.js";

const createProductRoutes = (writeLimiter) => {
  const router = express.Router();
  const exporter = [verifyAuth, requireRole(["exporter"])];
  const exporterWrite = [...exporter, requireVerifiedEmail, writeLimiter];
  const validId = validateIdParam("productId");

  router.get("/latest", asyncHandler(getLatestProducts));
  router.get("/all", asyncHandler(getAllProducts));
  router.get("/search", asyncHandler(searchProducts));
  router.get("/filters", asyncHandler(getProductFilters));

  router.get("/exports/my-exports", exporter, asyncHandler(getExporterProducts));
  router.get(
    "/exports/my-exports/csv",
    exporter,
    asyncHandler(exportExporterProductsToCSV),
  );
  router.post("/add", exporterWrite, validateAddProduct, asyncHandler(addProduct));
  router.put(
    "/:productId",
    validId,
    exporterWrite,
    validateUpdateProduct,
    asyncHandler(updateProduct),
  );
  router.delete("/:productId", validId, exporterWrite, asyncHandler(deleteProduct));

  router.get("/:productId", validId, asyncHandler(getProductById));
  return router;
};

export default createProductRoutes;
