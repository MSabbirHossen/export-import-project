import { verifyToken } from "../config/firebase.js";
import User from "../models/User.js";
import { sendError } from "../utils/response.js";
import { normalizeRole } from "../utils/roles.js";

const isAdminUser = (token) =>
  token.admin === true ||
  (process.env.ADMIN_UIDS || "")
    .split(",")
    .map((uid) => uid.trim())
    .includes(token.uid);

// Verifies the Firebase ID token and attaches the stored profile, if any.
const verifyAuth = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    return sendError(res, "Sign in to continue", 401);
  }

  let token;
  try {
    token = await verifyToken(header.slice(7));
  } catch {
    return sendError(res, "Your session has expired. Sign in again.", 401);
  }

  try {
    const profile = await User.findOne({ uid: token.uid }).lean();

    if (profile?.isActive === false) {
      return sendError(res, "This account has been deactivated", 403);
    }

    req.user = {
      uid: token.uid,
      email: token.email,
      emailVerified: token.email_verified === true,
      displayName: token.name || token.email || "User",
      photoURL: token.picture || null,
      isAdmin: isAdminUser(token),
      profile,
      role: normalizeRole(profile?.role) || "importer",
    };
    next();
  } catch (error) {
    // A database fault must not silently downgrade someone's role.
    next(error);
  }
};

export default verifyAuth;
