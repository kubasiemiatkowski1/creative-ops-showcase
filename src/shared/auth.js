'use strict';

/**
 * Every callable function starts with the same check: a signed-in user with a
 * verified email on an allowed domain. Domains come from config, not code.
 */

class AuthError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function allowedDomains() {
  return (process.env.ALLOWED_DOMAINS || 'example.com')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

function requireAllowedUser(request, domains = allowedDomains()) {
  const token = request && request.auth && request.auth.token;
  if (!token) throw new AuthError('unauthenticated', 'Sign in first.');
  const email = String(token.email || '').toLowerCase();
  if (!token.email_verified) throw new AuthError('permission-denied', 'Email not verified.');
  const domain = email.split('@')[1];
  if (!domains.includes(domain)) throw new AuthError('permission-denied', 'Not allowed.');
  return { uid: request.auth.uid, email };
}

/** Wrap a handler so it cannot run without the check. */
function callable(handler) {
  return async (request) => {
    const user = requireAllowedUser(request);
    return handler(request.data || {}, { user });
  };
}

module.exports = { requireAllowedUser, callable, AuthError };
