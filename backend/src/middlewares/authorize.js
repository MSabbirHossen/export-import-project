import { sendError } from "../utils/response.js";
import { canAccessRole } from "../utils/roles.js";

export const requireRole = (allowedRoles) => (req, res, next) =>
  allowedRoles.some((role) => canAccessRole(req.user?.role, role))
    ? next()
    : sendError(
        res,
        `This needs an ${allowedRoles.join(" or ")} account. You can change your role in your profile.`,
        403,
      );

export const requireAdmin = (req, res, next) =>
  req.user?.isAdmin ? next() : sendError(res, "Admins only", 403);

// Opt-in, so accounts created before verification emails keep working until
// REQUIRE_VERIFIED_EMAIL is switched on.
export const requireVerifiedEmail = (req, res, next) =>
  process.env.REQUIRE_VERIFIED_EMAIL !== "true" || req.user?.emailVerified
    ? next()
    : sendError(res, "Verify your email address first", 403);
