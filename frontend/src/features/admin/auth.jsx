
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { API_BASE_URL, apiFetch } from "./api";

const AuthContext = createContext(null);

export { API_BASE_URL };

export async function getAdminProfile() {
  try {
    const data = await apiFetch("/auth/me");
    return data.user || data;
  } catch (error) {
    if (error.status === 401) {
      return null;
    }
    throw error;
  }
}

export async function loginAdmin(credentials) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
  });

  if (!data.user) {
    throw new Error("Login response did not include a user.");
  }

  return data.user;
}

export async function logoutAdmin() {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } catch (error) {
    if (error.status !== 401) {
      throw error;
    }
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState(null);

  useEffect(() => {
    let active = true;

    getAdminProfile()
      .then((profile) => {
        if (active) {
          setUser(profile);
        }
      })
      .catch((error) => {
        if (active) {
          setSessionError(error);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    try {
      const profile = await loginAdmin(credentials);
      setUser(profile);
      setSessionError(null);
      return profile;
    } catch (error) {
      setUser(null);
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutAdmin();
    } finally {
      setUser(null);
      setSessionError(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, loading, sessionError, login, logout }),
    [user, loading, sessionError, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return context;
}
