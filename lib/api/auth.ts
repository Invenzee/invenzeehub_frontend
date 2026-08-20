import { apiFetch, setAccessToken } from "../api";
import type { AuthSession, User } from "../types";

export async function login(email: string, password: string) {
  const res = await apiFetch<AuthSession>("/auth/login", {
    method: "POST",
    skipAuth: true,
    skipRefresh: true,
    body: JSON.stringify({ email, password }),
  });

  setAccessToken(res.data.accessToken);
  return res.data;
}

export async function requestCode(email: string, purpose: "login" | "reset" = "login") {
  const res = await apiFetch<{ cooldownSeconds?: number }>("/auth/request-code", {
    method: "POST",
    skipAuth: true,
    skipRefresh: true,
    body: JSON.stringify({ email, purpose }),
  });
  return res.data;
}

export async function verifyCode(email: string, code: string) {
  const res = await apiFetch<AuthSession>("/auth/verify-code", {
    method: "POST",
    skipAuth: true,
    skipRefresh: true,
    body: JSON.stringify({ email, code }),
  });

  setAccessToken(res.data.accessToken);
  return res.data;
}

export async function setPassword(password: string, confirmPassword: string) {
  const res = await apiFetch<User>("/auth/set-password", {
    method: "POST",
    body: JSON.stringify({ password, confirmPassword }),
  });
  return res.data;
}

export async function logout() {
  try {
    await apiFetch<null>("/auth/logout", { method: "POST" });
  } finally {
    setAccessToken(null);
  }
}

export async function getMe() {
  const res = await apiFetch<User>("/auth/me");
  return res.data;
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  const res = await apiFetch<null>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
  });
  return res.data;
}

export async function resetPassword(
  email: string,
  code: string,
  password: string,
  confirmPassword: string
) {
  const res = await apiFetch<null>("/auth/reset-password", {
    method: "POST",
    skipAuth: true,
    skipRefresh: true,
    body: JSON.stringify({ email, code, password, confirmPassword }),
  });
  return res.data;
}
