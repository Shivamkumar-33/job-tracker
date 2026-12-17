import { Router } from "express";
import * as controller from "../controllers/applicationController.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();

const validateId = validate("params", schema.APPLICATION_ID_PARAMS_SCHEMA);
const validateApplication = validate("body", schema.APPLICATION_BODY_SCHEMA);

router.get("/", validate("query", schema.APPLICATION_LIST_QUERY_SCHEMA), controller.listApplicationRecords);
router.get("/stats", validate("query", schema.APPLICATION_STATS_QUERY_SCHEMA), controller.getApplicationSummary);

router.post("/", validateApplication, controller.createApplicationRecord);

router.get("/:id", validateId, controller.getApplicationRecord);
router.put("/:id", validateId, validateApplication, controller.updateApplicationRecord);
router.patch("/:id/status", validateId, validate("body", schema.APPLICATION_STATUS_SCHEMA), controller.changeApplicationStatus);
router.patch("/:id/favorite", validateId, validate("body", schema.APPLICATION_FAVORITE_SCHEMA), controller.changeApplicationFavorite);
router.delete("/:id", validateId, controller.deleteApplicationRecord);

export default router;
