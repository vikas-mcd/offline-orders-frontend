import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import api from "../../lib/api";
import Label from "../form/Label";
import Input from "../form/input/InputField";
import Select from "../form/Select";
import Button from "../ui/button/Button";
import Alert from "../ui/alert/Alert";
import {
  getHomeRouteForRole,
  setAuthSession,
} from "../../lib/authSession";

type StoreOption = {
  value: string;
  label: string;
};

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

const normalizeStoreOptions = (payload: unknown): StoreOption[] => {
  const source = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { stores?: unknown }).stores)
      ? (payload as { stores: unknown[] }).stores
    : payload && typeof payload === "object" && Array.isArray((payload as { storecodes?: unknown }).storecodes)
      ? (payload as { storecodes: unknown[] }).storecodes
    : payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : [];

  return source
    .map((item) => {
      if (typeof item === "string" || typeof item === "number") {
        const value = String(item).trim();
        return value
          ? {
            value,
            label: value,
          }
          : null;
      }

      if (!item || typeof item !== "object") {
        return null;
      }

      const store = item as Record<string, unknown>;
      const value = String(
        store.storecode ??
        store.storeCode ??
        store.code ??
        store.store_code ??
        "",
      ).trim();

      if (!value) {
        return null;
      }

      const labelSource =
        store.storename ??
        store.storeName ??
        store.name ??
        store.store_name ??
        value;

      const normalizedLabel = String(labelSource).trim();

      return {
        value,
        label: normalizedLabel
          ? `${value} - ${normalizedLabel}`
          : value,
      };
    })
    .filter((item): item is StoreOption => Boolean(item));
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
    (data.id || data.username || data.name ? data : null)
  ) as Record<string, unknown> | null;

  return { data, token, user };
};

export default function SignInForm() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [selectedStore, setSelectedStore] = useState("");
  const [storeOptions, setStoreOptions] = useState<StoreOption[]>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      setStoreOptions([]);
      setSelectedStore("");
      setLoadingStores(false);
      setError(null);
      return;
    }

    let cancelled = false;

    const timeoutId = window.setTimeout(async () => {
      setLoadingStores(true);
      setError(null);

      try {
        const response = await api.post("/auth/store/user/storelist", {
          username: trimmedUsername,
        });

        if (cancelled) {
          return;
        }

        const options = normalizeStoreOptions(response.data);
        setStoreOptions(options);
        setSelectedStore((current) => (options.some((item) => item.value === current) ? current : ""));

        if (!options.length) {
          setError("No stores found for this username.");
        }
      } catch (requestError) {
        if (!cancelled) {
          setStoreOptions([]);
          setSelectedStore("");
          setError(resolveErrorMessage(requestError, "Unable to load stores."));
        }
      } finally {
        if (!cancelled) {
          setLoadingStores(false);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [username]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedUsername = username.trim();

    if (!trimmedUsername || !password.trim() || !selectedStore) {
      setError("Username, password, and store are required.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await api.post("auth/store/login", {
        username: trimmedUsername,
        password,
        storecode: selectedStore,
      });

      const { data, token, user } = resolveLoginResponse(response.data);
      const selectedStoreOption = storeOptions.find((store) => store.value === selectedStore);

      setAuthSession({
        token,
        accessToken: (data.access_token as string | undefined) || (data.accessToken as string | undefined),
        user: {
          ...(user ?? {}),
          id: String(
            (user?.id as string | number | undefined) ??
            (data.userid as string | number | undefined) ??
            trimmedUsername,
          ),
          name: String(
            (user?.emp_name as string | undefined) ??
            (data.emp_name as string | undefined) ??
            (user?.name as string | undefined) ??
            (user?.username as string | undefined) ??
            trimmedUsername,
          ),
          email: String((user?.email as string | undefined) ?? `${trimmedUsername}@placeholder.local`),
          username: trimmedUsername,
          userid: String((data.userid as string | number | undefined) ?? trimmedUsername),
          emp_code: String((data.emp_code as string | number | undefined) ?? trimmedUsername),
          emp_name: String(
            (data.emp_name as string | undefined) ??
            (user?.emp_name as string | undefined) ??
            trimmedUsername,
          ),
          role: "restaurant",
          userType: "Store User",
          storeId: selectedStore,
          storeCode: String(
            (data.store_code as string | undefined) ??
            (user?.store_code as string | undefined) ??
            selectedStore,
          ),
          store_code: String(
            (data.store_code as string | undefined) ??
            (user?.store_code as string | undefined) ??
            selectedStore,
          ),
          storeName: String(
            (data.store_name as string | undefined) ??
            (user?.store_name as string | undefined) ??
            selectedStoreOption?.label.split(" - ").slice(1).join(" - ") ??
            selectedStore,
          ),
          store_name: String(
            (data.store_name as string | undefined) ??
            (user?.store_name as string | undefined) ??
            selectedStoreOption?.label.split(" - ").slice(1).join(" - ") ??
            selectedStore,
          ),
          type: String((data.type as string | undefined) ?? "store_user"),
        },
      });

      navigate(getHomeRouteForRole("restaurant"), { replace: true });
    } catch (requestError) {
      setError(resolveErrorMessage(requestError, "Store login failed."));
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
              Restaurant Login
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Sign in with your account and choose a store.
            </p>
          </div>
          <div>
            <form onSubmit={handleSubmit}>
              <div className="space-y-6">
                <div>
                  <Label>
                    Username <span className="text-error-500">*</span>{" "}
                  </Label>
                  <Input
                    placeholder="Enter username"
                    value={username}
                    onChange={(event) => {
                      setUsername(event.target.value);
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
                <div>
                  <Label>
                    Store <span className="text-error-500">*</span>{" "}
                  </Label>
                  <Select
                    options={storeOptions}
                    placeholder={loadingStores ? "Loading stores..." : "Select store"}
                    defaultValue={selectedStore}
                    disabled={loadingStores || !storeOptions.length}
                    onChange={(value) => {
                      setSelectedStore(value);
                      setError(null);
                    }}
                  />
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    {loadingStores
                      ? "Loading stores for the entered username..."
                      : storeOptions.length
                        ? "Select one of the stores returned for this username."
                        : "Enter username to load stores."}
                  </p>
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
                  <Button className="w-full" size="sm" disabled={submitting || loadingStores}>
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
