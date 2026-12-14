import { Redirect } from "expo-router";
import { useSession } from "@/lib/auth/session";

/** "/" only routes: Today when signed in, sign-in otherwise. */
export default function Index() {
  const signedIn = useSession((s) => s.status === "signedIn");
  return <Redirect href={signedIn ? "/today" : "/login"} />;
}
