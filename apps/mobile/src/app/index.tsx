import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack } from "expo-router";
import { ROLES, can, inr, today, type Role } from "@site/shared";
import { tr, type Locale } from "@site/i18n";

// shortcut: placeholder home that proves the shared packages run on the phone; replaced by sign-in + real Home in week 1.
export default function Home() {
  const [locale, setLocale] = useState<Locale>("te");
  const t = tr(locale);
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Stack.Screen options={{ title: "Site Diary" }} />
      <View style={s.card}>
        <Text style={s.h}>{t("Today")} · {today()}</Text>
        <Text style={s.m}>{t("Workers on site")} · {t("Daily updates")} · {t("Problems")}</Text>
        <Pressable accessibilityRole="button" style={s.btn} onPress={() => setLocale(locale === "te" ? "en" : "te")}>
          <Text style={s.btnText}>{locale === "te" ? "English" : "తెలుగు"}</Text>
        </Pressable>
      </View>
      <View style={s.card}>
        <Text style={s.h}>{t("Money")}</Text>
        {(Object.keys(ROLES) as Role[]).map((r) => (
          <Text key={r} style={s.m}>{ROLES[r]}: {can({ role: r, hideMoney: r !== "owner" && r !== "family" }, "money") ? inr(117000) : t("Money is hidden for your role")}</Text>
        ))}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, gap: 12, backgroundColor: "#EEF1F6", flexGrow: 1 },
  card: { backgroundColor: "#fff", borderRadius: 18, padding: 16, gap: 6 },
  h: { fontSize: 18, fontWeight: "700", color: "#14213D" },
  m: { fontSize: 15, color: "#5B6478" },
  btn: { marginTop: 8, alignSelf: "flex-start", backgroundColor: "#FFC21A", borderRadius: 99, paddingHorizontal: 16, paddingVertical: 8 },
  btnText: { fontWeight: "700", color: "#14213D" },
});
