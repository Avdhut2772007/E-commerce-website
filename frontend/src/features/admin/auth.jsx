
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

const AuthContext = createContext(null);

async function readError(response, fallback) {
  const data = await response.json();
  return new Error(data.detail || data.message || fallback);
}

export async function getAdminProfile() {
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    method: "GET",
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw await readError(response, "Unable to fetch admin profile.");
  }

  const data = await response.json();
  return data.user || data;
}

export async function loginAdmin(credentials) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    throw await readError(response, "Login failed.");
  }

  const data = await response.json();
  if (!data.user) {
    throw new Error("Login response did not include a user.");
  }

  return data.user;
}

export async function logoutAdmin() {
  const response = await fetch(`${API_BASE_URL}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok && response.status !== 401) {
    throw await readError(response, "Unable to log out.");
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
    const profile = await loginAdmin(credentials);
    setUser(profile);
    setSessionError(null);
    return profile;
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
