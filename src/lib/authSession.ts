type AuthUser = {
  id?: number | string;
  name?: string;
  email?: string;
  token?: string;
  accessToken?: string;
  user_details?: {
    firstname?: string;
    lastname?: string;
    image?: string;
  };
  [key: string]: unknown;
};

const AUTH_USER_KEY = "user";
const AUTH_TOKEN_KEY = "token";
const AUTH_ACCESS_TOKEN_KEY = "accessToken";

const safeParse = (value: string) => {
  try {
    return JSON.parse(value) as AuthUser;
  } catch {
    return null;
  }
};

export const getStoredUser = () => {
  const raw = localStorage.getItem(AUTH_USER_KEY);
  if (!raw) return null;
  return safeParse(raw);
};

export const getStoredToken = () => {
  const user = getStoredUser();
  return (
    localStorage.getItem(AUTH_TOKEN_KEY) ||
    localStorage.getItem(AUTH_ACCESS_TOKEN_KEY) ||
    user?.token ||
    user?.accessToken ||
    null
  );
};

export const isUserLoggedIn = () => {
  const token = getStoredToken();
  const user = getStoredUser();
  return Boolean(token && user);
};

export const setAuthSession = ({
  token,
  accessToken,
  user,
}: {
  token?: string;
  accessToken?: string;
  user: Record<string, unknown>;
}) => {
  if (token) {
    localStorage.setItem(AUTH_TOKEN_KEY, String(token));
  }

  if (accessToken) {
    localStorage.setItem(AUTH_ACCESS_TOKEN_KEY, String(accessToken));
  }

  const mergedUser: AuthUser = {
    ...(user && typeof user === "object" ? user : {}),
    ...(token ? { token } : {}),
    ...(accessToken ? { accessToken } : {}),
  };

  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(mergedUser));
};

export const clearAuthSession = () => {
  localStorage.removeItem(AUTH_USER_KEY);
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_ACCESS_TOKEN_KEY);
};
