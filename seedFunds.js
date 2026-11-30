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

    const amountInput = (await rl.question("Enter fund amount: ")).trim();
    const amount = Number(amountInput);

    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error("Please enter a valid non-negative amount.");
    }

    const { user, account } = await seed.ensureDevelopmentAccount(db, email);
    const now = new Date();

    await db.collection("funds").updateOne(
      { accountId: account._id },
      {
        $set: {
          availableMargin: amount,
          usedMargin: 0,
          availableCash: amount,
          openingBalance: amount,
          payin: 0,
          updatedAt: now,
        },
        $setOnInsert: {
          userId: user._id,
          accountId: account._id,
          createdAt: now,
        },
      },
      { upsert: true }
    );

    console.log(
      `Fund balance updated for the development account: ₹${amount.toLocaleString(
        "en-IN",
        { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      )}`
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
