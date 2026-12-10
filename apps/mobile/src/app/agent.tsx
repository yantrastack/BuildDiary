import { useState } from "react";
import { KeyboardAvoidingView, Platform, Text } from "react-native";
import { Stack } from "expo-router";
import { api } from "../lib/api";
import { useSession } from "../lib/session";
import { Btn, C, Card, Err, Field, Screen, T } from "../ui";

type Msg = { role: "user" | "assistant"; content: string };

export default function Agent() {
  const { t } = useSession();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState<unknown>(null);
  async function send() {
    const next = [...msgs, { role: "user" as const, content: text.trim() }];
    setMsgs(next); setText(""); setBusy(true); setErr(null);
    try { const r = await api<{ text: string }>("/agent", { method: "POST", body: { messages: next.slice(-12) } }); setMsgs([...next, { role: "assistant", content: r.text }]); }
    catch (e) { setErr(e); } finally { setBusy(false); }
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <Screen>
        <Stack.Screen options={{ title: t("AI helper") }} />
        {!msgs.length && <T mute>Ask about today, money, what to do tomorrow, material rates… in Telugu or English.</T>}
        {msgs.map((m, i) => (
          <Card key={i} style={m.role === "user" ? { backgroundColor: C.blue, alignSelf: "flex-end", maxWidth: "85%" } : { maxWidth: "95%" }}>
            <Text selectable style={{ fontSize: 16, color: m.role === "user" ? "#fff" : C.ink }}>{m.content}</Text>
          </Card>
        ))}
        <Err error={err} />
        <Field label="Message" value={text} onChangeText={setText} multiline />
        <Btn label={busy ? "Thinking…" : "Send"} busy={busy} onPress={send} disabled={!text.trim()} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
