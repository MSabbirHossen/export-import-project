import Import from "../models/Import.js";
import Product, { serializeProduct } from "../models/Product.js";
import { sendError, sendPage, sendSuccess } from "../utils/response.js";
import { productsToCSV } from "../utils/analytics.js";
import {
  buildProductFilter,
  buildSearchFilter,
  buildSort,
  formatPaginatedResponse,
  getPaginationParams,
  isValidSort,
  sanitizeQueryParams,
} from "../utils/filterAndPaginate.js";

const listProducts = async (res, query, params) => {
  const sortBy = params.sortBy || "createdAt:desc";

  if (!isValidSort(sortBy)) {
    return sendError(res, "Sort must look like price:asc or createdAt:desc", 400);
  }

  const { skip, limit, page } = getPaginationParams(params.page, params.limit);
  const [products, total] = await Promise.all([
    Product.find(query).sort(buildSort(sortBy)).skip(skip).limit(limit).lean(),
    Product.countDocuments(query),
  ]);

  return sendPage(
    res,
    "Products retrieved",
    formatPaginatedResponse(products.map(serializeProduct), total, page, limit),
  );
};

export const getLatestProducts = (req, res) => {
  const { page, limit = 6 } = sanitizeQueryParams(req.query);
  return listProducts(res, {}, { page, limit });
};

export const getAllProducts = (req, res) => {
  const params = sanitizeQueryParams(req.query);
  const filter = {
    ...buildProductFilter(params),
    ...buildSearchFilter(params.search),
  };
  return listProducts(res, filter, params);
};

// Same as /all, kept for clients that send ?query=
export const searchProducts = (req, res) => {
  const params = sanitizeQueryParams({ ...req.query, search: req.query.query });
  if (!params.search?.trim()) {
    return sendError(res, "Search query is required", 400);
  }
  const filter = {
    ...buildProductFilter(params),
    ...buildSearchFilter(params.search),
  };
  return listProducts(res, filter, params);
};

// Categories and origins that currently have listings, for filter menus.
export const getProductFilters = async (req, res) => {
  const countBy = (field) =>
    Product.aggregate([
      { $match: { [field]: { $nin: [null, ""] } } },
      {
        $group: {
          _id: { $toLower: `$${field}` },
          value: { $first: `$${field}` },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 100 },
      { $project: { _id: 0, value: 1, count: 1 } },
    ]);

  const [categories, countries] = await Promise.all([
    countBy("category"),
    countBy("originCountry"),
  ]);
  sendSuccess(res, "Filters retrieved", { categories, countries });
};

export const getProductById = async (req, res) => {
  const product = await Product.findById(req.params.productId).lean();
  if (!product) return sendError(res, "Product not found", 404);
  sendSuccess(res, "Product retrieved", serializeProduct(product));
};

export const addProduct = async (req, res) => {
  const product = await Product.create({
    ...req.validatedData,
    exporterName: req.validatedData.exporterName || req.user.profile?.displayName,
    exporterId: req.user.uid,
  });
  sendSuccess(res, "Product added", serializeProduct(product), 201);
};

export const updateProduct = async (req, res) => {
  const { productId } = req.params;

  // Only the submitted fields are written, in one step, so an edit cannot
  // overwrite stock that changed while the form was open.
  const product = await Product.findOneAndUpdate(
    { _id: productId, exporterId: req.user.uid },
    { $set: req.validatedData },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!product) {
    return (await Product.exists({ _id: productId }))
      ? sendError(res, "You can only change your own products", 403)
      : sendError(res, "Product not found", 404);
  }
  sendSuccess(res, "Product updated", serializeProduct(product));
};

export const deleteProduct = async (req, res) => {
  const { productId } = req.params;
  const product = await Product.findById(productId).lean();

  if (!product) return sendError(res, "Product not found", 404);
  if (product.exporterId !== req.user.uid) {
    return sendError(res, "You can only delete your own products", 403);
  }

  const openOrders = await Import.countDocuments({
    productId,
    status: { $in: ["pending", "confirmed", "shipped"] },
  });
  if (openOrders > 0) {
    return sendError(
      res,
      `This product has ${openOrders} open ${openOrders === 1 ? "order" : "orders"}. Finish or cancel them first.`,
      409,
    );
  }

  await Product.deleteOne({ _id: productId, exporterId: req.user.uid });
  sendSuccess(res, "Product deleted");
};

export const getExporterProducts = async (req, res) => {
  const products = await Product.find({ exporterId: req.user.uid })
    .sort({ createdAt: -1 })
    .lean();
  sendSuccess(res, "Your products retrieved", products.map(serializeProduct));
};

export const exportExporterProductsToCSV = async (req, res) => {
  const products = await Product.find({ exporterId: req.user.uid }).lean();
  res.attachment("my-exports.csv").type("text/csv").send(productsToCSV(products));
};
