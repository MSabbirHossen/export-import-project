const json = (schema) => ({ content: { "application/json": { schema } } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const envelope = (data) =>
  json({ allOf: [ref("Envelope"), { type: "object", properties: { data } }] });

const params = (names, where = "query") =>
  names.map((name) => ({
    name,
    in: where,
    required: where === "path",
    schema: { type: "string" },
  }));

const PAGING = ["page", "limit", "sortBy"];

// [method, path, summary, access, options]
const ENDPOINTS = [
  ["get", "/health", "Is the process up", "public"],
  ["get", "/health/ready", "Can it reach the database", "public"],

  ["get", "/products/latest", "Newest products", "public", { query: ["page", "limit"], data: "Product", list: true }],
  ["get", "/products/all", "Browse, search and filter products", "public", { query: [...PAGING, "search", "category", "country", "minPrice", "maxPrice", "availability"], data: "Product", list: true }],
  ["get", "/products/search", "Same as /products/all, with the text in ?query=", "public", { query: [...PAGING, "query"], data: "Product", list: true }],
  ["get", "/products/filters", "Categories and origins that have listings", "public"],
  ["get", "/products/{productId}", "One product", "public", { data: "Product" }],
  ["get", "/products/exports/my-exports", "Your products", "exporter", { data: "Product", list: true }],
  ["get", "/products/exports/my-exports/csv", "Your products as CSV", "exporter"],
  ["post", "/products/add", "List a product", "exporter", { body: "Product", data: "Product" }],
  ["put", "/products/{productId}", "Change the fields you send", "exporter", { body: "Product", data: "Product" }],
  ["delete", "/products/{productId}", "Delete a product with no open orders", "exporter"],

  ["post", "/imports/add", "Request an import and reserve stock", "importer", { body: "NewImport", data: "Import" }],
  ["get", "/imports/my-imports", "Your imports", "importer", { query: [...PAGING, "status"], data: "Import", list: true }],
  ["get", "/imports/received", "Orders for your products", "exporter", { query: [...PAGING, "status"], data: "Import", list: true }],
  ["get", "/imports/product/{productId}", "Orders for one of your products", "exporter", { query: PAGING, data: "Import", list: true }],
  ["get", "/imports/{importId}", "One of your imports", "importer", { data: "Import" }],
  ["put", "/imports/{importId}", "Change the quantity while pending", "importer", { body: "Quantity", data: "Import" }],
  ["patch", "/imports/{importId}/status", "Confirm, ship, deliver or cancel. The importer may only mark a shipped import as delivered.", "exporter or importer", { body: "Status", data: "Import" }],
  ["delete", "/imports/{importId}", "Cancel while pending, or clear a cancelled import", "importer"],
  ["get", "/imports/all", "Every import", "admin", { query: PAGING, data: "Import", list: true }],

  ["get", "/users/profile", "Your profile", "signed in", { data: "User" }],
  ["post", "/users/save-profile", "Create or update your profile", "signed in", { body: "User", data: "User" }],

  ["get", "/notifications", "Your notifications", "signed in", { query: ["page", "limit", "read"] }],
  ["get", "/notifications/unread-count", "How many are unread", "signed in"],
  ["put", "/notifications/read-all", "Mark all as read", "signed in"],
  ["put", "/notifications/{notificationId}/read", "Mark one as read", "signed in"],
  ["delete", "/notifications/{notificationId}", "Delete one", "signed in"],

  ["get", "/analytics/platform-stats", "Counts of products, imports and users", "public"],
  ["get", "/analytics/product-stats", "Price and stock summary", "public"],
  ["get", "/analytics/export/products", "Up to 1000 products as CSV", "public"],
  ["get", "/analytics/user-stats", "Your own totals", "signed in"],
  ["get", "/analytics/export/imports", "Your imports as CSV", "importer"],
  ...[
    "import-stats",
    "top-products",
    "top-exporters",
    "sales-by-category",
    "import-trends",
    "monthly-revenue",
    "status-distribution",
    "dashboard",
    "comprehensive-report",
  ].map((name) => ["get", `/analytics/${name}`, name.replaceAll("-", " "), "admin"]),
];

const buildPaths = () => {
  const paths = {};
  for (const [method, path, summary, access, options = {}] of ENDPOINTS) {
    const schema = options.data && ref(options.data);
    const data = options.list ? { type: "array", items: schema } : schema;
    const pathParams = [...path.matchAll(/{(\w+)}/g)].map((match) => match[1]);

    (paths[path] ??= {})[method] = {
      tags: [path.split("/")[1]],
      summary,
      description: `Access: ${access}`,
      security: access === "public" ? [] : [{ bearerAuth: [] }],
      parameters: [
        ...params(pathParams, "path"),
        ...params(options.query ?? []),
      ],
      ...(options.body && { requestBody: json(ref(options.body)) }),
      responses: {
        [path.endsWith("/add") ? 201 : 200]: {
          description: "Success",
          ...envelope(data ?? { type: "object", nullable: true }),
        },
        default: { description: "Error", ...json(ref("Envelope")) },
      },
    };
  }
  return paths;
};

const swaggerSpec = {
  openapi: "3.0.0",
  info: {
    title: "Import Export Hub API",
    version: "2.0.0",
    description: "Listings, imports and orders for Import Export Hub.",
  },
  servers: [
    { url: "/api", description: "This server" },
  ],
  paths: buildPaths(),
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Firebase ID token",
      },
    },
    schemas: {
      Envelope: {
        type: "object",
        properties: {
          success: { type: "boolean" },
          message: { type: "string" },
          data: { nullable: true },
          errors: { type: "array", items: { type: "string" } },
          pagination: {
            type: "object",
            properties: {
              totalCount: { type: "integer" },
              page: { type: "integer" },
              limit: { type: "integer" },
              totalPages: { type: "integer" },
              hasNextPage: { type: "boolean" },
              hasPreviousPage: { type: "boolean" },
            },
          },
          timestamp: { type: "string", format: "date-time" },
        },
      },
      Product: {
        type: "object",
        required: ["name", "image", "price", "originCountry", "availableQuantity"],
        properties: {
          _id: { type: "string", readOnly: true },
          name: { type: "string", minLength: 2, maxLength: 100 },
          image: { type: "string", format: "uri" },
          price: { type: "number", minimum: 0 },
          currency: { type: "string", example: "USD" },
          originCountry: { type: "string" },
          availableQuantity: { type: "integer", minimum: 0 },
          unit: { type: "string", example: "kg" },
          category: { type: "string" },
          description: { type: "string", maxLength: 1000 },
          specifications: { type: "object", additionalProperties: true },
          exporterId: { type: "string", readOnly: true },
          exporterName: { type: "string" },
          createdAt: { type: "string", format: "date-time", readOnly: true },
          updatedAt: { type: "string", format: "date-time", readOnly: true },
        },
      },
      NewImport: {
        type: "object",
        required: ["productId", "quantity"],
        properties: {
          productId: { type: "string" },
          quantity: { type: "integer", minimum: 1 },
        },
      },
      Quantity: {
        type: "object",
        required: ["quantity"],
        properties: { quantity: { type: "integer", minimum: 1 } },
      },
      Status: {
        type: "object",
        required: ["status"],
        properties: {
          status: {
            type: "string",
            enum: ["confirmed", "shipped", "delivered", "cancelled"],
          },
        },
      },
      Import: {
        type: "object",
        properties: {
          _id: { type: "string" },
          product: ref("Product"),
          quantity: { type: "integer", minimum: 1 },
          productName: { type: "string" },
          productPrice: { type: "number" },
          currency: { type: "string" },
          unit: { type: "string" },
          totalPrice: { type: "number" },
          importerName: { type: "string" },
          importerEmail: { type: "string", format: "email" },
          status: {
            type: "string",
            enum: ["pending", "confirmed", "shipped", "delivered", "cancelled"],
          },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      User: {
        type: "object",
        properties: {
          uid: { type: "string", readOnly: true },
          email: { type: "string", format: "email", readOnly: true },
          displayName: { type: "string" },
          photoURL: { type: "string", format: "uri", nullable: true },
          role: { type: "string", enum: ["importer", "exporter", "both"] },
          phone: { type: "string" },
          address: {
            type: "object",
            properties: {
              country: { type: "string" },
              city: { type: "string" },
              details: { type: "string" },
            },
          },
        },
      },
    },
  },
};

export default swaggerSpec;
