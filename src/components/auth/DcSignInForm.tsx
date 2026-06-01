import { useState } from "react";
import { useNavigate } from "react-router";
import api from "../../lib/api";
import { getHomeRouteForRole, setAuthSession } from "../../lib/authSession";
import Alert from "../ui/alert/Alert";
import Button from "../ui/button/Button";
import Label from "../form/Label";
import Input from "../form/input/InputField";

const resolveErrorMessage = (error: unknown, fallback: string) => {
  if (!error) {
    return fallback;
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object") {
    const value = error as {
      message?: unknown;
      error?: unknown;
      errors?: unknown;
    };

    if (typeof value.message === "string" && value.message.trim()) {
      return value.message;
    }

    if (typeof value.error === "string" && value.error.trim()) {
      return value.error;
    }

    if (Array.isArray(value.errors)) {
      const firstString = value.errors.find((item) => typeof item === "string");
      if (typeof firstString === "string" && firstString.trim()) {
        return firstString;
      }
    }
  }

  return fallback;
};

const resolveLoginResponse = (payload: unknown) => {
  const response = payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};
  const data = response.data && typeof response.data === "object"
    ? (response.data as Record<string, unknown>)
    : response;

  const token =
    (data.token as string | undefined) ||
    (data.access_token as string | undefined) ||
    (data.accessToken as string | undefined) ||
    (response.token as string | undefined) ||
    (response.access_token as string | undefined) ||
    (response.accessToken as string | undefined);

  const user = (
    (data.user && typeof data.user === "object" ? data.user : null) ||
    (data.profile && typeof data.profile === "object" ? data.profile : null) ||
    (data.id || data.userid || data.username || data.name ? data : null)
  ) as Record<string, unknown> | null;

  return { data, token, user };
};

export default function DcSignInForm() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedUserId = userId.trim();

    if (!trimmedUserId || !password.trim()) {
      setError("User ID and password are required.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await api.post("/auth/dc/login", {
        userid: trimmedUserId,
        password,
      });

      const { data, token, user } = resolveLoginResponse(response.data);
      const resolvedUserId = String(
        (data.userid as string | number | undefined) ??
        (user?.userid as string | number | undefined) ??
        (user?.id as string | number | undefined) ??
        trimmedUserId,
      );
      const resolvedName = String(
        (data.name as string | undefined) ??
        (data.emp_name as string | undefined) ??
        (user?.name as string | undefined) ??
        (user?.emp_name as string | undefined) ??
        trimmedUserId,
      );

      setAuthSession({
        token,
        accessToken: (data.access_token as string | undefined) || (data.accessToken as string | undefined),
        user: {
          ...(user ?? {}),
          id: resolvedUserId,
          name: resolvedName,
          email: String(
            (data.email as string | undefined) ??
            (user?.email as string | undefined) ??
            `${trimmedUserId}@placeholder.local`,
          ),
          username: String((user?.username as string | undefined) ?? trimmedUserId),
          userid: resolvedUserId,
          emp_code: String(
            (data.emp_code as string | number | undefined) ??
            (user?.emp_code as string | number | undefined) ??
            resolvedUserId,
          ),
          emp_name: resolvedName,
          role: "dc",
          userType: "DC User",
          type: String((data.type as string | undefined) ?? (user?.type as string | undefined) ?? "dc_user"),
          lastLoginAt: new Date().toISOString(),
        },
      });

      navigate(getHomeRouteForRole("dc"), { replace: true });
    } catch (requestError) {
      setError(resolveErrorMessage(requestError, "DC login failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <div className="flex flex-col justify-center flex-1 w-full max-w-md mx-auto">
        <div className="bg-white p-8 shadow-2xl rounded">
          <div className="mb-5 sm:mb-8">
            <h1 className="mb-2 text-2xl font-semibold text-gray-800 dark:text-white/90 sm:text-3xl">
              DC Login
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Sign in with your DC user ID and password.
            </p>
          </div>
          <div>
            <form onSubmit={handleSubmit}>
              <div className="space-y-6">
                <div>
                  <Label>
                    User ID <span className="text-error-500">*</span>{" "}
                  </Label>
                  <Input
                    placeholder="Enter user ID"
                    value={userId}
                    onChange={(event) => {
                      setUserId(event.target.value);
                      setError(null);
                    }}
                  />
                </div>
                <div>
                  <Label>
                    Password <span className="text-error-500">*</span>{" "}
                  </Label>
                  <div className="relative">
                    <Input
                      type="password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setError(null);
                      }}
                    />
                  </div>
                </div>
                {error ? (
                  <Alert
                    variant="error"
                    title="Sign In Failed"
                    message={error}
                    showLink={false}
                  />
                ) : null}
                <div>
                  <Button className="w-full" size="sm" disabled={submitting}>
                    {submitting ? "Signing in..." : "Submit"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}