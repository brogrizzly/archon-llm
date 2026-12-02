import { Router, type IRouter } from "express";
import archonDemoRouter from "./archon-demo";
import evidencePilotRouter from "./evidence-pilot";
import healthRouter from "./health";

const router: IRouter = Router();

router.use(healthRouter);
router.use(archonDemoRouter);
router.use(evidencePilotRouter);

export default router;
