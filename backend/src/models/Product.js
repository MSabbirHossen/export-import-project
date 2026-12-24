import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true, maxlength: 100 },
    image: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, trim: true, default: "USD" },
    originCountry: { type: String, trim: true, required: true },
    // The only stock number. Imports change it atomically.
    availableQuantity: { type: Number, required: true, min: 0 },
    unit: { type: String, trim: true, default: "unit" },
    exporterId: { type: String, required: true }, // Firebase UID
    exporterName: { type: String, trim: true },
    description: { type: String, trim: true, default: "" },
    category: { type: String, trim: true, default: "General" },
    specifications: { type: mongoose.Schema.Types.Mixed, default: {} },

    // Written by older versions. Read as a fallback by serializeProduct and
    // copied into the fields above by scripts/migrate.js.
    productName: String,
    images: { type: [String], default: undefined },
    unitPrice: Number,
    country: String,
    quantity: Number,
    rating: Number,
  },
  { timestamps: true },
);

productSchema.index({ createdAt: -1 });
productSchema.index({ exporterId: 1, createdAt: -1 });
productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ price: 1 });

const Product = mongoose.model("Product", productSchema);

export default Product;

// One public shape for products, whichever version of the app wrote them.
export const serializeProduct = (product) => {
  if (!product) return product;
  const p = typeof product.toObject === "function" ? product.toObject() : product;

  return {
    _id: p._id,
    name: p.name || p.productName || "Untitled product",
    image: p.image || p.images?.[0] || "",
    price: p.price ?? p.unitPrice ?? 0,
    currency: p.currency || "USD",
    originCountry: p.originCountry || p.country || "",
    availableQuantity: p.availableQuantity ?? p.quantity ?? 0,
    unit: p.unit || "unit",
    category: p.category || "General",
    description: p.description || "",
    specifications: p.specifications || {},
    exporterId: p.exporterId,
    exporterName: p.exporterName || "",
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
};
