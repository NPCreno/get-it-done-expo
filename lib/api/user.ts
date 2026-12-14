import { api } from "@/lib/api/client";
import type { AppTheme, ThemeMode } from "@/theme/tokens";

export type Profile = {
  user_id: string;
  fullname: string;
  username: string;
  email: string;
  theme: string | null;
  appTheme: string | null;
};

export function getProfile(userId: string) {
  return api<Profile>("GET", `/user/get/${encodeURIComponent(userId)}`);
}

/** RD-1a: theme = mode, appTheme = family. Saved as preferences on the account. */
export function saveAppearance(userId: string, body: { theme?: ThemeMode; appTheme?: AppTheme }) {
  return api<Profile>("PATCH", `/user/update/${encodeURIComponent(userId)}`, body);
}
