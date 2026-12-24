import mongoose from "mongoose";

export const IMPORT_STATUSES = [
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
];

const importSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    exporterId: String, // Firebase UID; missing on imports made before v2
    importerId: { type: String, required: true }, // Firebase UID
    importerEmail: { type: String, required: true, trim: true },
    importerName: String,
    quantity: { type: Number, required: true, min: 1 },

    // Copied from the product when the import is made, so later edits to the
    // product do not change what was agreed.
    productName: { type: String, required: true },
    productPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, default: "USD" },
    unit: { type: String, default: "unit" },
    totalPrice: { type: Number, min: 0 },

    status: { type: String, enum: IMPORT_STATUSES, default: "pending" },
  },
  { timestamps: true },
);

importSchema.index({ importerId: 1, createdAt: -1 });
importSchema.index({ exporterId: 1, createdAt: -1 });
importSchema.index({ productId: 1, createdAt: -1 });
importSchema.index({ createdAt: -1 });

export const lineTotal = (quantity, price) =>
  Math.round(quantity * price * 100) / 100;

importSchema.pre("save", function setTotal() {
  this.totalPrice = lineTotal(this.quantity, this.productPrice);
});

export default mongoose.model("Import", importSchema);
