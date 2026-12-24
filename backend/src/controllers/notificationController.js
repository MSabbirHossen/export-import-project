import Notification from "../models/Notification.js";
import { sendError, sendPage, sendSuccess } from "../utils/response.js";
import {
  formatPaginatedResponse,
  getPaginationParams,
  sanitizeQueryParams,
} from "../utils/filterAndPaginate.js";

export const getNotifications = async (req, res) => {
  const params = sanitizeQueryParams(req.query);
  const { page, limit, skip } = getPaginationParams(params.page, params.limit);
  const filter = { recipientId: req.user.uid };

  if (req.query.read === "true") filter.isRead = true;
  if (req.query.read === "false") filter.isRead = false;

  const [notifications, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
  ]);
  sendPage(
    res,
    "Notifications retrieved",
    formatPaginatedResponse(notifications, total, page, limit),
  );
};

export const getUnreadCount = async (req, res) => {
  const unreadCount = await Notification.countDocuments({
    recipientId: req.user.uid,
    isRead: false,
  });
  sendSuccess(res, "Unread count retrieved", { unreadCount });
};

export const markAsRead = async (req, res) => {
  const updated = await Notification.findOneAndUpdate(
    { _id: req.params.notificationId, recipientId: req.user.uid },
    { $set: { isRead: true, readAt: new Date() } },
    { returnDocument: "after" },
  ).lean();
  if (!updated) return sendError(res, "Notification not found", 404);
  sendSuccess(res, "Marked as read", updated);
};

export const markAllAsRead = async (req, res) => {
  const result = await Notification.updateMany(
    { recipientId: req.user.uid, isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
  );
  sendSuccess(res, "All marked as read", { modifiedCount: result.modifiedCount });
};

export const deleteNotification = async (req, res) => {
  const deleted = await Notification.findOneAndDelete({
    _id: req.params.notificationId,
    recipientId: req.user.uid,
  }).lean();
  if (!deleted) return sendError(res, "Notification not found", 404);
  sendSuccess(res, "Notification deleted");
};
