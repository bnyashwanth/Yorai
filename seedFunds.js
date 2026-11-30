async function main() {
  const seed = await import("./scripts/seedHelpers.mjs");
  const readline = await import("node:readline/promises");
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const db = await seed.connectSeedDatabase();
    const email = (await rl.question("Enter development user email: "))
      .trim()
      .toLowerCase();

    if (!email) {
      throw new Error("Email cannot be empty.");
    }

    const { user, account } = await seed.ensureDevelopmentAccount(db, email);
    const fund = await db.collection("funds").findOne({ accountId: account._id });
    if (!fund) {
      throw new Error("The development account has no Fund record.");
    }

    const openingDeposit = await db.collection("ledgerentries").findOne({
      accountId: account._id,
      type: "DEPOSIT",
      referenceType: "FUND",
      referenceId: fund._id,
      description: "Initial simulated account cash",
    });

    console.log(
      openingDeposit
        ? `Verified the existing simulated Fund for ${user.email}; its opening ledger entry is present.`
        : `Verified the existing simulated Fund for ${user.email}. Legacy Funds without an opening ledger entry were left unchanged.`
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Fund seed failed.");
    process.exitCode = 1;
  } finally {
    rl.close();
    await seed.disconnectSeedDatabase();
  }
}

main();
