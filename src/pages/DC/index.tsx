import { useEffect, useState } from "react";
import PageMeta from "../../components/common/PageMeta";
import DatePicker from "../../components/form/date-picker";
import Label from "../../components/form/Label";
import SearchableSelect from "../../components/form/SearchableSelect";
import api from "../../lib/api";
import { clearAuthSession, getStoredUser } from "../../lib/authSession";
import OrderTable from "./OrderTable";

type StoreOption = {
  value: string;
  label: string;
};

const allStoresOption: StoreOption = {
  value: "all",
  label: "All Stores",
};

const normalizeStoreOptions = (payload: unknown): StoreOption[] => {
  const source = payload && typeof payload === "object" && Array.isArray((payload as { stores?: unknown }).stores)
    ? (payload as { stores: unknown[] }).stores
    : [];

  return source
    .map((item: unknown) => {
      if (!item || typeof item !== "object") {
        return null;
      }

      const store = item as Record<string, unknown>;
      const value = String(store.store_code ?? "").trim();

      if (!value) {
        return null;
      }

      const labelSource = store.store_name ?? value;

      const normalizedLabel = String(labelSource).trim();
      return {
        value,
        label: normalizedLabel && normalizedLabel !== value
          ? `${value} - ${normalizedLabel}`
          : value,
      };
    })
    .filter((item: StoreOption | null): item is StoreOption => Boolean(item));
};

export default function DcHomePage() {
  const user = getStoredUser();
  const [selectedStore, setSelectedStore] = useState("all");
  const [selectedDate, setSelectedDate] = useState("");
  const [storeOptions, setStoreOptions] = useState<StoreOption[]>([allStoresOption]);
  const [loadingStores, setLoadingStores] = useState(true);
  const displayName = typeof user?.name === "string" && user.name.trim()
    ? user.name
    : "dc.user";

  const handleLogout = () => {
    clearAuthSession();
    window.location.replace("/dc");
  };

  useEffect(() => {
    let cancelled = false;

    const loadStores = async () => {
      setLoadingStores(true);

      try {
        const response = await api.get("/dc/stores");

        if (cancelled) {
          return;
        }

        const options = normalizeStoreOptions(response.data);
        setStoreOptions([allStoresOption, ...options]);
        setSelectedStore((current) => (current === "all" || options.some((item) => item.value === current) ? current : "all"));
      } catch {
        if (!cancelled) {
          setStoreOptions([allStoresOption]);
          setSelectedStore("all");
        }
      } finally {
        if (!cancelled) {
          setLoadingStores(false);
        }
      }
    };

    loadStores();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageMeta title="DC Home" description="Distribution center placeholder home page" />
      <main className="min-h-screen bg-gray-50">
        <header className="fixed inset-x-0 top-0 z-50 border-b border-gray-200 bg-white shadow-sm">
          <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6">
            <div className="flex items-center gap-4">
              <img
                width={60}
                height={24}
                src="/images/logo/logo.png"
                alt="Logo"
              />
              <div>
                <h1 className="mt-1 text-xl font-semibold text-gray-900">DC Home</h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-sm font-semibold text-gray-900">Hi {displayName}</p>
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

        <section className="mx-auto max-w-7xl px-4 pb-6 pt-22 sm:px-6">
          <div className="space-y-3">
            <div className="rounded-[1.5rem] bg-white p-5 shadow-sm ring-1 ring-gray-200 sm:p-6">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-700">
                DC Dashboard
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-gray-900">Order Received</h2>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                Review received store orders with placeholder filters until the real DC APIs are connected.
              </p>

              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <div>
                  <Label htmlFor="storeFilter">Store</Label>
                  <SearchableSelect
                    id="storeFilter"
                    options={storeOptions}
                    placeholder={loadingStores ? "Loading stores..." : "Search store"}
                    value={selectedStore}
                    onChange={setSelectedStore}
                    disabled={loadingStores}
                    loading={loadingStores}
                    emptyMessage="No stores found"
                  />
                </div>

                <div>
                  <DatePicker
                    id="dc-order-date-filter"
                    label="Date"
                    placeholder="Select order date"
                    dateFormat="d-m-Y"
                    defaultDate={selectedDate || undefined}
                    onChange={(_, currentDateString) => {
                      setSelectedDate(currentDateString);
                    }}
                  />
                </div>
              </div>
            </div>

            <OrderTable
              selectedDate={selectedDate}
              selectedStore={selectedStore}
            />
          </div>
        </section>
      </main>
    </>
  );
}