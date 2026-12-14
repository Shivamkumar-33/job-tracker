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
  return send(
    res,
    { challenge: await sendSignupCode(req.validated.body.email) },
    202,
  );
}

export async function register(req, res) {
  verifySignupCode(req.validated.body);
  const { user, token } = await registerAccount(req.validated.body);
  setSessionCookie(res, token);
  return send(res, user, 201);
}

export async function login(req, res) {
  const user = await authenticateAccount(req.validated.body);
  setSessionCookie(res, await createSession(user.id));
  return send(res, user);
}

export async function logout(req, res) {
  await revokeSession(req.cookies[cookieName]);
  res.clearCookie(cookieName, cookieOptions);
  return send(res, null);
}

export function me(req, res) {
  return send(res, req.user);
}
