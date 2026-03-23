import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from "expo-router";
import { ChevronLeft, Sparkles } from "lucide-react-native";
import { API_URL } from "../src/services/api";
import { useAuth } from "../src/contexts/AuthContext";

type AiSettingResponse = { ai_enabled: boolean };

export default function GeneralSettingsScreen() {
  const router = useRouter();
  const { token } = useAuth();

  const [aiEnabled, setAiEnabled] = useState(false);
  const [isLoadingAiSetting, setIsLoadingAiSetting] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        if (!token) return;

        const res = await fetch(`${API_URL}/user/settings/ai-expiration`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) throw new Error(`GET failed: ${res.status}`);

        const data: AiSettingResponse = await res.json();
        setAiEnabled(Boolean(data.ai_enabled));
      } catch (e) {
        console.warn("[Settings] load failed", e);
      } finally {
        setIsLoadingAiSetting(false);
      }
    })();
  }, [token]);

  const onToggle = async (val: boolean) => {
    try {
      if (!token) throw new Error("No token");

      setAiEnabled(val);

      const res = await fetch(`${API_URL}/user/settings/ai-expiration`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ enabled: val }),
      });

      if (!res.ok) throw new Error(`PUT failed: ${res.status}`);

      const data: AiSettingResponse = await res.json();
      setAiEnabled(Boolean(data.ai_enabled));
    } catch (e) {
      console.warn("[Settings] update failed", e);
      Alert.alert("Update failed", "Couldn’t save. Try again.");
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <ChevronLeft size={24} color="#111827" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>General</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Preferences</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.iconBubble}>
              <Sparkles size={20} color="#059669" />
            </View>

            <View style={styles.textBlock}>
              <Text style={styles.title}>AI expiration suggestions</Text>
              <Text style={styles.subtitle}>
                Automatically recommend an expiration date when adding items.
              </Text>
            </View>

            {isLoadingAiSetting ? (
              <ActivityIndicator />
            ) : (
              <Switch value={aiEnabled} onValueChange={onToggle} />
            )}
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F9FAFB" },
  header: {
    height: 56,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  content: { padding: 16 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 10,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#D1FAE5",
    alignItems: "center",
    justifyContent: "center",
  },
  textBlock: { flex: 1 },
  title: { fontSize: 15, fontWeight: "700", color: "#111827" },
  subtitle: { fontSize: 13, color: "#6B7280", marginTop: 2, lineHeight: 18 },
});
