"use server";

import { revalidatePath } from "next/cache";
import { connectToDatabase } from "@/lib/mongodb";
import Order from "@/models/Order";
import Fund from "@/models/Fund";
import Position from "@/models/Position";
import {
  AuthenticationError,
  requireAuthenticatedAccount,
} from "@/lib/auth/session";

export async function placeOrderAction(formData: {
  symbol: string;
  qty: number;
  price: number;
  mode: "BUY" | "SELL";
}) {
  let authenticatedAccount;

  try {
    authenticatedAccount = await requireAuthenticatedAccount();
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return { error: "Please sign in with an active account to place orders." };
    }

    return { error: "Unable to verify your account right now." };
  }

  const { userId, accountId } = authenticatedAccount;

  const symbol =
    typeof formData.symbol === "string" ? formData.symbol.trim().toUpperCase() : "";
  const qty = Number(formData.qty);
  const price = Number(formData.price);
  const mode = formData.mode;

  if (!symbol) {
    return { error: "Trading symbol is required." };
  }

  if (mode !== "BUY" && mode !== "SELL") {
    return { error: "Choose a valid order side." };
  }

  if (!Number.isFinite(qty) || qty <= 0) {
    return { error: "Quantity must be greater than zero." };
  }

  if (!Number.isInteger(qty)) {
    return { error: "Quantity must be a whole number." };
  }

  if (!Number.isFinite(price) || price <= 0) {
    return { error: "Price must be greater than zero." };
  }

  const totalCost = qty * price;

  try {
    await connectToDatabase();

    // Resolve financial state only within the authenticated Account.
    const fund = await Fund.findOne({ accountId });

    if (!fund) {
      return { error: "Wallet infrastructure not initialized." };
    }

    // Find an existing position only within the authenticated Account.
    const existingPosition = await Position.findOne({
      accountId,
      name: symbol,
    });

    // 3. BUY validation
    if (mode === "BUY") {
      if (fund.availableMargin < totalCost) {
        await Order.create({
          userId,
          accountId,
          name: symbol,
          qty,
          price,
          mode,
          status: "REJECTED",
        });

        revalidatePath("/dashboard/orders");

        return { error: "Insufficient margin available." };
      }

      // Reserve the required funds
      fund.availableMargin -= totalCost;
      fund.usedMargin += totalCost;

      await fund.save();

      // Update existing position
      if (existingPosition) {
        const totalQty = existingPosition.qty + qty;

        const newAvg =
          (existingPosition.avg * existingPosition.qty + totalCost) /
          totalQty;

        existingPosition.qty = totalQty;
        existingPosition.avg = newAvg;
        existingPosition.price = price;

        await existingPosition.save();
      } else {
        // Create new position
        await Position.create({
          userId,
          accountId,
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

      // Record successful BUY order
      await Order.create({
        userId,
        accountId,
        name: symbol,
        qty,
        price,
        mode,
        status: "COMPLETED",
      });
    }

    // 4. SELL validation
    if (mode === "SELL") {
      // User doesn't own this instrument
      if (!existingPosition) {
        await Order.create({
          userId,
          accountId,
          name: symbol,
          qty,
          price,
          mode,
          status: "REJECTED",
        });

        revalidatePath("/dashboard/orders");

        return {
          error: `You don't have any ${symbol} position to sell.`,
        };
      }

      // User doesn't own enough quantity
      if (qty > existingPosition.qty) {
        await Order.create({
          userId,
          accountId,
          name: symbol,
          qty,
          price,
          mode,
          status: "REJECTED",
        });

        revalidatePath("/dashboard/orders");

        return {
          error: `Insufficient ${symbol} quantity. You own ${existingPosition.qty}.`,
        };
      }

      // Update user's funds
      fund.availableMargin += totalCost;
      fund.usedMargin = Math.max(0, fund.usedMargin - totalCost);

      await fund.save();

      // Reduce position quantity
      existingPosition.qty -= qty;
      existingPosition.price = price;

      if (existingPosition.qty === 0) {
        await Position.deleteOne({
          _id: existingPosition._id,
          accountId,
        });
      } else {
        await existingPosition.save();
      }

      // Record successful SELL order
      await Order.create({
        userId,
        accountId,
        name: symbol,
        qty,
        price,
        mode,
        status: "COMPLETED",
      });
    }

    // 5. Refresh affected dashboard pages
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
