import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from "react-native";

export const C = { blue: "#1F3A93", bg: "#EEF1F6", card: "#FFFFFF", ink: "#14213D", mute: "#5B6478", line: "#DDE2EC", ok: "#1E8E5A", bad: "#C0392B", wait: "#B7791F", yellow: "#FFC21A" };

export function Screen({ children, refreshing, onRefresh, bg = C.bg }: { children: ReactNode; refreshing?: boolean; onRefresh?: () => void; bg?: string }) {
  return <ScrollView style={{ backgroundColor: bg }} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
    refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}>{children}</ScrollView>;
}
export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[s.card, style]}>{children}</View>;
export const H = ({ children }: { children: ReactNode }) => <Text style={s.h} accessibilityRole="header">{children}</Text>;
export const T = ({ children, mute, bold }: { children: ReactNode; mute?: boolean; bold?: boolean }) => <Text style={[s.t, mute && s.mute, bold && { fontWeight: "700" }]}>{children}</Text>;

export function Row({ title, sub, right, onPress, tone }: { title: string; sub?: string | null; right?: ReactNode; onPress?: () => void; tone?: "ok" | "bad" | "wait" }) {
  const body = (<>
    {tone && <View style={[s.dot, { backgroundColor: C[tone] }]} />}
    <View style={{ flex: 1 }}><Text style={s.rowT}>{title}</Text>{!!sub && <Text style={s.mute}>{sub}</Text>}</View>
    {right}
  </>);
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>{body}</Pressable> : <View style={s.row}>{body}</View>;
}

export function Btn({ label, onPress, kind = "blue", busy, small, disabled }: { label: string; onPress: () => void; kind?: "blue" | "plain" | "danger" | "yellow"; busy?: boolean; small?: boolean; disabled?: boolean }) {
  const bg = { blue: C.blue, plain: "#E4E8F1", danger: C.bad, yellow: C.yellow }[kind];
  const fg = kind === "plain" || kind === "yellow" ? C.ink : "#fff";
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSm, { backgroundColor: bg, opacity: pressed || disabled ? 0.6 : 1 }]}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={[s.btnT, small && { fontSize: 14 }, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Field({ label, ...p }: TextInputProps & { label: string }) {
  return <View style={{ gap: 4 }}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor="#98A0B3" style={[s.input, p.multiline && { minHeight: 72, textAlignVertical: "top" }]} {...p} /></View>;
}

export function Choice<V extends string>({ value, options, onChange }: { value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{options.map(([v, l]) => (
    <Pressable key={v} accessibilityRole="radio" accessibilityState={{ selected: v === value }} onPress={() => onChange(v)} style={[s.chip, v === value && { backgroundColor: C.blue, borderColor: C.blue }]}>
      <Text style={{ color: v === value ? "#fff" : C.ink, fontWeight: "600" }}>{l}</Text></Pressable>))}</View>;
}

export const Chip = ({ label, tone }: { label: string; tone?: "ok" | "bad" | "wait" }) => <View style={[s.chip, tone && { borderColor: C[tone] }]}><Text style={{ color: tone ? C[tone] : C.mute, fontWeight: "600", fontSize: 13 }}>{label}</Text></View>;
export const Empty = ({ children }: { children: ReactNode }) => <Text style={[s.mute, { textAlign: "center", padding: 16 }]}>{children}</Text>;
export const Err = ({ error }: { error: unknown }) => error ? <Text style={s.err} accessibilityRole="alert">{error instanceof Error ? error.message : String(error)}</Text> : null;
export const Loading = () => <ActivityIndicator style={{ margin: 24 }} color={C.blue} />;

export const s = StyleSheet.create({
  page: { padding: 16, gap: 12, paddingBottom: 48 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, gap: 10 },
  h: { fontSize: 18, fontWeight: "700", color: C.ink },
  t: { fontSize: 16, color: C.ink },
  mute: { fontSize: 14, color: C.mute },
  row: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: C.card, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 14, minHeight: 56 },
  rowT: { fontSize: 16, fontWeight: "600", color: C.ink },
  dot: { width: 10, height: 10, borderRadius: 5 },
  btn: { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 18, alignItems: "center", justifyContent: "center", minHeight: 48 },
  btnSm: { paddingVertical: 8, paddingHorizontal: 12, minHeight: 40, borderRadius: 10 },
  btnT: { fontSize: 16, fontWeight: "700" },
  label: { fontSize: 14, fontWeight: "600", color: C.mute },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16, color: C.ink, backgroundColor: "#fff" },
  chip: { borderWidth: 1, borderColor: C.line, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6, alignSelf: "flex-start" },
  err: { color: C.bad, fontWeight: "600" },
});
