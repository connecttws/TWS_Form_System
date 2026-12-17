import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  pgPool?: Pool;
  dbUrl?: string;
};

export function extractSchemaFromUrl(connectionString: string): string {
  try {
    const parsed = new URL(connectionString);
    return parsed.searchParams.get("schema") || "tws_forms";
  } catch {
    return "tws_forms";
  }
}

function getOrCreatePrismaClient(): PrismaClient {
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/tws_forms?schema=tws_forms";

  if (globalForPrisma.prisma && globalForPrisma.dbUrl === connectionString) {
    return globalForPrisma.prisma;
  }

  if (globalForPrisma.pgPool) {
    void globalForPrisma.pgPool.end().catch(() => {});
  }

  const schema = extractSchemaFromUrl(connectionString);
  const pool = new Pool({
    connectionString,
    max: 10,
  });

  const adapter = new PrismaPg(pool, { schema });
  const client = new PrismaClient({ adapter });

  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.pgPool = pool;
    globalForPrisma.prisma = client;
    globalForPrisma.dbUrl = connectionString;
  }

  return client;
}

export const prisma: PrismaClient = getOrCreatePrismaClient();
