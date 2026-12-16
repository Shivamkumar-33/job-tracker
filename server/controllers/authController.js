import {
  bearerToken,
  SESSION_COOKIE_NAME,
  sessionUser,
  SESSION_COOKIE_OPTIONS,
  revokeSession,
  createSession,
  setSessionCookie,
} from "../middleware/auth.js";
import { send } from "../middleware/errors.js";
import { authenticateAccount, registerAccount } from "../services/accounts.js";
export async function register(req, res) {
  const { user, token } = await registerAccount(req.validated.body);

  setSessionCookie(res, token);

  return send(res, { user, accessToken: token }, 201);
}

export async function login(req, res) {
  const user = await authenticateAccount(req.validated.body);
  const token = await createSession(user.id);

  setSessionCookie(res, token);

  return send(res, { user, accessToken: token });
}

export async function restore(req, res) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  const user = await sessionUser(token);
  return send(res, { user, accessToken: token });
}

export async function logout(req, res) {
  const tokens = new Set([bearerToken(req), req.cookies?.[SESSION_COOKIE_NAME]]);
  for (const token of tokens) await revokeSession(token);

  res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);

  return send(res, null);
}

export function me(req, res) {
  return send(res, req.user);
}
