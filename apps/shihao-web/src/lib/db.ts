import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { shihaoPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.shihaoPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.shihaoPrisma = prisma;
}
