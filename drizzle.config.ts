import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());
import { defineConfig } from "drizzle-kit";
export default defineConfig({ dialect: "mysql", schema: "./src/lib/db/schema.ts", out: "./drizzle", dbCredentials: { url: process.env.MYSQL_URL || "mysql://" + encodeURIComponent(process.env.MYSQLUSER ?? "") + ":" + encodeURIComponent(process.env.MYSQLPASSWORD ?? "") + "@" + (process.env.MYSQLHOST ?? "127.0.0.1") + ":" + (process.env.MYSQLPORT ?? "3306") + "/" + encodeURIComponent(process.env.MYSQLDATABASE ?? "") } });