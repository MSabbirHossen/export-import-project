import Notification from "../models/Notification.js";

// Notifications are a side effect: a failure is logged but never undoes the
// order change that caused it.
export const notify = async (notification) => {
  try {
    await Notification.create(notification);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        message: `Could not create notification: ${error.message}`,
        type: notification.type,
      }),
    );
  }
};

const STATUS_COPY = {
  confirmed: ["Import confirmed", "confirmed your import of"],
  shipped: ["Import shipped", "shipped your import of"],
  delivered: ["Import delivered", "marked as delivered your import of"],
  cancelled: ["Import cancelled", "cancelled your import of"],
};

export const notifyNewImport = (record) =>
  notify({
    recipientId: record.exporterId,
    type: "new_import",
    title: "New order",
    message: `${record.importerName || record.importerEmail} requested ${record.quantity} × ${record.productName}.`,
    priority: "high",
    relatedEntity: { entityType: "Import", entityId: String(record._id) },
    actionUrl: "/orders",
  });

export const notifyStatus = (record) => {
  const [title, verb] = STATUS_COPY[record.status];
  return notify({
    recipientId: record.importerId,
    type: `import_${record.status}`,
    title,
    message: `The exporter ${verb} ${record.productName}.`,
    priority: "high",
    relatedEntity: { entityType: "Import", entityId: String(record._id) },
    actionUrl: "/my-imports",
  });
};

export const notifyExporter = (record, title, message) =>
  record.exporterId
    ? notify({
        recipientId: record.exporterId,
        type: title === "Import received" ? "import_delivered" : "import_cancelled",
        title,
        message,
        relatedEntity: { entityType: "Import", entityId: String(record._id) },
        actionUrl: "/orders",
      })
    : undefined;
