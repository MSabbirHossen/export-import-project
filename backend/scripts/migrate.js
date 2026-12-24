// Copies data written by older versions into the current fields.
// Safe to run more than once. Shows what it would do unless you pass --apply.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import connectDB, { disconnectDB } from "../src/config/database.js";
import Import from "../src/models/Import.js";
import Product from "../src/models/Product.js";

const missing = (field) => ({ [field]: { $in: [null, ""] } });

export const migrate = async ({ apply = false } = {}) => {
  const steps = [];
  const products = Product.collection;
  const imports = Import.collection;

  const run = async (label, collection, filter, update) => {
    const count = await collection.countDocuments(filter);
    steps.push([label, count]);
    if (apply && count > 0) await collection.updateMany(filter, update);
  };

  for (const [field, legacy] of [
    ["name", "productName"],
    ["price", "unitPrice"],
    ["originCountry", "country"],
    ["availableQuantity", "quantity"],
  ]) {
    await run(
      `products: fill ${field} from ${legacy}`,
      products,
      { ...missing(field), [legacy]: { $nin: [null, ""] } },
      [{ $set: { [field]: `$${legacy}` } }],
    );
  }
  await run(
    "products: fill image from images",
    products,
    { ...missing("image"), "images.0": { $exists: true } },
    [{ $set: { image: { $first: "$images" } } }],
  );

  // availableQuantity is what imports have been decrementing, so it is correct
  // wherever the two disagree. The old copy is dropped.
  await run(
    "products: remove the outdated stock copy",
    products,
    { quantity: { $exists: true } },
    { $unset: { quantity: "" } },
  );

  const orphaned = await imports.distinct("productId", {
    exporterId: { $exists: false },
  });
  const owners = await products
    .find({ _id: { $in: orphaned } }, { projection: { exporterId: 1 } })
    .toArray();
  for (const { _id, exporterId } of owners) {
    await run(
      `imports: set exporter for product ${_id}`,
      imports,
      { productId: _id, exporterId: { $exists: false } },
      { $set: { exporterId } },
    );
  }

  return steps;
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apply = process.argv.includes("--apply");
  await connectDB();
  for (const [label, count] of await migrate({ apply })) {
    console.log(`${String(count).padStart(6)}  ${label}`);
  }
  console.log(apply ? "Done." : "Nothing was changed. Add --apply to run it.");
  await disconnectDB();
}
