// Every response has the same shape:
// { success, message, data, pagination?, errors?, timestamp }
export const sendResponse = (
  res,
  statusCode,
  success,
  message,
  data = null,
  extra = {},
) =>
  res.status(statusCode).json({
    success,
    message: message || "",
    data,
    ...extra,
    timestamp: new Date().toISOString(),
  });

export const sendSuccess = (res, message, data = null, statusCode = 200) =>
  sendResponse(res, statusCode, true, message, data);

export const sendPage = (res, message, { data, pagination }) =>
  sendResponse(res, 200, true, message, data, { pagination });

export const sendError = (res, message, statusCode = 400, errors) =>
  sendResponse(res, statusCode, false, message, null, errors ? { errors } : {});
