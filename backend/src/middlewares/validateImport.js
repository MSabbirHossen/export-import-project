import { sendError } from "../utils/response.js";
import { validateObjectId, validateOrderQuantity } from "../utils/validation.js";

export const validateIdParam = (name) => (req, res, next) =>
  validateObjectId(req.params[name])
    ? next()
    : sendError(res, "Invalid ID format", 400);

export const validateImportProduct = (req, res, next) => {
  const { productId, quantity } = req.body ?? {};
  const errors = [];

  if (!validateObjectId(productId)) errors.push("Product ID is not valid");

  const validQuantity = validateOrderQuantity(quantity);
  if (validQuantity === null) {
    errors.push("Quantity must be a whole number of at least 1");
  }

  if (errors.length) return sendError(res, errors[0], 400, errors);

  req.validatedData = { productId, quantity: validQuantity };
  next();
};

export const validateUpdateImportQuantity = (req, res, next) => {
  const quantity = validateOrderQuantity(req.body?.quantity);
  if (quantity === null) {
    return sendError(res, "Quantity must be a whole number of at least 1", 400);
  }
  req.validatedData = { quantity };
  next();
};
