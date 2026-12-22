import { Link } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { AuthShell, WakeHint } from "@/components/AuthShell";
import { AppText, Button, Field } from "@/components/ui";
import { useSlowFlag } from "@/hooks/useSlowFlag";
import { errorMessage } from "@/lib/api/errors";
import { useSession } from "@/lib/auth/session";

/** Same rules as the API (BE src/common/api-contract.ts limits/patterns). */
function validate(v: { fullname: string; username: string; email: string; password: string }) {
  const errors: Partial<Record<keyof typeof v, string>> = {};
  const name = v.fullname.trim();
  if (name.length < 3 || name.length > 50) errors.fullname = "Use 3 to 50 characters.";
  if (!/^[A-Za-z0-9_]{3,20}$/.test(v.username))
    errors.username = "3 to 20 letters, numbers or _.";
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) errors.email = "Enter a valid email.";
  if (v.password.length < 6 || v.password.length > 20 || !/[0-9]/.test(v.password))
    errors.password = "6 to 20 characters, with at least one number.";
  return errors;
}

export default function SignUpScreen() {
  const signUp = useSession((s) => s.signUp);
  const [form, setForm] = useState({ fullname: "", username: "", email: "", password: "" });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slow = useSlowFlag(busy);
  const errors = validate(form);
  const show = (k: keyof typeof form) => (touched ? errors[k] : null);

  const set = (k: keyof typeof form) => (text: string) =>
    setForm((f) => ({ ...f, [k]: text }));

  async function submit() {
    setTouched(true);
    if (Object.keys(errors).length > 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      await signUp({
        fullname: form.fullname.trim(),
        username: form.username,
        email: form.email.trim(),
        password: form.password,
      });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Free. Your tasks sync with the web app.">
      <View style={{ gap: 14 }}>
        <Field label="Full name" value={form.fullname} onChangeText={set("fullname")}
          autoComplete="name" textContentType="name" error={show("fullname")} />
        <Field label="Username" value={form.username} onChangeText={set("username")}
          autoCapitalize="none" autoCorrect={false} autoComplete="username-new"
          textContentType="username" error={show("username")} />
        <Field label="Email" value={form.email} onChangeText={set("email")}
          autoCapitalize="none" keyboardType="email-address" autoComplete="email"
          textContentType="emailAddress" error={show("email")} />
        <Field label="Password" value={form.password} onChangeText={set("password")}
          secureTextEntry autoComplete="new-password" textContentType="newPassword"
          error={show("password")} onSubmitEditing={submit} />
        {error ? <AppText tone="danger">{error}</AppText> : null}
        <Button label="Create account" onPress={submit} loading={busy} />
        <WakeHint show={slow} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
        <AppText tone="muted">Have an account?</AppText>
        <Link href="/login" replace>
          <AppText tone="accent" bold>Sign in</AppText>
        </Link>
      </View>
    </AuthShell>
  );
}
