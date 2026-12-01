import { Router, type IRouter } from "express";
import archonDemoRouter from "./archon-demo";
import healthRouter from "./health";

const router: IRouter = Router();

router.use(healthRouter);
router.use(archonDemoRouter);

export default router;
