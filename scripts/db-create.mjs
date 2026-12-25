import nextEnv from "@next/env";
import mysql from "mysql2/promise";

nextEnv.loadEnvConfig(process.cwd());

async function createDatabase() {
  let options;
  let databaseName = process.env.MYSQLDATABASE;
  if (process.env.MYSQL_URL) {
    const url = new URL(process.env.MYSQL_URL);
    options = {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
    };
    databaseName ||= decodeURIComponent(url.pathname.replace(/^\//, ""));
  } else {
    const { MYSQLHOST, MYSQLPORT, MYSQLUSER, MYSQLPASSWORD } = process.env;
    if (!MYSQLHOST || !MYSQLUSER || MYSQLPASSWORD === undefined) {
      throw new Error("Set MYSQL_URL or MYSQLHOST, MYSQLPORT, MYSQLUSER, and MYSQLPASSWORD in .env.");
    }
    options = { host: MYSQLHOST, port: Number(MYSQLPORT || 3306), user: MYSQLUSER, password: MYSQLPASSWORD };
  }
  if (!databaseName || !/^[A-Za-z0-9_]{1,64}$/.test(databaseName)) {
    throw new Error("Set MYSQLDATABASE to a valid MySQL database name, such as atmosx.");
  }
  const connection = await mysql.createConnection(options);
  try {
    const quote = String.fromCharCode(96);
    await connection.query("CREATE DATABASE IF NOT EXISTS " + quote + databaseName + quote + " CHARACTER SET utf8mb4");
    console.log("MySQL database " + databaseName + " is ready.");
  } finally {
    await connection.end();
  }
}

createDatabase().catch(() => {
  console.error("Could not create the MySQL database. Check that MySQL is running and the configured account has CREATE DATABASE permission.");
  process.exitCode = 1;
});
