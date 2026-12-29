import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="signup" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="login" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen
        name="pair"
        options={{ headerShown: false, animation: 'fade' }}
      />
      <Stack.Screen
        name="waiting"
        options={{ headerShown: false, animation: 'fade' }}
      />
    </Stack>
  );
}