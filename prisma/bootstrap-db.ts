import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";

try {
  process.loadEnvFile?.(".env");
} catch {
  // Ignore if .env is missing
}

const connectionString =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/tws_forms?schema=public";

function extractSchema(url: string): string {
  try {
    return new URL(url).searchParams.get("schema") || "public";
  } catch {
    return "public";
  }
}

async function main() {
  const schema = extractSchema(connectionString);
  const sqlPath = path.join(process.cwd(), "prisma", "init_schema.sql");
  const rawSql = readFileSync(sqlPath, "utf8").replace(/^\uFEFF/, "").trim();

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    const check = await client.query<{ tbl: string | null }>(
      `SELECT to_regclass($1) AS tbl`,
      [`"${schema}".form_templates`]
    );

    if (check.rows[0]?.tbl) {
      console.log(`Schema "${schema}" already initialized (${check.rows[0].tbl}).`);
      return;
    }

    await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
    await client.query("BEGIN");
    await client.query(`SET LOCAL search_path TO "${schema}", public`);
    await client.query(rawSql);
    await client.query("COMMIT");

    console.log(`Initialized schema "${schema}" successfully.`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Bootstrap DB failed:", err);
  process.exit(1);
});
