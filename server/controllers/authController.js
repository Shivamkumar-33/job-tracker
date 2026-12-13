import { cookieName, cookieOptions, setSession } from "../middleware/auth.js";
import { send } from "../middleware/errors.js";
import { authenticateAccount, registerAccount } from "../services/accounts.js";

export async function register(req, res) {
  const user = await registerAccount(req.validated.body);
  setSession(res, user.id);
  return send(res, user, 201);
}

export async function login(req, res) {
  const user = await authenticateAccount(req.validated.body);
  setSession(res, user.id);
  return send(res, user);
}

export function logout(req, res) {
  res.clearCookie(cookieName, cookieOptions);
  return send(res, null);
}

export function me(req, res) {
  return send(res, req.user);
}
