// Input Sanitization and Validation Utilities

// Trim and validate string
const trimString = (str) => {
  if (typeof str !== "string") return "";
  return str.trim().substring(0, 1000); // Max 1000 chars
};

// Trim to a maximum length; anything that is not a string becomes ""
const cleanText = (value, max) => trimString(value).substring(0, max).trim();

// Validate and sanitize email
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const sanitized = trimString(email).toLowerCase();
  return emailRegex.test(sanitized) ? sanitized : null;
};

// Validate URL
const validateURL = (url) => {
  try {
    if (typeof url !== "string" || url.length > 2048) return null;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      return null;
    }
    const parsed = new URL(url);
    return parsed.toString();
  } catch {
    return null;
  }
};

// Validate positive number
const validatePositiveNumber = (num, max = Infinity, min = 0) => {
  const parsed = parseFloat(num);
  if (isNaN(parsed) || parsed < min || parsed > max) {
    return null;
  }
  return parsed;
};

// Validate integer
const validateInteger = (num, max = Infinity, min = 0) => {
  const parsed = Number(num);
  if (
    isNaN(parsed) ||
    parsed < min ||
    parsed > max ||
    !Number.isInteger(parsed)
  ) {
    return null;
  }
  return parsed;
};

// Validate rating (0-5)
const validateRating = (rating) => {
  const parsed = parseFloat(rating);
  if (isNaN(parsed) || parsed < 0 || parsed > 5) {
    return null;
  }
  return parsed;
};

// Validate product quantity
const validateQuantity = (qty) => {
  if (qty === null || qty === "" || typeof qty === "object") return null;
  return validateInteger(qty, 1000000, 0);
};

// An order must be for at least one unit
const validateOrderQuantity = (qty) =>
  typeof qty === "number" || typeof qty === "string"
    ? validateInteger(qty, 1000000, 1)
    : null;

// Validate ISO 4217 style currency code
const validateCurrency = (currency) => {
  const code = trimString(currency).toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : null;
};

// Flat key/value map. Keys that MongoDB treats as operators or paths are refused.
const validateSpecifications = (specs) => {
  if (specs === null || typeof specs !== "object" || Array.isArray(specs)) {
    return null;
  }
  const entries = Object.entries(specs);
  if (entries.length > 30) return null;

  const clean = {};
  for (const [key, value] of entries) {
    if (!/^[^$.]{1,50}$/.test(key) || key === "__proto__") return null;
    if (!["string", "number", "boolean"].includes(typeof value)) return null;
    clean[key] = typeof value === "string" ? value.trim().slice(0, 200) : value;
  }
  return clean;
};

// Validate price
const validatePrice = (price) => {
  const parsed = parseFloat(price);
  if (isNaN(parsed) || parsed < 0 || parsed > 1e9) {
    return null;
  }
  return Math.round(parsed * 100) / 100; // Round to 2 decimals
};

// Validate country name
const validateCountry = (country) => {
  const sanitized = trimString(country);
  if (sanitized.length === 0 || sanitized.length > 100) {
    return null;
  }
  return sanitized;
};

// Validate product name
const validateProductName = (name) => {
  const sanitized = trimString(name);
  if (
    sanitized.length < 2 ||
    sanitized.length > 100 ||
    /[<>]/.test(sanitized)
  ) {
    return null;
  }
  return sanitized;
};

// Validate phone number (basic validation)
const validatePhone = (phone) => {
  const sanitized = trimString(phone);
  const phoneRegex =
    /^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/;
  return phoneRegex.test(sanitized) ? sanitized : null;
};

// Validate role
const validateRole = (role) => {
  const validRoles = ["importer", "exporter", "both"];

  if (typeof role !== "string") return null;

  const normalized = role.trim().toLowerCase();
  return validRoles.includes(normalized) ? normalized : null;
};

// Validate MongoDB ObjectId
const validateObjectId = (id) => {
  if (typeof id !== "string" || !id.match(/^[0-9a-fA-F]{24}$/)) {
    return null;
  }
  return id;
};

export {
  cleanText,
  validateOrderQuantity,
  validateCurrency,
  validateSpecifications,
  trimString,
  validateEmail,
  validateURL,
  validatePositiveNumber,
  validateInteger,
  validateRating,
  validateQuantity,
  validatePrice,
  validateCountry,
  validateProductName,
  validatePhone,
  validateRole,
  validateObjectId,
};
