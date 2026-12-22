import { Link } from "expo-router";
import { useRef, useState } from "react";
import { View, type TextInputInstance } from "react-native";
import { AuthShell, WakeHint } from "@/components/AuthShell";
import { AppText, Button, Field } from "@/components/ui";
import { useSlowFlag } from "@/hooks/useSlowFlag";
import { errorMessage } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session";

export default function LoginScreen() {
  const signIn = useSession((s) => s.signIn);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const slow = useSlowFlag(busy);

  const canSubmit = identifier.trim().length > 0 && password.length > 0;

  async function submit() {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(identifier, password);
      // The root stack's guard swaps to the tabs.
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to pick up where you left off.">
      <View style={{ gap: 14 }}>
        <Field
          label="Email or username"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
        />
        {error ? (
          <AppText tone="danger" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <Button label="Sign in" onPress={submit} loading={busy} disabled={!canSubmit} />
        <WakeHint show={slow} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
        <AppText tone="muted">New here?</AppText>
        <Link href="/signUp" replace>
          <AppText tone="accent" bold>
            Create an account
          </AppText>
        </Link>
      </View>
    </AuthShell>
  );
}
