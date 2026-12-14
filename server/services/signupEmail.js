import {
  randomInt,
  randomUUID,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import jwt from "jsonwebtoken";
import { fail } from "../middleware/errors.js";

function codeDigest(email, code, nonce) {
  return createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify(["signup", email, code, nonce]))
    .digest("hex");
}

export async function sendSignupCode(email) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.SIGNUP_EMAIL_FROM;
  if (!key || !from) fail(502, "Email delivery unavailable.");
  const code = randomInt(10000000, 100000000).toString();
  const nonce = randomUUID();
  const challenge = jwt.sign(
    { email, nonce, proof: codeDigest(email, code, nonce) },
    process.env.JWT_SECRET,
    { audience: "signup", expiresIn: "10m", algorithm: "HS256" },
  );
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: globalThis.AbortSignal.timeout(10000),
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Your Shortlist signup code",
      text: `Enter ${code} to finish signing up. This code expires in ten minutes. If you did not request it, ignore this email.`,
    }),
  });
  if (!response.ok) fail(502, "Email delivery unavailable.");
  return challenge;
}

export function verifySignupCode({ email, challenge, code }) {
  try {
    const claim = jwt.verify(challenge, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      audience: "signup",
    });
    if (
      claim.email === email &&
      timingSafeEqual(
        Buffer.from(claim.proof),
        Buffer.from(codeDigest(email, code, claim.nonce)),
      )
    )
      return;
  } catch {
    // Invalid and expired challenges share the same public response.
  }
  fail(400, "Request a new code or check the code you entered.");
}
