import { Router } from "express";
import * as controller from "../controllers/followUpController.js";
import { validate } from "../middleware/validate.js";
import * as schema from "../validators/schemas.js";

const router = Router();
const id = validate("params", schema.idParams);
router.get("/", controller.list);
router.get(
  "/suggestions",
  validate("query", schema.timeZoneQuery),
  controller.suggest,
);
router.post("/", validate("body", schema.newFollowUp), controller.create);
router.put(
  "/:id",
  id,
  validate("body", schema.followUpUpdate),
  controller.update,
);
router.delete("/:id", id, controller.remove);

export default router;
