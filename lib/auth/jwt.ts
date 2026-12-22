/**
 * Reads (never verifies) the access token's payload. The API puts the user in
 * the `user` claim (BE src/auth/token-user.ts); the server checks the signature.
 */
export type TokenUser = {
  user_id: string;
  fullname: string;
  username: string;
  email: string;
  tier?: string;
  role?: string;
  theme?: string | null;
};

type Payload = { user?: TokenUser; sub?: string; exp?: number };

function base64UrlDecode(input: string): string {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  // UTF-8 safe (names can hold non-ASCII letters) without TextDecoder,
  // which older Hermes builds lack.
  let escaped = "";
  for (let i = 0; i < binary.length; i++) {
    escaped += "%" + binary.charCodeAt(i).toString(16).padStart(2, "0");
  }
  return decodeURIComponent(escaped);
}

export function readPayload(token: string): Payload | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    return JSON.parse(base64UrlDecode(part)) as Payload;
  } catch {
    return null;
  }
}

export function readUser(token: string): TokenUser | null {
  const user = readPayload(token)?.user;
  return user && typeof user.user_id === "string" ? user : null;
}
