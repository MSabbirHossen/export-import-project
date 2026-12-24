import express from "express";
import verifyAuth from "../middlewares/auth.js";
import {
  requireAdmin,
  requireRole,
  requireVerifiedEmail,
} from "../middlewares/authorize.js";
import { asyncHandler } from "../middlewares/errorHandler.js";
import {
  validateIdParam,
  validateImportProduct,
  validateUpdateImportQuantity,
} from "../middlewares/validateImport.js";
import {
  getAllImports,
  getImportById,
  getProductImports,
  getReceivedImports,
  getUserImports,
  importProduct,
  removeImport,
  updateImportQuantity,
  updateImportStatus,
} from "../controllers/importController.js";

const createImportRoutes = (writeLimiter) => {
  const router = express.Router();
  const importer = requireRole(["importer"]);
  const exporter = requireRole(["exporter"]);
  const validId = validateIdParam("importId");

  router.use(verifyAuth);

  router.get("/all", requireAdmin, asyncHandler(getAllImports));
  router.get("/my-imports", importer, asyncHandler(getUserImports));
  router.get("/received", exporter, asyncHandler(getReceivedImports));
  router.get(
    "/product/:productId",
    validateIdParam("productId"),
    asyncHandler(getProductImports),
  );

  router.post(
    "/add",
    importer,
    requireVerifiedEmail,
    writeLimiter,
    validateImportProduct,
    asyncHandler(importProduct),
  );
  router.patch(
    "/:importId/status",
    validId,
    writeLimiter,
    asyncHandler(updateImportStatus),
  );

  router.get("/:importId", validId, asyncHandler(getImportById));
  router.put(
    "/:importId",
    validId,
    importer,
    writeLimiter,
    validateUpdateImportQuantity,
    asyncHandler(updateImportQuantity),
  );
  router.delete("/:importId", validId, writeLimiter, asyncHandler(removeImport));
  return router;
};

export default createImportRoutes;
