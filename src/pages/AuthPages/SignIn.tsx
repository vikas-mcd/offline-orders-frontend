import { useEffect, useState } from "react";
import PageMeta from "../../components/common/PageMeta";
import SignInForm from "../../components/auth/SignInForm";
import api from "../../lib/api";
import AuthLayout from "./AuthPageLayout";

const isOrderingAvailable = (payload: unknown) => {
  if (!payload || typeof payload !== "object") {
    return false;
  }

  const response = payload as Record<string, unknown>;
  const data = response.data && typeof response.data === "object"
    ? (response.data as Record<string, unknown>)
    : response;

  return String(data.available ?? response.available ?? "").trim().toLowerCase() === "yes";
};

const resolveAvailabilityError = (error: unknown) => {
  if (!error) {
    return "Unable to check ordering availability.";
  }

  if (typeof error === "string" && error.trim()) {
    return error;
  }

  if (typeof error === "object") {
    const value = error as {
      message?: unknown;
      error?: unknown;
    };

    if (typeof value.message === "string" && value.message.trim()) {
      return value.message;
    }

    if (typeof value.error === "string" && value.error.trim()) {
      return value.error;
    }
  }

  return "Unable to check ordering availability.";
};

function AuthStatusCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col flex-1">
      <div className="flex flex-col justify-center flex-1 w-full max-w-md mx-auto">
        <div className="rounded-3xl bg-white p-8 shadow-2xl ring-1 ring-gray-100 sm:p-10">
          {children}
        </div>
      </div>
    </div>
  );
}

function StatusPanel({
  tone,
  title,
}: {
  tone: "loading" | "error";
  title: string;
  message: string;
}) {
  const accentClasses = tone === "error"
    ? {
      badge: "bg-red-50 text-red-600 ring-red-100",
      title: "text-gray-950",
      message: "text-gray-600",
      surface: "from-red-50 via-white to-white",
    }
    : {
      badge: "bg-amber-50 text-amber-600 ring-amber-100",
      title: "text-gray-950",
      message: "text-gray-600",
      surface: "from-amber-50 via-white to-white",
    };

  return (
    <div className={`rounded-2xl bg-gradient-to-br ${accentClasses.surface} p-6 sm:p-7`}>
      <div className="flex flex-col items-center gap-5 text-center">
        <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ${accentClasses.badge}`}>
          {tone === "error" ? (
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M12 8V12"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M12 16H12.01"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M10.29 3.86L1.82 18a2 2 0 0 0 1.72 3h16.92a2 2 0 0 0 1.72-3l-8.46-14.14a2 2 0 0 0-3.43 0Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M12 6V12L16 14"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z"
                stroke="currentColor"
                strokeWidth="1.8"
              />
            </svg>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gray-400">
            Store Access
          </p>
          <h2 className={`text-3xl font-semibold tracking-tight sm:text-[2rem] ${accentClasses.title}`}>
            {title}
          </h2>
        </div>
      </div>
    </div>
  );
}

export default function SignIn() {
  const [loadingAvailability, setLoadingAvailability] = useState(true);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);
  const [orderingAllowed, setOrderingAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadAvailability = async () => {
      setLoadingAvailability(true);
      setAvailabilityError(null);

      try {
        const response = await api.get("/store/availability");

        if (cancelled) {
          return;
        }

        const available = isOrderingAvailable(response.data);
        setOrderingAllowed(available);
        setAvailabilityError(available ? null : "Currently Ordering Not Allowed");
      } catch (requestError) {
        if (!cancelled) {
          setOrderingAllowed(false);
          setAvailabilityError(resolveAvailabilityError(requestError));
        }
      } finally {
        if (!cancelled) {
          setLoadingAvailability(false);
        }
      }
    };

    loadAvailability();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageMeta
        title="Restaurant Login"
        description="Sign in for restaurant users."
      />
      <AuthLayout backgroundImage="/images/bg/auth.jpg">
        {loadingAvailability ? (
          <AuthStatusCard>
            <StatusPanel
              tone="loading"
              title="Checking Store Availability"
              message="We are confirming whether ordering is currently open for your store."
            />
          </AuthStatusCard>
        ) : orderingAllowed ? (
          <SignInForm />
        ) : (
          <AuthStatusCard>
            <StatusPanel
              tone="error"
              title="Ordering Not Allowed"
              message={availabilityError ?? "Currently Ordering Not Allowed"}
            />
          </AuthStatusCard>
        )}
      </AuthLayout>
    </>
  );
}
