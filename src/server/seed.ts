import { prisma } from "./db";

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60 * 1000);
}

export async function seed(options?: { ifEmpty?: boolean }) {
  if (options?.ifEmpty) {
    const count = await prisma.customer.count();
    if (count > 0) {
      console.log("Database already has customers; skipping seed.");
      return { seeded: false as const };
    }
  }

  await prisma.$transaction([
    prisma.washAssistEvent.deleteMany(),
    prisma.ticket.deleteMany(),
    prisma.ledgerEntry.deleteMany(),
    prisma.voucher.deleteMany(),
    prisma.annualSaveUsage.deleteMany(),
    prisma.retentionSession.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.staffMember.deleteMany(),
  ]);

  const [carlos, maya, luis] = await Promise.all([
    prisma.staffMember.create({ data: { name: "Carlos", role: "Lead Associate" } }),
    prisma.staffMember.create({ data: { name: "Maya", role: "Bay Attendant" } }),
    prisma.staffMember.create({ data: { name: "Luis", role: "Site Lead" } }),
  ]);

  const jordan = await prisma.customer.create({
    data: {
      slug: "guest-jordan",
      name: "Jordan Hale",
      phone: "",
      plate: "",
      tier: "NEW",
      enrolled: false,
      points: 0,
      membershipStatus: "NONE",
      vehicleMake: "",
      vehicleColor: "",
      isParked: true,
      selectedBay: 1,
      fragranceScent: "Cherry Scent",
    },
  });

  const alex = await prisma.customer.create({
    data: {
      slug: "rewards-alex",
      name: "Alex Rivera",
      phone: "832-555-0148",
      plate: "TX-RWD221",
      tier: "REWARDS",
      enrolled: true,
      points: 340,
      membershipStatus: "NONE",
      referralCode: "WASH-ALEX",
      vehicleMake: "Honda Accord",
      vehicleColor: "Gray",
      isParked: true,
      selectedBay: 3,
      fragranceScent: "New Car Scent",
    },
  });

  const sarah = await prisma.customer.create({
    data: {
      slug: "express-sarah",
      name: "Sarah M.",
      phone: "832-555-0188",
      plate: "TX-WUP8405",
      tier: "EXPRESS",
      enrolled: true,
      points: 1420,
      membershipStatus: "ACTIVE",
      planName: "Ultimate WashUp",
      planPriceCents: 3999,
      singleWashPriceCents: 2500,
      monthlyWashes: 4,
      referralCode: "WASH-SARAH",
      vehicleMake: "Toyota Camry",
      vehicleColor: "White",
      isParked: true,
      selectedBay: 7,
      fragranceScent: "Cherry Scent",
    },
  });

  await prisma.ledgerEntry.createMany({
    data: [
      { customerId: sarah.id, labelKey: "ledger.renewalBonus", points: 400, createdAt: hoursAgo(49) },
      {
        customerId: sarah.id,
        labelKey: "ledger.detail",
        labelParams: JSON.stringify({ service: "hand-dry", amount: "12", mult: "2" }),
        points: 240,
        createdAt: hoursAgo(121),
      },
      { customerId: sarah.id, labelKey: "ledger.dailyVisit", points: 25, createdAt: hoursAgo(123) },
      {
        customerId: sarah.id,
        labelKey: "ledger.referralNamed",
        labelParams: JSON.stringify({ name: "Marco R." }),
        points: 250,
        createdAt: hoursAgo(15 * 24),
      },
      {
        customerId: alex.id,
        labelKey: "ledger.singleWash",
        labelParams: JSON.stringify({ amount: "20" }),
        points: 200,
        createdAt: hoursAgo(3 * 24 + 2),
      },
      { customerId: alex.id, labelKey: "ledger.signup", points: 100, createdAt: hoursAgo(14 * 24) },
      { customerId: alex.id, labelKey: "ledger.freeSplash", points: 40, createdAt: hoursAgo(14 * 24 + 3) },
    ],
  });

  await prisma.voucher.create({
    data: {
      customerId: sarah.id,
      titleKey: "voucher.airBottle",
      code: "WUP-AIR92",
      createdAt: hoursAgo(10 * 24),
    },
  });

  await prisma.ticket.create({
    data: {
      publicId: "T-104",
      kind: "detail",
      titleKey: "ticket.detail",
      titleParams: JSON.stringify({ service: "rims" }),
      priceLabel: "$15.00",
      paid: true,
      locationKey: "bay",
      locationParams: JSON.stringify({ bay: "4" }),
      customerId: sarah.id,
      customerLabel: "Sarah M. (Express 2x · TX-WUP8405)",
      status: "IN_PROGRESS",
      assigneeId: carlos.id,
      createdAt: minutesAgo(2),
    },
  });

  await prisma.washAssistEvent.create({
    data: {
      type: "sync",
      customerId: sarah.id,
      message: "WashAssist sync ready: portalv3.wash.me/washup linked for membership billing.",
      createdAt: hoursAgo(1),
    },
  });

  console.log(`Seeded WashUp Express (${jordan.slug}, ${alex.slug}, ${sarah.slug}; staff ${carlos.name}, ${maya.name}, ${luis.name}).`);
  return { seeded: true as const };
}
