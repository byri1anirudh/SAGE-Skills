import AsyncStorage from "@react-native-async-storage/async-storage";
import { STORAGE_KEY, emptyOffline, normalizeOffline, type OfflineState } from "./offlineLogic";

export * from "./offlineLogic";

export async function loadOffline(): Promise<OfflineState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyOffline();
    return normalizeOffline(JSON.parse(raw) as OfflineState);
  } catch {
    return emptyOffline();
  }
}

export async function saveOffline(state: OfflineState) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
