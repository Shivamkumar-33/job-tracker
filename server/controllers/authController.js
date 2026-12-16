import {
  bearerToken,
  SESSION_COOKIE_NAME,
  SESSION_COOKIE_OPTIONS,
  revokeSession,
  createSession,
  renewSession,
} from "../middleware/auth.js";
import { send } from "../middleware/errors.js";
import { authenticateAccount, registerAccount } from "../services/accounts.js";

function issue(res, user, session, status = 200) {
  res.cookie(SESSION_COOKIE_NAME, session.refreshToken, {
    ...SESSION_COOKIE_OPTIONS,
    expires: session.expires,
  });
  return send(res, { user, accessToken: session.accessToken }, status);
}

export async function register(req, res) {
  const { user, session } = await registerAccount(req.validated.body);
  return issue(res, user, session, 201);
}

export async function login(req, res) {
  const user = await authenticateAccount(req.validated.body);
  return issue(res, user, await createSession(user.id));
}

export async function restore(req, res) {
  const session = await renewSession(
    req.cookies[SESSION_COOKIE_NAME],
    req.get("X-Session-Id"),
  );
  return issue(res, session.user, session);
}

export async function logout(req, res) {
  const clearCookie = await revokeSession(
    bearerToken(req),
    req.cookies[SESSION_COOKIE_NAME],
  );
  if (clearCookie) res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
  return send(res, null);
}

export function me(req, res) {
  return send(res, req.user);
}
