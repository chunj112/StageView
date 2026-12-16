import sql from "mssql";
import type { Environment } from "../config/environment.js";

const settings =
  "SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET ANSI_PADDING ON; SET ANSI_WARNINGS ON; SET ARITHABORT ON; SET CONCAT_NULL_YIELDS_NULL ON; SET NUMERIC_ROUNDABORT OFF;";
export type Params = Record<string, string | number | Date | boolean | null>;

export async function openDatabase(env: Environment) {
  const base: sql.config = {
    server: "127.0.0.1",
    database: env.STAGEVIEW_SQL_DATABASE,
    connectionTimeout: 6000,
    requestTimeout: 12000,
    pool: { min: 0, max: 12, idleTimeoutMillis: 10000 },
    options: { useUTC: true, trustServerCertificate: true, encrypt: true },
  };
  let pool: sql.ConnectionPool;
  if (env.STAGEVIEW_SQL_TRUSTED === "yes") {
    const adapter = "mssql/msnodesqlv8.js";
    const { default: native } = (await import(adapter)) as {
      default: typeof sql;
    };
    const connectionString = `Driver={ODBC Driver 17 for SQL Server};Server=lpc:${env.STAGEVIEW_SQL_INSTANCE};Database=${env.STAGEVIEW_SQL_DATABASE};Trusted_Connection=Yes;TrustServerCertificate=Yes;`;
    const options = { ...base, connectionString };
    pool = new native.ConnectionPool(options);
  } else {
    pool = new sql.ConnectionPool({
      ...base,
      user: env.STAGEVIEW_SQL_USER,
      password: env.STAGEVIEW_SQL_PASSWORD,
      port: env.STAGEVIEW_SQL_PORT,
    });
  }
  await pool.connect();
  const database = new Database(pool);
  const [active] = await database.rows<{ db: string }>(
    "SELECT DB_NAME() AS db;",
  );
  if (active?.db !== env.STAGEVIEW_SQL_DATABASE) {
    await pool.close();
    throw new Error(
      "SQL database does not match the configured StageView test database.",
    );
  }
  return database;
}

export class Database {
  constructor(readonly pool: sql.ConnectionPool) {}
  private request(params: Params) {
    const request = this.pool.request();
    for (const [key, value] of Object.entries(params)) {
      if (value instanceof Date) request.input(key, sql.DateTime2(3), value);
      else if (
        typeof value === "number" &&
        Number.isInteger(value) &&
        Math.abs(value) > 2147483647
      )
        request.input(key, sql.Decimal(13, 0), value);
      else request.input(key, value);
    }
    return request;
  }
  async rows<T>(query: string, params: Params = {}) {
    return (
      (await this.request(params).query<T>(settings + query)).recordset ?? []
    );
  }
  async procedure(name: string, params: Params = {}) {
    for (let attempt = 0; ; attempt++) {
      try {
        // All procedure names come from repository constants, while all values are bound.
        const bound = Object.keys(params)
          .map((key) => `@${key}=@${key}`)
          .join(",");
        return await this.request(params).query(
          settings + ` EXEC ${name} ${bound};`,
        );
      } catch (error) {
        const detail = error as { number?: number; message?: string };
        if (
          attempt >= 2 ||
          !(
            detail.number === 1205 ||
            /deadlock victim|BOOKING_BUSY/i.test(detail.message ?? "")
          )
        )
          throw error;
        await new Promise((resolve) =>
          setTimeout(
            resolve,
            45 * (attempt + 1) + Math.floor(Math.random() * 35),
          ),
        );
      }
    }
  }
  close() {
    return this.pool.close();
  }
}
