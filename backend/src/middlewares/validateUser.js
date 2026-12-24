import { sendError } from "../utils/response.js";
import {
  cleanText,
  validatePhone,
  validateRole,
  validateURL,
} from "../utils/validation.js";

export const validateSaveUserProfile = (req, res, next) => {
  const { displayName, role, phone, address, photoURL } = req.body ?? {};
  const data = {};
  const errors = [];

  if (displayName !== undefined) {
    const name = cleanText(displayName, 100);
    if (name.length < 2) errors.push("Name must be 2 to 100 characters");
    else data.displayName = name;
  }

  if (role !== undefined) {
    const validRole = validateRole(role);
    if (!validRole) errors.push("Role must be importer, exporter or both");
    else data.role = validRole;
  }

  if (photoURL !== undefined) {
    const url = photoURL ? validateURL(photoURL) : null;
    if (photoURL && !url) errors.push("Photo must be a valid link");
    else data.photoURL = url;
  }

  if (phone !== undefined) {
    const validPhone = phone === "" ? "" : validatePhone(phone);
    if (validPhone === null) errors.push("Phone number is not valid");
    else data.phone = validPhone;
  }

  if (address !== undefined) {
    if (address === null || typeof address !== "object") {
      errors.push("Address is not valid");
    } else {
      data.address = {
        country: cleanText(address.country, 100),
        city: cleanText(address.city, 100),
        details: cleanText(address.details, 500),
      };
    }
  }

  if (errors.length) return sendError(res, errors[0], 400, errors);

  req.validatedData = data;
  next();
};
