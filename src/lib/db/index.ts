import "server-only";
import mysql from "mysql2/promise";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "./schema";
let pool: mysql.Pool | undefined;
let database: MySql2Database<typeof schema> | undefined;
function getPool() {
  if (pool) return pool;
  const url = process.env.MYSQL_URL;
  const common = { connectionLimit: Number(process.env.DB_POOL_SIZE ?? 5), timezone: "Z", decimalNumbers: false, enableKeepAlive: true, keepAliveInitialDelay: 0 };
  if (url) pool = mysql.createPool(url + (url.includes("?") ? "&" : "?") + "connectionLimit=" + common.connectionLimit + "&timezone=Z");
  else {
    const { MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD, MYSQLDATABASE } = process.env;
    if (!MYSQLHOST || !MYSQLUSER || MYSQLPASSWORD === undefined || !MYSQLDATABASE) throw new Error("MySQL environment is incomplete. Configure MYSQL_URL or MYSQLHOST, MYSQLUSER, MYSQLPASSWORD, and MYSQLDATABASE.");
    pool = mysql.createPool({ host: MYSQLHOST, port: Number(MYSQLPORT ?? 3306), user: MYSQLUSER, password: MYSQLPASSWORD, database: MYSQLDATABASE, ...common });
  }
  return pool;
}
export function getDb() { return database ??= drizzle(getPool(), { schema, mode: "default" }); }
export async function closeDb() { if (pool) await pool.end(); pool = undefined; database = undefined; }