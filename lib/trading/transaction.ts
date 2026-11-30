import "server-only";

import mongoose, { type ClientSession } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";

type TransactionCallback<T> = (session?: ClientSession) => Promise<T>;

let standaloneWarningLogged = false;

function getErrorProperty(error: unknown, key: "code" | "codeName" | "message"): unknown {
  if (typeof error !== "object" || error === null || !(key in error)) {
    return undefined;
  }

  return (error as Record<string, unknown>)[key];
}

function isStandaloneTransactionError(error: unknown, depth = 0): boolean {
  if (depth > 4 || typeof error !== "object" || error === null) {
    return false;
  }

  const code = getErrorProperty(error, "code");
  const codeName = getErrorProperty(error, "codeName");
  const message = getErrorProperty(error, "message");

  if (
    code === 20 ||
    codeName === "IllegalOperation" ||
    (typeof message === "string" &&
      /transaction numbers are only allowed on a replica set member or mongos/i.test(
        message
      ))
  ) {
    return true;
  }

  return "cause" in error && isStandaloneTransactionError(error.cause, depth + 1);
}

export async function runInTransaction<T>(
  callback: TransactionCallback<T>
): Promise<T> {
  await connectToDatabase();
  const session = await mongoose.startSession();

  try {
    try {
      const result = await session.withTransaction(() => callback(session));
      return result as T;
    } catch (error) {
      if (!isStandaloneTransactionError(error)) {
        throw error;
      }

      if (process.env.NODE_ENV === "production") {
        throw new Error("MongoDB transactions are required for financial writes.", {
          cause: error,
        });
      }

      if (!standaloneWarningLogged) {
        console.warn(
          "MongoDB is running without replica-set transactions; Yorai is using the non-atomic development fallback."
        );
        standaloneWarningLogged = true;
      }

      return await callback(undefined);
    }
  } finally {
    await session.endSession();
  }
}
