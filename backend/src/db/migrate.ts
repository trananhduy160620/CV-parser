import "dotenv/config";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connect } from "./client.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is not set");

const { db, pool } = connect(databaseUrl);
try {
    await migrate(db, {
        migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)),
    });
    console.log("Migrations applied");
} finally {
    await pool.end();
}
