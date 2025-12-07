import { Stack } from "expo-router";
import { AuthProvider } from '../src/contexts/AuthContext';
import { GestureHandlerRootView } from "react-native-gesture-handler";

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <Stack
          screenOptions={{
            animation: 'none', // Disable slide animations
            headerShown: false, // Hide default header
          }}
        />
      </AuthProvider>
    </GestureHandlerRootView>
  );
}
