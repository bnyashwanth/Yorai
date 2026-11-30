async function main() {
  const dotenv = await import("dotenv");
  dotenv.config({ path: ".env.local" });

  const url = process.env.MONGODB_URI;

  if (!url) {
    throw new Error("MONGODB_URI is not configured in .env.local");
  }

  const readline = await import("node:readline");
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question) =>
    new Promise((resolve) => {
      rl.question(question, resolve);
    });

  const { MongoClient } = await import("mongodb");

  const client = new MongoClient(url);

  try {
    const email = (await ask("Enter user email: ")).trim();

    if (!email) {
      throw new Error("Email cannot be empty.");
    }

    const amountInput = (await ask("Enter fund amount: ")).trim();
    const amount = Number(amountInput);

    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error("Please enter a valid non-negative amount.");
    }

    await client.connect();

    const db = client.db();
    console.log("\n🔍 Finding user...");

    const user = await db.collection("users").findOne({
      email: email.toLowerCase(),
    });

    if (!user) {
      throw new Error(`No user found with email: ${email}`);
    }

    console.log(`✅ User found: ${user.name}`);

    const now = new Date();

    await db.collection("funds").updateOne(
      { userId: user._id },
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
          createdAt: now,
        },
      },
      { upsert: true }
    );

    console.log(
      `\n💰 Successfully funded ${user.email} with ₹${amount.toLocaleString(
        "en-IN",
        {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }
      )}`
    );

    console.log("✅ Fund is linked to this user only.");
  } catch (error) {
    console.error("\n❌ Error:", error.message);
  } finally {
    rl.close();
    await client.close();
  }
}

main();
