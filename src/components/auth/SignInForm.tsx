import { useState } from "react";
import { Link, useNavigate } from "react-router";
import Label from "../form/Label";
import Input from "../form/input/InputField";
import Button from "../ui/button/Button";
import Alert from "../ui/alert/Alert";
import api from "../../lib/api";
import { setAuthSession } from "../../lib/authSession";

const resolveLoginErrorMessage = (error: unknown) => {
  if (!error) {
    return "Login failed. Please try again.";
  }

  if (typeof error === "string") {
    return error;
  }

  if (typeof error === "object") {
    const err = error as {
      message?: unknown;
      error?: unknown;
      errors?: unknown;
      status?: number;
      statusCode?: number;
    };

    if (typeof err.message === "string" && err.message.trim()) {
      return err.message;
    }

    if (typeof err.error === "string" && err.error.trim()) {
      return err.error;
    }

    if (Array.isArray(err.errors)) {
      const firstError = err.errors.find((item) => typeof item === "string");
      if (typeof firstError === "string" && firstError.trim()) {
        return firstError;
      }
    }

    const statusCode = Number(err.status ?? err.statusCode);
    if (statusCode === 401) {
      return "Invalid email or password.";
    }
  }

  return "Login failed. Please try again.";
};

export default function SignInForm() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email.trim() || !password.trim()) {
      setError("Email and password are required.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });

      const payload = response.data as Record<string, unknown>;
      const data = (payload.data && typeof payload.data === "object"
        ? payload.data
        : payload) as Record<string, unknown>;

      const token =
        (data.token as string | undefined) ||
        (data.access_token as string | undefined) ||
        (data.accessToken as string | undefined) ||
        (payload.token as string | undefined) ||
        (payload.access_token as string | undefined) ||
        (payload.accessToken as string | undefined);

      const user = (
        (data.user && typeof data.user === "object" ? data.user : null) ||
        (data.profile && typeof data.profile === "object" ? data.profile : null) ||
        (data.id || data.email ? data : null)
      ) as Record<string, unknown> | null;

      if (!token || !user) {
        setError("Invalid login response.");
        return;
      }

      setAuthSession({
        token,
        accessToken: (data.access_token as string | undefined) || (data.accessToken as string | undefined),
        user,
      });

      navigate("/");
    } catch (err) {
      setError(resolveLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <div className="flex flex-col justify-center flex-1 w-full max-w-md mx-auto">
        <div className="bg-white p-8 shadow-2xl rounded">
          <div className="mb-5 sm:mb-8">
            <h1 className="mb-2 font-semibold text-gray-800 text-title-sm dark:text-white/90 sm:text-title-md">
              Sign In
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Enter your email and password to sign in!
            </p>
          </div>
          <div>
            <form onSubmit={handleSubmit}>
              <div className="space-y-6">
                <div>
                  <Label>
                    Email <span className="text-error-500">*</span>{" "}
                  </Label>
                  <Input
                    placeholder="info@gmail.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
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
                      type={"password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setError(null);
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <Link
                    to="/reset-password"
                    className="text-sm text-brand-500 hover:text-brand-600 dark:text-brand-400"
                  >
                    Forgot password?
                  </Link>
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
                  <Button className="w-full" size="sm" disabled={loading}>
                    {loading ? "Signing in..." : "Sign in"}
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
