import { useMemo } from "react";
import PageMeta from "../components/common/PageMeta";
import {
  clearAuthSession,
  getLoginRouteForRole,
  getStoredUser,
  type UserRole,
} from "../lib/authSession";

const roleContent: Record<
  UserRole,
  {
    title: string;
    summary: string;
  }
> = {
  restaurant: {
    title: "Restaurant Home",
    summary: "Overview for restaurant users after login.",
  },
  dc: {
    title: "DC Home",
    summary: "Overview for distribution center users after login.",
  },
};

export default function HomePage({ role }: { role: UserRole }) {
  const user = getStoredUser();
  const content = roleContent[role];
  const loginPath = useMemo(() => getLoginRouteForRole(role), [role]);

  const displayName = typeof user?.name === "string" && user.name.trim()
    ? user.name
    : "User";
  const displayEmail = typeof user?.email === "string" ? user.email : "-";
  const displayRole = typeof user?.userType === "string" ? user.userType : role;

  const handleLogout = () => {
    clearAuthSession();
    window.location.replace(loginPath);
  };

  return (
    <>
      <PageMeta title={content.title} description={content.summary} />
      <main className="min-h-screen bg-gray-50">
        <header className="border-b border-gray-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-700">
                Offline Orders
              </p>
              <h1 className="mt-1 text-2xl font-semibold text-gray-900">{content.title}</h1>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden rounded-2xl bg-gray-100 px-4 py-2 text-right sm:block">
                <p className="text-sm font-semibold text-gray-900">{displayName}</p>
                <p className="text-xs text-gray-500">{displayRole}</p>
              </div>
              <button
                className="rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-black"
                onClick={handleLogout}
                type="button"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <section className="mx-auto max-w-6xl px-6 py-10">
          <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr]">
            <article className="rounded-[2rem] bg-white p-8 shadow-sm ring-1 ring-gray-200">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">
                Logged In
              </p>
              <h2 className="mt-4 text-4xl font-semibold text-gray-900">{displayName}</h2>
              <p className="mt-4 max-w-2xl text-base leading-7 text-gray-600">
                This placeholder home page intentionally removes the previous sidebar-heavy dashboard shell.
                APIs, widgets, and business actions can be added here once the final login contracts are ready.
              </p>
            </article>

            <aside className="rounded-[2rem] bg-gray-900 p-8 text-white shadow-sm">
              <h3 className="text-lg font-semibold">User details</h3>
              <dl className="mt-6 space-y-5 text-sm">
                <div>
                  <dt className="text-gray-400">Name</dt>
                  <dd className="mt-1 text-base font-medium text-white">{displayName}</dd>
                </div>
                <div>
                  <dt className="text-gray-400">Email</dt>
                  <dd className="mt-1 break-all text-base font-medium text-white">{displayEmail}</dd>
                </div>
                <div>
                  <dt className="text-gray-400">User type</dt>
                  <dd className="mt-1 text-base font-medium text-white">{displayRole}</dd>
                </div>
              </dl>
            </aside>
          </div>
        </section>
      </main>
    </>
  );
}