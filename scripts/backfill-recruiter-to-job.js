// Node script (CommonJS). Run with: node ./scripts/backfill-recruiter-to-job.js
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Backfilling recruiterEmail from Organization to Job (if Job has no recruiterEmail)...');
  const orgs = await prisma.organization.findMany({ where: { recruiterEmail: { not: null } } });

  for (const org of orgs) {
    const email = org.recruiterEmail;
    if (!email) continue;
    const updated = await prisma.job.updateMany({
      where: { organizationId: org.id, recruiterEmail: null },
      data: { recruiterEmail: email },
    });
    console.log(`Org ${org.id} -> updated ${updated.count} jobs`);
  }

  console.log('Done');
}

main().catch(e => {
  console.error(e);
  process.exit(1);
}).finally(async () => {
  await prisma.$disconnect();
});