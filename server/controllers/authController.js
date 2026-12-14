import {
  cookieName,
  cookieOptions,
  revokeSession,
  createSession,
  setSessionCookie,
} from "../middleware/auth.js";
import { send } from "../middleware/errors.js";
import { authenticateAccount, registerAccount } from "../services/accounts.js";
import { sendSignupCode, verifySignupCode } from "../services/signupEmail.js";

export async function startRegistration(req, res) {
  const { email } = req.validated.body;
  const challenge = await sendSignupCode(email);

  return send(res, { challenge }, 202);
}

export async function register(req, res) {
  const data = req.validated.body;

  await verifySignupCode(data);

  const { user, token } = await registerAccount(data);

  setSessionCookie(res, token);

  return send(res, user, 201);
}

export async function login(req, res) {
  const user = await authenticateAccount(req.validated.body);
  const token = await createSession(user.id);

  setSessionCookie(res, token);

  return send(res, user);
}

export async function logout(req, res) {
  const token = req.cookies?.[cookieName];

  if (token) {
    await revokeSession(token);
  }

  res.clearCookie(cookieName, cookieOptions);

  return send(res, null);
}

export function me(req, res) {
  return send(res, req.user);
}