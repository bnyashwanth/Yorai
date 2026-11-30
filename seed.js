// seed.js
const dummyHoldings = [
  {
    name: "RELIANCE",
    qty: 10,
    avg: 2450.50,
    price: 2950.20,
    net: "+20.39%",
    day: "+1.25%",
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    name: "TCS",
    qty: 5,
    avg: 3200.00,
    price: 3420.10,
    net: "+6.88%",
    day: "-0.45%",
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    name: "INFY",
    qty: 15,
    avg: 1650.25,
    price: 1450.75,
    net: "-12.09%",
    day: "-1.10%",
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    name: "HDFCBANK",
    qty: 25,
    avg: 1380.00,
    price: 1450.75,
    net: "+5.13%",
    day: "+0.82%",
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

async function main() {
  const seed = await import("./scripts/seedHelpers.mjs");

  try {
    const db = await seed.connectSeedDatabase();
    const { user, account } = await seed.ensureDevelopmentAccount(db);
    const collection = db.collection("holdings");

    await seed.prepareSeedCollection(
      collection,
      account._id,
      process.argv.includes("--reset"),
      "holdings"
    );

    await collection.insertMany(
      dummyHoldings.map((holding) => ({
        ...holding,
        userId: user._id,
        accountId: account._id,
      }))
    );
    console.log("Seeded holdings for the development account.");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Holding seed failed.");
    process.exitCode = 1;
  } finally {
    await seed.disconnectSeedDatabase();
  }
}

main();
