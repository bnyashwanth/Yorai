"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectToDatabase } from "@/lib/mongodb";
import Fund from "@/models/Fund";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

type AuthActionState = { error?: string } | null;

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return secret;
}

export async function signupAction(
  _state: AuthActionState,
  formData: FormData
) {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  try {
    await connectToDatabase();

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return { error: "Email is already in use." };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email,
      password: hashedPassword,
    });
    await Fund.create({
  userId: newUser._id,
  availableMargin: 150000.5,
  usedMargin: 0,
  availableCash: 150000.5,
  openingBalance: 150000.5,
  payin: 0,
});

    const token = jwt.sign(
      {
        userId: newUser._id.toString(),
        email: newUser.email,
      },
      getJwtSecret(),
      {
        expiresIn: "7d",
      }
    );

    const cookieStore = await cookies();

    cookieStore.set("yorai_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  } catch (error) {
    console.error("Signup DB Error:", error);

    return {
      error: "Database error: Could not create your account.",
    };
  }

  redirect("/dashboard");
}

export async function loginAction(
  _state: AuthActionState,
  formData: FormData
) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  try {
    await connectToDatabase();

    const user = await User.findOne({ email });

    if (!user) {
      return { error: "Invalid email or password." };
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return { error: "Invalid email or password." };
    }

    const token = jwt.sign(
      {
        userId: user._id.toString(),
        email: user.email,
      },
      getJwtSecret(),
      {
        expiresIn: "7d",
      }
    );

    const cookieStore = await cookies();

    cookieStore.set("yorai_session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  } catch (error) {
    console.error("Login DB Error:", error);

    return {
      error: "Database error: Could not log you in.",
    };
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  const cookieStore = await cookies();

  cookieStore.delete("yorai_session");

  redirect("/login");
}