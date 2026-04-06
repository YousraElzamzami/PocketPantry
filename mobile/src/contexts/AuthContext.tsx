import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface User {
  user_id: number;
  username: string;
  email: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  setUser: (user: User | null, token?: string | null) => void;
  logout: () => Promise<void>;
  isLoading: boolean;
  hasSeenWelcome: boolean;
  setHasSeenWelcome: (seen: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasSeenWelcome, setHasSeenWelcomeState] = useState(false);

  // Load user from storage on mount
  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const userJson = await AsyncStorage.getItem('user');
      const storedToken = await AsyncStorage.getItem('userToken');
      const welcomeSeen = await AsyncStorage.getItem('hasSeenWelcome');
      if (userJson) {
        setUserState(JSON.parse(userJson));
      }
      if (storedToken) {
        setTokenState(storedToken);
      }
      if (welcomeSeen === 'true') {
        setHasSeenWelcomeState(true);
      }
    } catch (error) {
      console.error('Error loading user:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const setUser = async (user: User | null, token?: string | null) => {
    try {
      if (user) {
        await AsyncStorage.setItem('user', JSON.stringify(user));
      } else {
        await AsyncStorage.removeItem('user');
      }
      
      if (token !== undefined) {
        if (token) {
          await AsyncStorage.setItem('userToken', token);
          setTokenState(token);
        } else {
          await AsyncStorage.removeItem('userToken');
          setTokenState(null);
        }
      }
      
      setUserState(user);
    } catch (error) {
      console.error('Error saving user:', error);
    }
  };

  const setHasSeenWelcome = async (seen: boolean) => {
    try {
      await AsyncStorage.setItem('hasSeenWelcome', seen.toString());
      setHasSeenWelcomeState(seen);
    } catch (error) {
      console.error('Error saving welcome flag:', error);
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('user');
      await AsyncStorage.removeItem('userToken');
      await AsyncStorage.removeItem('hasSeenWelcome');
      setUserState(null);
      setTokenState(null);
      setHasSeenWelcomeState(false);
    } catch (error) {
      console.error('Error logging out:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, setUser, logout, isLoading, hasSeenWelcome, setHasSeenWelcome }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}