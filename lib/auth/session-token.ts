import "server-only";

import jwt from "jsonwebtoken";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SessionClaims = {
  userId: string;
  iat: number;
  exp: number;
};

export class MissingJwtSecretError extends Error {
  constructor() {
    super("JWT_SECRET must be configured before Yorai can issue or verify sessions.");
    this.name = "MissingJwtSecretError";
  }
}

export function assertJwtSecretConfigured(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret?.trim()) {
    throw new MissingJwtSecretError();
  }

  return secret;
}

export function signSessionToken(userId: string): string {
  if (!/^[a-f\d]{24}$/i.test(userId)) {
    throw new Error("A valid user ID is required to issue a session.");
  }

  return jwt.sign({ userId }, assertJwtSecretConfigured(), {
    algorithm: "HS256",
    expiresIn: SESSION_MAX_AGE_SECONDS,
  });
}

export function verifySessionToken(token: string): SessionClaims | null {
  const secret = assertJwtSecretConfigured();

  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });

    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof payload.userId !== "string" ||
      !/^[a-f\d]{24}$/i.test(payload.userId) ||
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}
