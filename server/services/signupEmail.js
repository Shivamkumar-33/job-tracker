import {
  randomInt,
  randomUUID,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import jwt from "jsonwebtoken";
import { fail } from "../middleware/errors.js";

const SIGNUP_AUDIENCE = "signup";
const CODE_EXPIRY = "10m";
const EMAIL_TIMEOUT = 10_000;

function codeDigest(email, code, nonce) {
  return createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify([SIGNUP_AUDIENCE, email, code, nonce]))
    .digest("hex");
}

export async function sendSignupCode(email) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.SIGNUP_EMAIL_FROM;

  if (!apiKey || !from) {
    fail(502, "Email delivery unavailable.");
  }

  const code = randomInt(10_000_000, 100_000_000).toString();
  const nonce = randomUUID();

  const challenge = jwt.sign(
    {
      email,
      nonce,
      proof: codeDigest(email, code, nonce),
    },
    process.env.JWT_SECRET,
    {
      audience: SIGNUP_AUDIENCE,
      expiresIn: CODE_EXPIRY,
      algorithm: "HS256",
    },
  );

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(EMAIL_TIMEOUT),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Your Shortlist signup code",
        text: `Enter ${code} to finish signing up. This code expires in ten minutes. If you did not request it, ignore this email.`,
      }),
    });

    if (!response.ok) {
      throw new Error(`Email provider returned ${response.status}`);
    }
  } catch (error) {
    console.error("Signup email delivery failed:", error.name);
    fail(502, "Email delivery unavailable.");
  }

  return challenge;
}

export function verifySignupCode({ email, challenge, code }) {
  try {
    const payload = jwt.verify(challenge, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      audience: SIGNUP_AUDIENCE,
    });

    if (
      payload.email === email &&
      typeof payload.nonce === "string" &&
      typeof payload.proof === "string"
    ) {
      const actual = Buffer.from(payload.proof, "hex");
      const expected = Buffer.from(
        codeDigest(email, code, payload.nonce),
        "hex",
      );

      if (
        actual.length === expected.length &&
        timingSafeEqual(actual, expected)
      ) {
        return;
      }
    }
  } catch {
    // Invalid and expired challenges share the same response.
  }

  fail(400, "Request a new code or check the code you entered.");
}