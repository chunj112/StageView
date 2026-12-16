import { environment } from "../config/environment.js";
import { openDatabase } from "../database/sql.js";
import { makeApplication } from "../app/index.js";
import { startExpiration } from "../jobs/expiration.js";

async function start() {
  const env = environment();
  const db = await openDatabase(env);
  const system = makeApplication(db, env);
  try {
    if (env.STAGEVIEW_ADMIN_EMAIL && env.STAGEVIEW_ADMIN_PASSWORD)
      await system.auth.bootstrap(
        env.STAGEVIEW_ADMIN_EMAIL,
        env.STAGEVIEW_ADMIN_PASSWORD,
      );
    await system.booking.expire();
    await new Promise<void>((resolve, reject) => {
      system.server.once("error", reject);
      system.server.listen(env.STAGEVIEW_PORT, "127.0.0.1", resolve);
    });
  } catch (error) {
    await db.close();
    throw error;
  }
  const stopJob = startExpiration(
    system.booking,
    env.STAGEVIEW_EXPIRE_INTERVAL_MS,
  );
  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    stopJob();
    await system.io.close();
    await db.close();
  };
  for (const signal of ["SIGINT", "SIGTERM"] as const)
    process.once(signal, () => {
      void shutdown();
    });
  console.info(
    `StageView local API listening on 127.0.0.1:${env.STAGEVIEW_PORT}`,
  );
}
start().catch((error: unknown) => {
  console.error(
    "Could not start StageView. Check local SQL availability, setup scripts and backend environment.",
    { kind: (error as Error)?.name },
  );
  process.exitCode = 1;
});
