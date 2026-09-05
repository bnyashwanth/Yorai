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
  // 1. Verify that the request comes from an authenticated user
  const session = await requireAuth();

  const { symbol, qty, price, mode } = formData;
  const totalCost = qty * price;

  try {
    await connectToDatabase();

    console.log("Authenticated trade request:", {
      userId: session.userId,
      email: session.email,
    });

    // 2. Fetch current wallet balance
    // NOTE: This is still global for now.
    // User ownership will be added in Phase 3.
    const fund = await Fund.findOne({});

    if (!fund && mode === "BUY") {
      return { error: "Wallet infrastructure not initialized." };
    }

    // 3. Validate funds if buying
    if (mode === "BUY" && fund && fund.availableMargin < totalCost) {
      // Create a rejected order document for history
      await Order.create({
        name: symbol,
        qty,
        price,
        mode,
        status: "REJECTED",
      });

      revalidatePath("/dashboard/orders");

      return { error: "Insufficient margin available." };
    }

    // 4. Update Balance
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

    // 5. Create Successful Order Document
    await Order.create({
      name: symbol,
      qty,
      price,
      mode,
      status: "COMPLETED",
    });

    // 6. Update open Positions
    // NOTE: Position ownership will be added in Phase 3.
    const existingPosition = await Position.findOne({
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
        });
      } else {
        await existingPosition.save();
      }
    } else if (mode === "BUY") {
      await Position.create({
        product: "MIS",
        name: symbol,
        qty,
        avg: price,
        price: price,
        net: "0.00%",
        day: "0.00%",
        isLoss: false,
      });
    }

    // 7. Revalidate affected dashboard pages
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