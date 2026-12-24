import express from "express";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "../config/swagger.js";

const swaggerRoutes = express.Router();

swaggerRoutes.get("/json", (req, res) => res.json(swaggerSpec));
swaggerRoutes.use("/", swaggerUi.serve);
swaggerRoutes.get("/", swaggerUi.setup(swaggerSpec));

export default swaggerRoutes;
