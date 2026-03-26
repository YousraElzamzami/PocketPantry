import { Redirect } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';

export default function Index() {
  const { user, isLoading, hasSeenWelcome } = useAuth();

  if (isLoading) {
    return null;
  }

  // Always show welcome screen first if user hasn't seen it
  if (!hasSeenWelcome) {
    return <Redirect href="/welcome" />;
  }

  // If user has seen welcome and is logged in, go to home
  if (user) {
    return <Redirect href="/home" />;
  }

  // If user has seen welcome but not logged in, go to login
  return <Redirect href="/login" />;
}