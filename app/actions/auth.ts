"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectToDatabase } from "@/lib/mongodb";
import {
  assertJwtSecretConfigured,
  ensureActiveAccountForUser,
  MissingJwtSecretError,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from "@/lib/auth/session";
import User from "@/models/User";

type AuthActionState = { error?: string } | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

function logAuthFailure(action: string, error: unknown) {
  if (error instanceof MissingJwtSecretError) {
    console.error(error.message);
    return;
  }

  console.error(`${action} failed.`);
}

async function setSessionCookie(token: string) {
  const cookieStore = await cookies();

  cookieStore.set("yorai_session", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function signupAction(
  _state: AuthActionState,
  formData: FormData
) {
  const name = readFormString(formData, "name").trim();
  const email = readFormString(formData, "email").trim().toLowerCase();
  const password = readFormString(formData, "password");

  if (!name) {
    return { error: "Name is required." };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { error: "Enter a valid email address." };
  }

  if (password.length < 8) {
    return { error: "Password must be at least 8 characters long." };
  }

  try {
    assertJwtSecretConfigured();
    await connectToDatabase();

    const existingUser = await User.findOne({ email }).select("_id");

    if (existingUser) {
      return { error: "Email is already in use." };
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const newUser = await User.create({ name, email, password: hashedPassword });

    try {
      await ensureActiveAccountForUser(newUser._id);
    } catch (error) {
      await User.deleteOne({ _id: newUser._id });
      throw error;
    }

    await setSessionCookie(signSessionToken(newUser._id.toString()));
  } catch (error) {
    logAuthFailure("Signup", error);

    if (isDuplicateKeyError(error)) {
      return { error: "Email is already in use." };
    }

    return { error: "Unable to create your account right now." };
  }

  redirect("/dashboard");
}

export async function loginAction(
  _state: AuthActionState,
  formData: FormData
) {
  const email = readFormString(formData, "email").trim().toLowerCase();
  const password = readFormString(formData, "password");

  if (!EMAIL_PATTERN.test(email) || !password) {
    return { error: "Enter a valid email address and password." };
  }

  try {
    assertJwtSecretConfigured();
    await connectToDatabase();

    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return { error: "Invalid email or password." };
    }

    await ensureActiveAccountForUser(user._id);
    await setSessionCookie(signSessionToken(user._id.toString()));
  } catch (error) {
    logAuthFailure("Login", error);
    return { error: "Unable to log in right now." };
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete("yorai_session");
  redirect("/login");
}
