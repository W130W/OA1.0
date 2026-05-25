import axios from "axios";
import { createContext, createElement, useContext, useEffect, useMemo, useState } from "react";

export type UserRole = "admin" | "boss" | "manager" | "hr" | "employee";

export type AuthUser = {
  id: string;
  empNo: string;
  name: string;
  role: UserRole;
  departmentId?: string;
};

const tokenKey = "oa.auth.token";
const cryptoSalt = "oa.salt.v1";
const cryptoPassphrase = "oa.local.token.key.v1";

let cachedToken: string | null = null;
let tokenLoadPromise: Promise<string | null> | null = null;

const authApi = axios.create({
  baseURL: "/",
  timeout: 30000
});

function toBase64(bytes: Uint8Array) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function fromBase64(s: string) {
  const raw = atob(s);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function deriveAesKey() {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(cryptoPassphrase), "PBKDF2", false, [
    "deriveKey"
  ]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: enc.encode(cryptoSalt), iterations: 100_000, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptText(plain: string) {
  const key = await deriveAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = new TextEncoder();
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain))
  );
  const out = new Uint8Array(iv.length + ciphertext.length);
  out.set(iv, 0);
  out.set(ciphertext, iv.length);
  return toBase64(out);
}

async function decryptText(payload: string) {
  const bytes = fromBase64(payload);
  const iv = bytes.slice(0, 12);
  const data = bytes.slice(12);
  const key = await deriveAesKey();
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
  return new TextDecoder().decode(plain);
}

async function loadTokenFromStorage() {
  const raw = localStorage.getItem(tokenKey);
  if (!raw) return null;
  try {
    return await decryptText(raw);
  } catch {
    localStorage.removeItem(tokenKey);
    return null;
  }
}

export async function getAuthToken() {
  if (cachedToken) return cachedToken;
  if (!tokenLoadPromise) tokenLoadPromise = loadTokenFromStorage();
  cachedToken = await tokenLoadPromise;
  tokenLoadPromise = null;
  return cachedToken;
}

export async function setAuthToken(token: string | null) {
  cachedToken = token;
  tokenLoadPromise = null;
  if (!token) {
    localStorage.removeItem(tokenKey);
    return;
  }
  localStorage.setItem(tokenKey, await encryptText(token));
}

type AuthState = {
  loading: boolean;
  user: AuthUser | null;
  login: (credentials: { empNo?: string; mobile?: string; password?: string }) => Promise<void>;
  register: (values: { name: string; mobile: string; idCard: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider(props: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const token = await getAuthToken();
        if (!token) {
          setUser(null);
          return;
        }
        const res = await authApi.get<{ user: AuthUser }>("/api/auth/me", {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUser(res.data.user);
      } catch {
        await setAuthToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const value = useMemo<AuthState>(() => {
    return {
      loading,
      user,
      login: async (credentials) => {
        const res = await authApi.post<{ token: string; user: AuthUser }>("/api/auth/login", credentials);
        await setAuthToken(res.data.token);
        setUser(res.data.user);
      },
      register: async (values) => {
        const res = await authApi.post<{ token: string; user: AuthUser }>("/api/auth/register", values);
        await setAuthToken(res.data.token);
        setUser(res.data.user);
      },
      logout: async () => {
        await setAuthToken(null);
        setUser(null);
      }
    };
  }, [loading, user]);

  return createElement(AuthContext.Provider, { value }, props.children);
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider missing");
  return ctx;
}
