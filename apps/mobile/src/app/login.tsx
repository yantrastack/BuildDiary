import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { tr } from "@site/i18n";
import { useSession } from "../lib/session";
import { defaultServer } from "../lib/api";
import { Btn, C, Card, Err, Field, Screen } from "../ui";

export default function Login() {
  const { signIn } = useSession();
  const [server, setServer] = useState(defaultServer());
  const [id, setId] = useState(""), [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState<unknown>(null);
  const [showServer, setShowServer] = useState(!defaultServer());
  const t = tr("te");
  async function go() {
    setBusy(true); setErr(null);
    try { await signIn(server.trim(), id.trim(), pw); } catch (e) { setErr(e); } finally { setBusy(false); }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.blue }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Screen bg={C.blue}>
          <View style={{ paddingVertical: 32, gap: 6 }}>
            <Text style={{ color: "#fff", fontSize: 30, fontWeight: "800" }}>BuildDiary</Text>
            <Text style={{ color: "#DDE6FF", fontSize: 16 }}>{t("Sign in")} · Sign in</Text>
          </View>
          <Card>
            <Field label="Phone or email" value={id} onChangeText={setId} autoCapitalize="none" autoComplete="username" keyboardType="email-address" textContentType="username" />
            <Field label="PIN or password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={go} />
            {showServer ? <Field label="Server address" value={server} onChangeText={setServer} autoCapitalize="none" keyboardType="url" placeholder="https://your-app.vercel.app" />
              : <Text style={{ color: C.mute }} onPress={() => setShowServer(true)}>Server: {server} (change)</Text>}
            <Err error={err} />
            <Btn label="Sign in" onPress={go} busy={busy} disabled={!id || !pw || !server} />
          </Card>
        </Screen>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
