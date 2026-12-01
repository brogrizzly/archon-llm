import express, { type Express, type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json({ limit: "16kb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));

app.use("/api", router);

app.use(
  (
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction,
  ): void => {
    const parserError = error as { type?: unknown };
    if (parserError.type === "entity.too.large") {
      res.status(413).json({
        code: "REQUEST_TOO_LARGE",
        message: "Request body exceeds the 16 KB limit.",
      });
      return;
    }
    if (parserError.type === "entity.parse.failed") {
      res.status(400).json({
        code: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      });
      return;
    }
    res.status(500).json({
      code: "INTERNAL_ERROR",
      message: "The server could not process this request.",
    });
  },
);

export default app;
