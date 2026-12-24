import Import, { lineTotal } from "../models/Import.js";
import Product, { serializeProduct } from "../models/Product.js";
import { sendError, sendPage, sendSuccess } from "../utils/response.js";
import {
  buildImportFilter,
  buildSort,
  formatPaginatedResponse,
  getPaginationParams,
  isValidSort,
  sanitizeQueryParams,
} from "../utils/filterAndPaginate.js";
import { notifyExporter, notifyNewImport, notifyStatus } from "../utils/notify.js";

// Stock rule used throughout this file: every step is a single conditional
// update. Stock is taken before an import grows and returned only after the
// import has actually shrunk, so a failed or repeated request can never create
// stock out of nothing.
const takeStock = (productId, amount) =>
  Product.findOneAndUpdate(
    { _id: productId, availableQuantity: { $gte: amount } },
    { $inc: { availableQuantity: -amount } },
    { returnDocument: "after" },
  ).lean();

const returnStock = (productId, amount) =>
  Product.updateOne({ _id: productId }, { $inc: { availableQuantity: amount } });

const sendStockError = async (res, productId) => {
  const product = serializeProduct(await Product.findById(productId).lean());
  if (!product) return sendError(res, "This product is no longer listed", 404);
  return sendError(
    res,
    product.availableQuantity === 0
      ? "This product is out of stock"
      : `Only ${product.availableQuantity} left in stock`,
    409,
  );
};

const listImports = async (req, res, scope) => {
  const params = sanitizeQueryParams(req.query);
  const sortBy = params.sortBy || "createdAt:desc";

  if (!isValidSort(sortBy)) {
    return sendError(res, "Sort must look like createdAt:desc", 400);
  }

  const { page, limit, skip } = getPaginationParams(params.page, params.limit);
  const filter = { $and: [scope, buildImportFilter(params)] };

  const [imports, total] = await Promise.all([
    Import.find(filter)
      .populate("productId")
      .sort(buildSort(sortBy))
      .skip(skip)
      .limit(limit)
      .lean(),
    Import.countDocuments(filter),
  ]);

  const data = imports.map(({ productId, ...record }) => ({
    ...record,
    product: serializeProduct(productId),
  }));
  sendPage(
    res,
    "Imports retrieved",
    formatPaginatedResponse(data, total, page, limit),
  );
};

// Imports made before exporterId was stored are matched through the product.
const receivedScope = async (uid) => ({
  $or: [
    { exporterId: uid },
    {
      exporterId: { $exists: false },
      productId: { $in: await Product.distinct("_id", { exporterId: uid }) },
    },
  ],
});

export const importProduct = async (req, res) => {
  const { productId, quantity } = req.validatedData;

  const listing = await Product.findById(productId, "exporterId").lean();
  if (!listing) return sendError(res, "Product not found", 404);
  if (listing.exporterId === req.user.uid) {
    return sendError(res, "You can't import your own product", 400);
  }

  const taken = await takeStock(productId, quantity);
  if (!taken) return sendStockError(res, productId);
  const product = serializeProduct(taken);

  let record;
  try {
    record = await Import.create({
      productId,
      exporterId: product.exporterId,
      importerId: req.user.uid,
      importerEmail: req.user.email,
      importerName: req.user.profile?.displayName || req.user.displayName,
      quantity,
      productName: product.name,
      productPrice: product.price,
      currency: product.currency,
      unit: product.unit,
    });
  } catch (error) {
    await returnStock(productId, quantity);
    throw error;
  }

  await notifyNewImport(record);
  sendSuccess(res, "Import requested", record, 201);
};

export const getUserImports = (req, res) =>
  listImports(req, res, { importerId: req.user.uid });

export const getReceivedImports = async (req, res) =>
  listImports(req, res, await receivedScope(req.user.uid));

export const getAllImports = (req, res) => listImports(req, res, {});

// Orders for one product, visible only to the exporter who listed it.
export const getProductImports = async (req, res) => {
  const { productId } = req.params;
  const product = await Product.findById(productId, "exporterId").lean();

  if (!product) return sendError(res, "Product not found", 404);
  if (product.exporterId !== req.user.uid && !req.user.isAdmin) {
    return sendError(res, "You can only view orders for your own products", 403);
  }
  return listImports(req, res, { productId: product._id });
};

export const getImportById = async (req, res) => {
  const record = await Import.findById(req.params.importId)
    .populate("productId")
    .lean();

  // Same answer for "missing" and "not yours", so IDs cannot be probed.
  if (!record || record.importerId !== req.user.uid) {
    return sendError(res, "Import not found", 404);
  }
  const { productId, ...rest } = record;
  sendSuccess(res, "Import retrieved", {
    ...rest,
    product: serializeProduct(productId),
  });
};

export const updateImportQuantity = async (req, res) => {
  const { importId } = req.params;
  const { quantity } = req.validatedData;

  const current = await Import.findOne({
    _id: importId,
    importerId: req.user.uid,
  }).lean();

  if (!current) return sendError(res, "Import not found", 404);
  if (current.status !== "pending") {
    return sendError(res, `This import is already ${current.status}`, 409);
  }

  const difference = quantity - current.quantity;
  if (difference === 0) return sendSuccess(res, "No changes made", current);

  if (difference > 0 && !(await takeStock(current.productId, difference))) {
    return sendStockError(res, current.productId);
  }

  // Matches only if nobody changed the import since it was read.
  const updated = await Import.findOneAndUpdate(
    { _id: importId, status: "pending", quantity: current.quantity },
    { $set: { quantity, totalPrice: lineTotal(quantity, current.productPrice) } },
    { returnDocument: "after" },
  ).lean();

  if (!updated) {
    if (difference > 0) await returnStock(current.productId, difference);
    return sendError(res, "This import just changed. Reload and try again.", 409);
  }

  if (difference < 0) await returnStock(current.productId, -difference);
  sendSuccess(res, "Quantity updated", updated);
};

// Importer cancels a pending import, or clears a cancelled one from the list.
export const removeImport = async (req, res) => {
  const removed = await Import.findOneAndDelete({
    _id: req.params.importId,
    importerId: req.user.uid,
    status: { $in: ["pending", "cancelled"] },
  }).lean();

  if (!removed) {
    const existing = await Import.findOne({
      _id: req.params.importId,
      importerId: req.user.uid,
    }).lean();
    return existing
      ? sendError(res, `This import is already ${existing.status}`, 409)
      : sendError(res, "Import not found", 404);
  }

  // Stock already went back when a cancelled import was cancelled.
  if (removed.status === "pending") {
    await returnStock(removed.productId, removed.quantity);
    await notifyExporter(
      removed,
      "Order cancelled",
      `${removed.importerName || removed.importerEmail} cancelled ${removed.quantity} × ${removed.productName}.`,
    );
  }
  sendSuccess(res, "Import removed");
};

const EXPORTER_STEPS = {
  confirmed: ["pending"],
  shipped: ["confirmed"],
  delivered: ["shipped"],
  cancelled: ["pending", "confirmed"],
};

export const updateImportStatus = async (req, res) => {
  const { importId } = req.params;
  const { status } = req.body ?? {};

  if (typeof status !== "string" || !Object.hasOwn(EXPORTER_STEPS, status)) {
    return sendError(
      res,
      "Status must be confirmed, shipped, delivered or cancelled",
      400,
    );
  }

  const owner = await receivedScope(req.user.uid);
  const received = status === "delivered" ? [{ importerId: req.user.uid }] : [];
  const mine = { _id: importId, $or: [...owner.$or, ...received] };

  const updated = await Import.findOneAndUpdate(
    { ...mine, status: { $in: EXPORTER_STEPS[status] } },
    { $set: { status } },
    { returnDocument: "after" },
  ).lean();

  if (!updated) {
    const existing = await Import.findOne(mine).lean();
    return existing
      ? sendError(res, `An import that is ${existing.status} can't become ${status}`, 409)
      : sendError(res, "Order not found", 404);
  }

  if (status === "cancelled") {
    await returnStock(updated.productId, updated.quantity);
  }

  if (updated.importerId === req.user.uid) {
    await notifyExporter(
      updated,
      "Import received",
      `${updated.importerName || updated.importerEmail} received ${updated.quantity} × ${updated.productName}.`,
    );
  } else {
    await notifyStatus(updated);
  }
  sendSuccess(res, `Import ${status}`, updated);
};
