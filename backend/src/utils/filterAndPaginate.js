import { IMPORT_STATUSES } from "../models/Import.js";

/**
 * Filter and Pagination Utilities
 * Handles complex filtering, sorting, and pagination for API queries
 */

// User text must never reach MongoDB as a pattern: "(" would crash the query and
// a crafted pattern could tie up the database.
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const exactly = (text) => new RegExp(`^${escapeRegex(text)}$`, "i");

/**
 * Build filter object for MongoDB query
 * @param {Object} filterParams - Filter parameters from request
 * @returns {Object} MongoDB filter query
 */
export const buildProductFilter = (filterParams) => {
  const filter = {};

  // Price range filter
  if (filterParams.minPrice || filterParams.maxPrice) {
    filter.price = {};
    if (filterParams.minPrice) {
      filter.price.$gte = parseFloat(filterParams.minPrice);
    }
    if (filterParams.maxPrice) {
      filter.price.$lte = parseFloat(filterParams.maxPrice);
    }
  }

  // Origin country filter
  if (filterParams.country) {
    filter.originCountry = exactly(filterParams.country);
  }

  // Category filter
  if (filterParams.category) {
    filter.category = exactly(filterParams.category);
  }

  // Availability filter
  if (filterParams.availability === "inStock") {
    filter.availableQuantity = { $gt: 0 };
  } else if (filterParams.availability === "outOfStock") {
    filter.availableQuantity = { $lte: 0 };
  }

  // Exporter filter (for specific exporter's products)
  if (filterParams.exporterId) {
    filter.exporterId = filterParams.exporterId;
  }

  // Date range filter
  if (filterParams.fromDate || filterParams.toDate) {
    filter.createdAt = {};
    if (filterParams.fromDate) {
      filter.createdAt.$gte = new Date(filterParams.fromDate);
    }
    if (filterParams.toDate) {
      const toDate = new Date(filterParams.toDate);
      toDate.setHours(23, 59, 59, 999); // End of day
      filter.createdAt.$lte = toDate;
    }
  }

  return filter;
};

/**
 * Build filter object for Import queries
 * @param {Object} filterParams - Filter parameters from request
 * @returns {Object} MongoDB filter query
 */
export const buildImportFilter = (filterParams) => {
  const filter = {};

  // Status filter
  if (filterParams.status) {
    filter.status = filterParams.status;
  }

  // Importer ID filter
  if (filterParams.importerId) {
    filter.importerId = filterParams.importerId;
  }

  // Product ID filter
  if (filterParams.productId) {
    filter.productId = filterParams.productId;
  }

  // Price range filter (for product price)
  if (filterParams.minPrice || filterParams.maxPrice) {
    filter.productPrice = {};
    if (filterParams.minPrice) {
      filter.productPrice.$gte = parseFloat(filterParams.minPrice);
    }
    if (filterParams.maxPrice) {
      filter.productPrice.$lte = parseFloat(filterParams.maxPrice);
    }
  }

  // Total price range filter
  if (filterParams.minTotal || filterParams.maxTotal) {
    filter.totalPrice = {};
    if (filterParams.minTotal) {
      filter.totalPrice.$gte = parseFloat(filterParams.minTotal);
    }
    if (filterParams.maxTotal) {
      filter.totalPrice.$lte = parseFloat(filterParams.maxTotal);
    }
  }

  // Quantity range filter
  if (filterParams.minQuantity || filterParams.maxQuantity) {
    filter.quantity = {};
    if (filterParams.minQuantity) {
      filter.quantity.$gte = parseInt(filterParams.minQuantity);
    }
    if (filterParams.maxQuantity) {
      filter.quantity.$lte = parseInt(filterParams.maxQuantity);
    }
  }

  // Date range filter
  if (filterParams.fromDate || filterParams.toDate) {
    filter.createdAt = {};
    if (filterParams.fromDate) {
      filter.createdAt.$gte = new Date(filterParams.fromDate);
    }
    if (filterParams.toDate) {
      const toDate = new Date(filterParams.toDate);
      toDate.setHours(23, 59, 59, 999);
      filter.createdAt.$lte = toDate;
    }
  }

  return filter;
};

/**
 * Build sort object based on sortBy parameter
 * @param {string} sortBy - Sort field and direction (e.g., "price:asc")
 * @returns {Object} MongoDB sort query
 */
export const buildSort = (sortBy = "createdAt:desc") => {
  const sort = {};

  // Parse sortBy parameter (format: "field:direction")
  const [field, direction] = sortBy.split(":");
  const validFields = [
    "price",
    "createdAt",
    "name",
    "availableQuantity",
    "totalPrice",
    "quantity",
  ];

  if (validFields.includes(field)) {
    sort[field] = direction === "asc" ? 1 : -1;
  } else {
    // Default sort
    sort.createdAt = -1;
  }

  // Ties need a fixed order or items repeat across pages.
  sort._id = -1;

  return sort;
};

/**
 * Calculate pagination parameters
 * @param {number} page - Page number (1-indexed)
 * @param {number} limit - Items per page
 * @returns {Object} Skip and limit for MongoDB query
 */
export const getPaginationParams = (page = 1, limit = 10) => {
  // Validate page
  const pageNum = Math.max(1, Math.floor(page) || 1);

  // Validate and limit page size
  let limitNum = Math.floor(limit) || 10;
  limitNum = Math.max(1, Math.min(limitNum, 100)); // Max 100 items per page

  const skip = (pageNum - 1) * limitNum;

  return {
    page: pageNum,
    limit: limitNum,
    skip,
  };
};

/**
 * Build pagination metadata
 * @param {number} totalCount - Total documents matching filter
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @returns {Object} Pagination metadata
 */
export const getPaginationMeta = (totalCount, page, limit) => {
  const totalPages = Math.ceil(totalCount / limit);

  return {
    totalCount,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
};

/**
 * Build search filter for full-text and field search
 * @param {string} searchQuery - Search query string
 * @returns {Object} MongoDB filter for search
 */
export const buildSearchFilter = (searchQuery) => {
  const filter = {};

  if (!searchQuery || searchQuery.trim() === "") {
    return filter;
  }

  const query = searchQuery.trim();

  const pattern = new RegExp(escapeRegex(query), "i");

  filter.$or = [
    { name: pattern },
    { productName: pattern },
    { description: pattern },
    { category: pattern },
    { originCountry: pattern },
  ];

  return filter;
};

/**
 * Validate and sanitize query parameters
 * @param {Object} queryParams - Query parameters from request
 * @returns {Object} Sanitized query parameters
 */
export const sanitizeQueryParams = (rawParams) => {
  const sanitized = {};

  // ?a=1&a=2 arrives as an array; use the first value.
  const queryParams = Object.fromEntries(
    Object.entries(rawParams).map(([key, value]) => [
      key,
      Array.isArray(value) ? value[0] : value,
    ]),
  );

  if (queryParams.page) {
    sanitized.page = Math.max(1, parseInt(queryParams.page) || 1);
  }

  if (queryParams.limit) {
    sanitized.limit = Math.min(
      100,
      Math.max(1, parseInt(queryParams.limit) || 10),
    );
  }

  if (queryParams.search) {
    sanitized.search = queryParams.search.toString().substring(0, 100);
  }

  if (queryParams.sortBy) {
    sanitized.sortBy = queryParams.sortBy.toString().substring(0, 50);
  }

  if (queryParams.minPrice) {
    sanitized.minPrice = Math.max(0, parseFloat(queryParams.minPrice) || 0);
  }

  if (queryParams.maxPrice) {
    sanitized.maxPrice = Math.max(0, parseFloat(queryParams.maxPrice) || 0);
  }

  if (queryParams.country) {
    sanitized.country = queryParams.country.toString().substring(0, 100);
  }

  if (queryParams.category) {
    sanitized.category = queryParams.category.toString().substring(0, 100);
  }

  if (queryParams.status) {
    if (IMPORT_STATUSES.includes(queryParams.status)) {
      sanitized.status = queryParams.status;
    }
  }

  if (queryParams.availability) {
    const validAvailability = ["inStock", "outOfStock", "all"];
    if (validAvailability.includes(queryParams.availability)) {
      sanitized.availability = queryParams.availability;
    }
  }

  if (queryParams.fromDate) {
    const date = new Date(queryParams.fromDate);
    if (!isNaN(date)) {
      sanitized.fromDate = date.toISOString();
    }
  }

  if (queryParams.toDate) {
    const date = new Date(queryParams.toDate);
    if (!isNaN(date)) {
      sanitized.toDate = date.toISOString();
    }
  }

  return sanitized;
};

/**
 * Format query response with pagination metadata
 * @param {Array} data - Result data
 * @param {number} totalCount - Total count
 * @param {number} page - Current page
 * @param {number} limit - Items per page
 * @returns {Object} Formatted response data
 */
export const formatPaginatedResponse = (data, totalCount, page, limit) => {
  const pagination = getPaginationMeta(totalCount, page, limit);

  return {
    data,
    pagination,
  };
};

/**
 * Validate sort parameter
 * @param {string} sortBy - Sort parameter
 * @returns {boolean} Is valid sort
 */
export const isValidSort = (sortBy) => {
  if (!sortBy) return true; // Default sort is valid

  const [field, direction] = sortBy.split(":");
  const validFields = [
    "price",
    "createdAt",
    "name",
    "availableQuantity",
    "totalPrice",
    "quantity",
  ];
  const validDirections = ["asc", "desc"];

  return validFields.includes(field) && validDirections.includes(direction);
};

