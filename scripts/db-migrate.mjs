import nextEnv from "@next/env";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";

nextEnv.loadEnvConfig(process.cwd());

function getConnectionConfig() {
  if (process.env.MYSQL_URL) return process.env.MYSQL_URL;
  const { MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, MYSQLDATABASE } = process.env;
  if (!MYSQLHOST || !MYSQLUSER || MYSQLPASSWORD === undefined || !MYSQLDATABASE) {
    throw new Error("Set MYSQL_URL or MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, and MYSQLDATABASE in .env.");
  }
  return {
    host: MYSQLHOST,
    port: Number(MYSQLPORT || 3306),
    user: MYSQLUSER,
    password: MYSQLPASSWORD,
    database: MYSQLDATABASE,
  };
}

let connection;
try {
  const config = getConnectionConfig();
  connection = await mysql.createConnection({ ...(typeof config === "string" ? { uri: config } : config), allowPublicKeyRetrieval: true });
  await migrate(drizzle(connection), { migrationsFolder: "./drizzle" });
  console.log("Drizzle migrations applied successfully.");
} catch (error) {
  const cause = error && typeof error === "object" && "cause" in error ? error.cause : error; console.error("Database migration failed:", cause instanceof Error ? cause.message : String(cause)); if (cause && typeof cause === "object" && "code" in cause) console.error("MySQL error code:", cause.code);
  process.exitCode = 1;
} finally {
  if (connection) await connection.end().catch(() => {});
}
