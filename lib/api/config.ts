/**
 * API base, ending in /api like the web app's NEXT_PUBLIC_API_URL.
 * Set EXPO_PUBLIC_API_URL in .env to point at a local backend
 * (e.g. http://192.168.1.20:8000/api from a phone on the same Wi-Fi).
 */
const DEFAULT_API_URL = "https://get-it-done-be.onrender.com/api";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_API_URL).replace(
  /\/+$/,
  "",
);
