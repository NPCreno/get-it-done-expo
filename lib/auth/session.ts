import * as SecureStore from "expo-secure-store";
import { create } from "zustand";
import { API_URL } from "@/lib/api/config";
import { ApiError, toApiError } from "@/lib/api/errors";
import { readUser, type TokenUser } from "@/lib/auth/jwt";
import {
  toAppTheme,
  toThemeMode,
  type AppTheme,
  type ThemeMode,
} from "@/theme/tokens";

/**
 * Session: tokens in SecureStore (Keychain / Keystore), the user read from the
 * access token. Refresh tokens rotate on every use (BE auth.service.ts), so the
 * new pair is always saved before anything else runs.
 */

const KEY_ACCESS = "gid.access";
const KEY_REFRESH = "gid.refresh";
const KEY_APPEARANCE = "gid.appearance";

/** Cold Render instances can take ~50 s to wake. */
export const REQUEST_TIMEOUT_MS = 70_000;

type Status = "loading" | "signedOut" | "signedIn";

type TokenPair = {
  access_token: string;
  refresh_token: string;
};

type Appearance = { appTheme: AppTheme; mode: ThemeMode };

type SessionState = {
  status: Status;
  user: TokenUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  appearance: Appearance;
  hydrate: () => Promise<void>;
  signIn: (identifier: string, password: string) => Promise<void>;
  signUp: (input: {
    fullname: string;
    username: string;
    email: string;
    password: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  /** Returns the new access token, or null when the session is over. */
  refresh: () => Promise<string | null>;
  setAppearance: (appearance: Partial<Appearance>) => void;
};

async function post<T>(path: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw await toApiError(res);
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function saveTokens(pair: TokenPair) {
  await SecureStore.setItemAsync(KEY_ACCESS, pair.access_token);
  await SecureStore.setItemAsync(KEY_REFRESH, pair.refresh_token);
}

async function clearTokens() {
  await SecureStore.deleteItemAsync(KEY_ACCESS);
  await SecureStore.deleteItemAsync(KEY_REFRESH);
}

const DEFAULT_APPEARANCE: Appearance = { appTheme: "classic", mode: "system" };

let refreshInFlight: Promise<string | null> | null = null;

export const useSession = create<SessionState>()((set, get) => ({
  status: "loading",
  user: null,
  accessToken: null,
  refreshToken: null,
  appearance: DEFAULT_APPEARANCE,

  hydrate: async () => {
    const [access, refresh, appearanceRaw] = await Promise.all([
      SecureStore.getItemAsync(KEY_ACCESS),
      SecureStore.getItemAsync(KEY_REFRESH),
      SecureStore.getItemAsync(KEY_APPEARANCE),
    ]);
    let appearance = DEFAULT_APPEARANCE;
    if (appearanceRaw) {
      try {
        const parsed = JSON.parse(appearanceRaw) as Partial<Appearance>;
        appearance = {
          appTheme: toAppTheme(parsed.appTheme),
          mode: toThemeMode(parsed.mode),
        };
      } catch {
        // Ignore a bad saved value.
      }
    }
    const user = access ? readUser(access) : null;
    if (access && refresh && user) {
      set({
        status: "signedIn",
        user,
        accessToken: access,
        refreshToken: refresh,
        appearance,
      });
    } else {
      set({ status: "signedOut", appearance });
    }
  },

  signIn: async (identifier, password) => {
    const trimmed = identifier.trim();
    const isEmail = trimmed.includes("@");
    const res = await post<{
      data: TokenPair & {
        appearance?: { theme: string | null; appTheme: string | null };
      };
    }>(
      isEmail ? "/user/loginEmail" : "/user/loginUsername",
      isEmail
        ? { email: trimmed, password, rememberMe: true }
        : { username: trimmed, password, rememberMe: true },
    );
    const pair = res.data;
    const user = readUser(pair.access_token);
    if (!user) throw new ApiError(500, "Sign-in answer was not readable.");
    await saveTokens(pair);
    set({
      status: "signedIn",
      user,
      accessToken: pair.access_token,
      refreshToken: pair.refresh_token,
    });
    // The account's theme wins over the phone's last one (web does the same).
    if (pair.appearance) {
      get().setAppearance({
        appTheme: toAppTheme(pair.appearance.appTheme),
        mode: toThemeMode(pair.appearance.theme),
      });
    }
  },

  signUp: async (input) => {
    await post("/user/create", input);
    await get().signIn(input.email, input.password);
  },

  signOut: async () => {
    const refreshToken = get().refreshToken;
    set({
      status: "signedOut",
      user: null,
      accessToken: null,
      refreshToken: null,
    });
    await clearTokens();
    if (refreshToken) {
      // Revoke on the server; signing out on the phone never waits for it.
      post("/auth/logout", { refreshToken }).catch(() => undefined);
    }
  },

  refresh: () => {
    if (refreshInFlight) return refreshInFlight;
    const refreshToken = get().refreshToken;
    if (!refreshToken) return Promise.resolve(null);
    refreshInFlight = (async () => {
      try {
        const res = await post<{ data: TokenPair }>("/auth/refresh", {
          refreshToken,
        });
        const user = readUser(res.data.access_token);
        await saveTokens(res.data);
        set({
          accessToken: res.data.access_token,
          refreshToken: res.data.refresh_token,
          user: user ?? get().user,
        });
        return res.data.access_token;
      } catch (error) {
        // 401 = refresh token expired, revoked or reused: the session is over.
        // Anything else (offline, timeout) keeps the session for a later try.
        if (error instanceof ApiError && error.status === 401) {
          await get().signOut();
        }
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
    return refreshInFlight;
  },

  setAppearance: (partial) => {
    const appearance = { ...get().appearance, ...partial };
    set({ appearance });
    SecureStore.setItemAsync(KEY_APPEARANCE, JSON.stringify(appearance)).catch(
      () => undefined,
    );
  },
}));
