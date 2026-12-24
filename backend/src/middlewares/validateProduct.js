import { sendError } from "../utils/response.js";
import {
  cleanText,
  validateCountry,
  validateCurrency,
  validatePrice,
  validateProductName,
  validateQuantity,
  validateSpecifications,
  validateURL,
} from "../utils/validation.js";

// Older clients send productName/unitPrice/images/country/quantity.
const readBody = (body) => ({
  name: body.name ?? body.productName,
  image: body.image ?? body.images?.[0],
  price: body.price ?? body.unitPrice,
  originCountry: body.originCountry ?? body.country,
  availableQuantity: body.availableQuantity ?? body.quantity,
  currency: body.currency,
  unit: body.unit,
  category: body.category,
  description: body.description,
  exporterName: body.exporterName,
  specifications: body.specifications,
});

const RULES = {
  name: [validateProductName, "Name must be 2 to 100 characters, without < or >"],
  image: [validateURL, "Image must be a link starting with http:// or https://"],
  price: [validatePrice, "Price must be a number of 0 or more"],
  originCountry: [validateCountry, "Origin country must be 1 to 100 characters"],
  availableQuantity: [validateQuantity, "Stock must be a whole number of 0 or more"],
  currency: [validateCurrency, "Currency must be a 3-letter code such as USD"],
  specifications: [
    validateSpecifications,
    "Specifications must be a flat list of up to 30 short values",
  ],
  unit: [(v) => cleanText(v, 20) || null, "Unit must be 1 to 20 characters"],
  category: [(v) => cleanText(v, 50) || null, "Category must be 1 to 50 characters"],
  description: [(v) => cleanText(v, 1000), "Description is not valid"],
  exporterName: [(v) => cleanText(v, 100), "Exporter name is not valid"],
};

const REQUIRED = ["name", "image", "price", "originCountry", "availableQuantity"];

const validate = (required) => (req, res, next) => {
  const input = readBody(req.body ?? {});
  const data = {};
  const errors = [];

  for (const [field, [parse, message]] of Object.entries(RULES)) {
    if (input[field] === undefined) {
      if (required.includes(field)) errors.push(message);
      continue;
    }
    const value = parse(input[field]);
    if (value === null) errors.push(message);
    else data[field] = value;
  }

  if (errors.length) return sendError(res, errors[0], 400, errors);

  req.validatedData = data;
  next();
};

export const validateAddProduct = validate(REQUIRED);
export const validateUpdateProduct = validate([]);
