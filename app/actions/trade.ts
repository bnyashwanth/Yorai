"use server";

import { revalidatePath } from "next/cache";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import Fund from "@/models/Fund";
import Position from "@/models/Position";
import { requireAuth } from "@/lib/auth";

export async function placeOrderAction(formData: {
  symbol: string;
  qty: number;
  price: number;
  mode: "BUY" | "SELL";
}) {
  const session = await requireAuth();
  const userId = session.userId;

  const { symbol, qty, price, mode } = formData;
  const totalCost = qty * price;

  try {
    await connectToDatabase();

    // 1. Fetch this user's wallet
    const fund = await Fund.findOne({ userId });

    if (!fund && mode === "BUY") {
      return { error: "Wallet infrastructure not initialized." };
    }

    // 2. Validate funds if buying
    if (mode === "BUY" && fund && fund.availableMargin < totalCost) {
      await Order.create({
        userId,
        name: symbol,
        qty,
        price,
        mode,
        status: "REJECTED",
      });

      revalidatePath("/dashboard/orders");

      return { error: "Insufficient margin available." };
    }

    // 3. Update this user's balance
    if (mode === "BUY") {
      if (!fund) {
        return { error: "Wallet infrastructure not initialized." };
      }

      fund.availableMargin -= totalCost;
      fund.usedMargin += totalCost;
    } else {
      if (fund) {
        fund.availableMargin += totalCost;
        fund.usedMargin -= totalCost;
      }
    }

    if (fund) {
      await fund.save();
    }

    // 4. Create order owned by this user
    await Order.create({
      userId,
      name: symbol,
      qty,
      price,
      mode,
      status: "COMPLETED",
    });

    // 5. Find this user's position for this symbol
    const existingPosition = await Position.findOne({
      userId,
      name: symbol,
    });

    if (existingPosition) {
      if (mode === "BUY") {
        const totalQty = existingPosition.qty + qty;

        const newAvg =
          (existingPosition.avg * existingPosition.qty + totalCost) /
          totalQty;

        existingPosition.qty = totalQty;
        existingPosition.avg = newAvg;
      } else {
        existingPosition.qty -= qty;
      }

      if (existingPosition.qty <= 0) {
        await Position.deleteOne({
          _id: existingPosition._id,
          userId,
        });
      } else {
        await existingPosition.save();
      }
    } else if (mode === "BUY") {
      // 6. Create a new position owned by this user
      await Position.create({
        userId,
        product: "MIS",
        name: symbol,
        qty,
        avg: price,
        price,
        net: "0.00%",
        day: "0.00%",
        isLoss: false,
      });
    }

    // 7. Refresh affected dashboard pages
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/orders");
    revalidatePath("/dashboard/positions");
    revalidatePath("/dashboard/funds");

    return { success: true };
  } catch (error) {
    console.error("Order Execution Failure:", error);

    return {
      error: "Internal execution system failure.",
    };
  }
}