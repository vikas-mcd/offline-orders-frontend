import React from "react";
import Button from "../../../components/ui/button/Button";
import { Modal } from "../../../components/ui/modal";
import Input from "../../../components/form/input/InputField";
import SearchableSelect from "../../../components/form/SearchableSelect";
import { getCitiesByState, getStates, type MasterOption } from "../../../hooks/useMasterData";
import api from "../../../lib/api";

type StoreItem = Record<string, unknown>;

type StoreFormMode = "create" | "edit";

type StoreFormState = {
  store_id: string;
  location_name: string;
  contact_name: string;
  contact_no: string;
  address_line1: string;
  address_line2: string;
  city_id: string;
  state_id: string;
  pin: string;
  country: string;
  timezone: string;
  location_status: string;
};

const LOCATION_STATUS_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "ACTIVE", label: "ACTIVE" },
  { value: "INACTIVE", label: "INACTIVE" },
];

const DEFAULT_CREATE_FORM: StoreFormState = {
  store_id: "",
  location_name: "",
  contact_name: "",
  contact_no: "",
  address_line1: "",
  address_line2: "",
  city_id: "",
  state_id: "",
  pin: "",
  country: "India",
  timezone: "IST",
  location_status: "ACTIVE",
};

const getString = (value: unknown, fallback = "") => {
  if (value === undefined || value === null) return fallback;
  const text = String(value);
  return text.trim() ? text : fallback;
};

const getNumberOrNull = (value: string): number | null => {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const toUpper = (value: unknown) => String(value ?? "").trim().toUpperCase();

const pickRowValue = (row: StoreItem, keys: string[]) => {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
};

const getStoreIdFromRow = (row: StoreItem) => {
  const value = pickRowValue(row, ["store_id", "storeId", "store_code", "storeCode", "code", "id"]);
  if (value === undefined || value === null) return "";
  return String(value);
};

const toFormStateFromRow = (row: StoreItem): StoreFormState => {
  const store_id = getStoreIdFromRow(row);

  const stateValue = pickRowValue(row, ["state_id", "stateId"]);
  const cityValue = pickRowValue(row, ["city_id", "cityId"]);

  return {
    store_id,
    location_name: getString(pickRowValue(row, ["location_name", "locationName", "store_name", "storeName", "name"]), ""),
    contact_name: getString(pickRowValue(row, ["contact_name", "contactName"]), ""),
    contact_no: getString(pickRowValue(row, ["contact_no", "contactNo", "contact_number", "contactNumber"]), ""),
    address_line1: getString(pickRowValue(row, ["address_line1", "addressLine1"]), ""),
    address_line2: getString(pickRowValue(row, ["address_line2", "addressLine2"]), ""),
    state_id: stateValue === undefined || stateValue === null ? "" : String(stateValue),
    city_id: cityValue === undefined || cityValue === null ? "" : String(cityValue),
    pin: getString(pickRowValue(row, ["pin", "pincode", "postal_code", "postalCode"]), ""),
    country: getString(pickRowValue(row, ["country"]), "India"),
    timezone: getString(pickRowValue(row, ["timezone", "time_zone", "timeZone"]), "IST"),
    location_status: toUpper(pickRowValue(row, ["location_status", "locationStatus", "status"])) || "ACTIVE",
  };
};

const toOptionalString = (value: string) => {
  const trimmed = String(value ?? "").trim();
  return trimmed ? trimmed : undefined;
};

type StoreFormModalProps = {
  isOpen: boolean;
  mode: StoreFormMode;
  storeRow?: StoreItem | null;
  onClose: () => void;
  onSaved: () => void;
};

export default function StoreFormModal({ isOpen, mode, storeRow, onClose, onSaved }: StoreFormModalProps) {
  const [formValues, setFormValues] = React.useState<StoreFormState>(DEFAULT_CREATE_FORM);
  const [formSubmitting, setFormSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [states, setStates] = React.useState<MasterOption[]>([]);
  const [loadingStates, setLoadingStates] = React.useState(false);
  const [cities, setCities] = React.useState<MasterOption[]>([]);
  const [loadingCities, setLoadingCities] = React.useState(false);

  const modalStateOptions = React.useMemo(
    () => states.map((s) => ({ value: String(s.id), label: s.name })),
    [states],
  );

  const modalCityOptions = React.useMemo(
    () => cities.map((c) => ({ value: String(c.id), label: c.name })),
    [cities],
  );

  React.useEffect(() => {
    let mounted = true;
    setLoadingStates(true);

    getStates()
      .then((data) => {
        if (!mounted) return;
        setStates(data);
      })
      .catch(() => {
        if (!mounted) return;
        setStates([]);
      })
      .finally(() => {
        if (!mounted) return;
        setLoadingStates(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    if (!isOpen) return;

    setFormError(null);

    if (mode === "create") {
      setFormValues(DEFAULT_CREATE_FORM);
      return;
    }

    if (storeRow) {
      setFormValues(toFormStateFromRow(storeRow));
    } else {
      setFormValues(DEFAULT_CREATE_FORM);
    }
  }, [isOpen, mode, storeRow]);

  React.useEffect(() => {
    if (!isOpen) return;

    const numericState = getNumberOrNull(formValues.state_id);
    if (numericState === null) {
      setCities([]);
      return;
    }

    let mounted = true;
    setLoadingCities(true);

    getCitiesByState(numericState)
      .then((data) => {
        if (!mounted) return;
        setCities(data);
      })
      .catch(() => {
        if (!mounted) return;
        setCities([]);
      })
      .finally(() => {
        if (!mounted) return;
        setLoadingCities(false);
      });

    return () => {
      mounted = false;
    };
  }, [formValues.state_id, isOpen]);

  const closeModal = () => {
    if (formSubmitting) return;
    onClose();
  };

  const submitForm = async () => {
    setFormError(null);

    if (mode === "create") {
      const missing: string[] = [];
      if (!formValues.store_id.trim()) missing.push("Store ID");
      if (!formValues.contact_name.trim()) missing.push("Contact Name");
      if (!formValues.contact_no.trim()) missing.push("Contact No");
      if (!formValues.address_line1.trim()) missing.push("Address Line 1");
      if (!formValues.state_id) missing.push("State");
      if (!formValues.city_id) missing.push("City");
      if (!formValues.pin.trim()) missing.push("Pin");

      if (missing.length) {
        setFormError(`Please fill: ${missing.join(", ")}`);
        return;
      }
    }

    const stateNumber = getNumberOrNull(formValues.state_id);
    const cityNumber = getNumberOrNull(formValues.city_id);

    if (mode === "create" && (stateNumber === null || cityNumber === null)) {
      setFormError("Please select State and City");
      return;
    }

    setFormSubmitting(true);

    try {
      if (mode === "create") {
        const createPayload = {
          store_id: formValues.store_id.trim(),
          contact_name: formValues.contact_name.trim(),
          contact_no: formValues.contact_no.trim(),
          address_line1: formValues.address_line1.trim(),
          city_id: cityNumber as number,
          state_id: stateNumber as number,
          pin: formValues.pin.trim(),
          location_name: toOptionalString(formValues.location_name),
          address_line2: toOptionalString(formValues.address_line2),
          country: toOptionalString(formValues.country) ?? "India",
          timezone: toOptionalString(formValues.timezone) ?? "IST",
          location_status: toUpper(formValues.location_status) || "ACTIVE",
        };

        try {
          await api.post("/master/store", createPayload);
        } catch {
          await api.post("/store", createPayload);
        }
      } else {
        const updatePayload: Record<string, unknown> = {
          location_name: toOptionalString(formValues.location_name),
          contact_name: toOptionalString(formValues.contact_name),
          contact_no: toOptionalString(formValues.contact_no),
          address_line1: toOptionalString(formValues.address_line1),
          address_line2: toOptionalString(formValues.address_line2),
          city_id: cityNumber === null ? undefined : cityNumber,
          state_id: stateNumber === null ? undefined : stateNumber,
          pin: toOptionalString(formValues.pin),
          country: toOptionalString(formValues.country),
          timezone: toOptionalString(formValues.timezone),
          location_status: toOptionalString(toUpper(formValues.location_status)),
        };

        Object.keys(updatePayload).forEach((key) => {
          if (updatePayload[key] === undefined) {
            delete updatePayload[key];
          }
        });

        const encodedId = encodeURIComponent(formValues.store_id);
        try {
          await api.put(`/master/store/${encodedId}`, updatePayload);
        } catch {
          await api.put(`/store/${encodedId}`, updatePayload);
        }
      }

      onSaved();
      onClose();
    } catch (err) {
      const message =
        typeof err === "string"
          ? err
          : ((err as { message?: string } | null | undefined)?.message ?? "Failed to save store");
      setFormError(message);
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[900px] m-4">
      <div className="max-h-[85vh] overflow-y-auto rounded-3xl bg-white p-4 dark:bg-gray-900 lg:p-8">
        <h4 className="mb-4 text-xl font-semibold text-gray-800 dark:text-white/90">
          {mode === "create" ? "Add Store" : `Edit Store - ${formValues.store_id}`}
        </h4>

        {formError ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-900/20 dark:text-red-200">
            {formError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Store ID</label>
            <Input
              value={formValues.store_id}
              placeholder="Store ID"
              readOnly={mode === "edit"}
              disabled={formSubmitting || mode === "edit"}
              onChange={(e) => setFormValues((prev) => ({ ...prev, store_id: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Location Name</label>
            <Input
              value={formValues.location_name}
              placeholder="Location Name"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, location_name: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Contact Name</label>
            <Input
              value={formValues.contact_name}
              placeholder="Contact Name"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, contact_name: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Contact No</label>
            <Input
              value={formValues.contact_no}
              placeholder="Contact No"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, contact_no: e.target.value }))}
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Address Line 1</label>
            <Input
              value={formValues.address_line1}
              placeholder="Address Line 1"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, address_line1: e.target.value }))}
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Address Line 2</label>
            <Input
              value={formValues.address_line2}
              placeholder="Address Line 2"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, address_line2: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">State</label>
            <SearchableSelect
              options={modalStateOptions}
              value={formValues.state_id}
              onChange={(value) => setFormValues((prev) => ({ ...prev, state_id: value, city_id: "" }))}
              placeholder={loadingStates ? "Loading..." : "Select state"}
              disabled={formSubmitting || loadingStates}
              loading={loadingStates}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">City</label>
            <SearchableSelect
              options={modalCityOptions}
              value={formValues.city_id}
              onChange={(value) => setFormValues((prev) => ({ ...prev, city_id: value }))}
              placeholder={loadingCities ? "Loading..." : formValues.state_id ? "Select city" : "Select state first"}
              disabled={formSubmitting || !formValues.state_id || loadingCities}
              loading={loadingCities}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Pin</label>
            <Input
              value={formValues.pin}
              placeholder="Pin"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, pin: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Country</label>
            <Input
              value={formValues.country}
              placeholder="Country"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, country: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Timezone</label>
            <Input
              value={formValues.timezone}
              placeholder="Timezone"
              disabled={formSubmitting}
              onChange={(e) => setFormValues((prev) => ({ ...prev, timezone: e.target.value }))}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">Location Status</label>
            <SearchableSelect
              options={LOCATION_STATUS_OPTIONS}
              value={toUpper(formValues.location_status) || "ACTIVE"}
              onChange={(value) => setFormValues((prev) => ({ ...prev, location_status: value }))}
              placeholder="Select status"
              disabled={formSubmitting}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          <Button variant="outline" onClick={closeModal} disabled={formSubmitting}>
            Cancel
          </Button>
          <Button onClick={() => void submitForm()} disabled={formSubmitting}>
            {formSubmitting ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
