import "dotenv/config";

import {
  REALTIME_DEFAULT_PORT,
} from "@/lib/realtime/events";

import { createRealtimeApp } from "./app";

function corsOrigins(): string | string[] {
  const fromEnv = process.env.REALTIME_CORS_ORIGIN;

  if (fromEnv) {
    const parts = fromEnv
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0);

    if (parts.length === 1) {
      return parts[0] ?? "http://localhost:3000";
    }

    if (parts.length > 1) {
      return parts;
    }
  }

  return ["http://localhost:3000", "http://localhost:3002"];
}

const port = Number(process.env.REALTIME_PORT ?? REALTIME_DEFAULT_PORT);
const corsOrigin = corsOrigins();

const app = createRealtimeApp({ corsOrigin });

app.httpServer.listen(port, () => {
  console.log(`Focus Space realtime listening on :${port}`);
  console.log(
    `CORS origin: ${Array.isArray(corsOrigin) ? corsOrigin.join(", ") : corsOrigin}`,
  );
});
