import { prisma } from "../src/server/db";
import { seed } from "../src/server/seed";

seed({ ifEmpty: process.argv.includes("--if-empty") })
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
