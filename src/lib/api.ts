import axios, { AxiosError } from "axios";
import { clearAuthSession } from "./authSession";

const resolveToken = () => {
  const directToken = localStorage.getItem("token") || localStorage.getItem("accessToken");
  if (directToken) {
    return directToken;
  }

  const rawUser = localStorage.getItem("user");
  if (!rawUser) {
    return null;
  }

  try {
    const parsedUser = JSON.parse(rawUser) as {
      token?: string;
      accessToken?: string;
    };
    return parsedUser.accessToken || parsedUser.token || null;
  } catch {
    return null;
  }
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000",
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
  timeout: 120000,
});

api.interceptors.request.use((config) => {
  const token = resolveToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const statusCode = error.response?.status;
    const requestUrl = error.config?.url ?? "";
    const isLoginRequest = /(auth\/store\/(login|user\/storelist)|dc\/login)$/.test(requestUrl);

    if (statusCode === 401) {
      clearAuthSession();

      if (!isLoginRequest) {
        const currentPath = window.location.pathname;
        const nextPath = currentPath.startsWith("/dc") ? "/dc" : "/";

        if (currentPath !== nextPath) {
          window.location.replace(nextPath);
        }
      }
    }

    return Promise.reject(error.response?.data ?? error);
  },
);

export default api;