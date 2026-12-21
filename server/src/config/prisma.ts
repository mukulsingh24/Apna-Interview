import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required for the Apna Interview database.");
}

if (!URL.canParse(process.env.DATABASE_URL)) {
  throw new Error("DATABASE_URL must be a valid PostgreSQL URL.");
}
const host = new URL(process.env.DATABASE_URL).hostname;
export const databaseName = host.endsWith(".neon.tech") ? "neon-postgres" : "postgresql";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  enableChannelBinding: true,
  max: 5,
  connectionTimeoutMillis: 15_000,
  idleTimeoutMillis: 10_000,
});
const prisma = new PrismaClient({ adapter });

export default prisma;
