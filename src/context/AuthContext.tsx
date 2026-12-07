import React, { createContext, useContext, useEffect, useState } from "react";
import { AuthUser, UserRole } from "../types";
import { apiRequest, setAuthToken } from "../services/api";

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  selectedPatientId: number | null;
  setSelectedPatientId: (id: number | null) => void;
  accessibilityMode: boolean;
  setAccessibilityMode: (v: boolean) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  voiceReminders: boolean;
  setVoiceReminders: (v: boolean) => void;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
    ageGroup?: string;
    patientType?: string;
  }) => Promise<AuthUser>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [selectedPatientId, setSelectedPatientId] = useState<number | null>(null);
  const [accessibilityMode, setAccessibilityMode] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [voiceReminders, setVoiceReminders] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle("a11y-root", accessibilityMode);
  }, [accessibilityMode]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>(
      "/api/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }
    );
    setAuthToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setSelectedPatientId(res.user.patientId ?? null);
    return res.user;
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
    ageGroup?: string;
    patientType?: string;
  }) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
    setAuthToken(res.token);
    setToken(res.token);
    setUser(res.user);
    setSelectedPatientId(res.user.patientId ?? null);
    return res.user;
  };

  const logout = () => {
    setAuthToken(null);
    setToken(null);
    setUser(null);
    setSelectedPatientId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        selectedPatientId,
        setSelectedPatientId,
        accessibilityMode,
        setAccessibilityMode,
        highContrast,
        setHighContrast,
        voiceReminders,
        setVoiceReminders,
        login,
        register,
        logout,
      }}
    >
      <div
        className={`${accessibilityMode ? "a11y-mode" : ""} ${
          highContrast ? "a11y-high-contrast" : ""
        }`}
      >
        {children}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
