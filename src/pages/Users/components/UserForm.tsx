import React from "react";
import Input from "../../../components/form/input/InputField";
import Label from "../../../components/form/Label";
import Button from "../../../components/ui/button/Button";
import SearchableSelect from "../../../components/form/SearchableSelect";
import { getCitiesByState, getStates, MasterOption } from "../../../hooks/useMasterData";
import { User, UserPayload } from "../useUsers";

interface UserFormProps {
  mode: "add" | "edit";
  initialValues?: User | null;
  loading?: boolean;
  canEditIsActive?: boolean;
  onSubmit: (payload: UserPayload | Partial<UserPayload>) => Promise<void> | void;
}

type FormState = {
  email: string;
  password: string;
  confirmPassword: string;
  is_active: boolean;
  firstname: string;
  lastname: string;
  mobile: string;
  image: string;
  bio: string;
  address1: string;
  address2: string;
  state_id: number;
  city_id: number;
};

const defaultState: FormState = {
  email: "",
  password: "",
  confirmPassword: "",
  is_active: true,
  firstname: "",
  lastname: "",
  mobile: "",
  image: "",
  bio: "",
  address1: "",
  address2: "",
  state_id: 0,
  city_id: 0,
};

const mapUserToForm = (user?: User | null): FormState => {
  if (!user) return defaultState;
  return {
    email: user.email || "",
    password: "",
    confirmPassword: "",
    is_active: typeof user.is_active === "boolean" ? user.is_active : true,
    firstname: user.user_details?.firstname || "",
    lastname: user.user_details?.lastname || "",
    mobile: user.user_details?.mobile || "",
    image: user.user_details?.image || "",
    bio: user.user_details?.bio || "",
    address1: user.user_details?.address1 || "",
    address2: user.user_details?.address2 || "",
    state_id: Number(user.user_details?.state_id || 0),
    city_id: Number(user.user_details?.city_id || 0),
  };
};

export default function UserForm({ mode, initialValues, loading = false, canEditIsActive = true, onSubmit }: UserFormProps) {
  const [form, setForm] = React.useState<FormState>(mapUserToForm(initialValues));
  const [states, setStates] = React.useState<MasterOption[]>([]);
  const [cities, setCities] = React.useState<MasterOption[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setForm(mapUserToForm(initialValues));
  }, [initialValues]);

  React.useEffect(() => {
    const loadStates = async () => {
      try {
        const response = await getStates();
        setStates(response);
      } catch {
        setStates([]);
      }
    };

    void loadStates();
  }, []);

  React.useEffect(() => {
    if (!form.state_id) {
      setCities([]);
      setForm((prev) => ({ ...prev, city_id: 0 }));
      return;
    }

    const loadCities = async () => {
      try {
        const response = await getCitiesByState(form.state_id);
        setCities(response);
      } catch {
        setCities([]);
      }
    };

    void loadCities();
  }, [form.state_id]);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = event.target;

    if (name === "mobile") {
      setForm((prev) => ({ ...prev, mobile: value.replace(/\D/g, "").slice(0, 10) }));
      setError(null);
      return;
    }

    if (name === "state_id" || name === "city_id") {
      const numericValue = Number(value) || 0;
      if (name === "state_id") {
        setForm((prev) => ({ ...prev, state_id: numericValue, city_id: 0 }));
      } else {
        setForm((prev) => ({ ...prev, city_id: numericValue }));
      }
      setError(null);
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
    setError(null);
  };

  const buildPayload = (): UserPayload | Partial<UserPayload> => {
    const firstName = form.firstname.trim();
    const lastName = form.lastname.trim();

    const payload: UserPayload | Partial<UserPayload> = {
      name: `${firstName} ${lastName}`.trim(),
      email: form.email.trim(),
      user_details: {
        firstname: firstName,
        lastname: lastName,
        mobile: form.mobile.trim() || undefined,
        image: form.image.trim() || undefined,
        bio: form.bio.trim() || undefined,
        address1: form.address1.trim() || undefined,
        address2: form.address2.trim() || undefined,
        state_id: form.state_id || undefined,
        city_id: form.city_id || undefined,
      },
    };

    if (mode === "add" || canEditIsActive) {
      payload.is_active = form.is_active;
    }

    if (mode === "add") {
      payload.password = form.password;
      payload.created_by = 1;
    }

    return payload;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.firstname.trim() || !form.lastname.trim()) {
      setError("First Name and Last Name are required.");
      return;
    }

    if (!form.email.trim()) {
      setError("Email is required.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    if (mode === "add" && !form.password.trim()) {
      setError("Password is required for new user.");
      return;
    }

    if (mode === "add" && !form.confirmPassword.trim()) {
      setError("Confirm Password is required for new user.");
      return;
    }

    if (mode === "add" && (form.password.trim() || form.confirmPassword.trim())) {
      if (!form.password.trim()) {
        setError("Password is required.");
        return;
      }

      const passwordValue = form.password.trim();
      const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
      if (!passwordRegex.test(passwordValue)) {
        setError("Password must be at least 8 characters and include one uppercase letter, one number, and one special character.");
        return;
      }

      if (!form.confirmPassword.trim()) {
        setError("Confirm Password is required.");
        return;
      }

      if (form.password !== form.confirmPassword) {
        setError("Password and Confirm Password must match.");
        return;
      }
    }

    const mobile = form.mobile.trim();
    if (mobile && !/^\d{10}$/.test(mobile)) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }

    setError(null);
    await onSubmit(buildPayload());
  };

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-5">
        <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
          <h3 className="mb-4 text-sm font-semibold text-gray-800 dark:text-white/90">Personal details</h3>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <Label htmlFor="firstname">First Name <span className="text-error-500">*</span></Label>
              <Input id="firstname" name="firstname" value={form.firstname} onChange={handleChange} placeholder="Sudhanshu" required />
            </div>

            <div>
              <Label htmlFor="lastname">Last Name <span className="text-error-500">*</span></Label>
              <Input id="lastname" name="lastname" value={form.lastname} onChange={handleChange} placeholder="Ghayal" required />
            </div>

            <div>
              <Label htmlFor="email">Email <span className="text-error-500">*</span></Label>
              <Input id="email" name="email" type="email" value={form.email} onChange={handleChange} required placeholder="name@example.com" />
            </div>

            <div>
              <Label htmlFor="mobile">Mobile</Label>
              <Input id="mobile" name="mobile" value={form.mobile} onChange={handleChange} placeholder="9876543210" inputMode="numeric" maxLength={10} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
          <h3 className="mb-4 text-sm font-semibold text-gray-800 dark:text-white/90">Address</h3>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <Label htmlFor="address1">Address 1</Label>
              <Input id="address1" name="address1" value={form.address1} onChange={handleChange} placeholder="Address line 1" />
            </div>

            <div className="md:col-span-2">
              <Label htmlFor="address2">Address 2</Label>
              <Input id="address2" name="address2" value={form.address2} onChange={handleChange} placeholder="Address line 2" />
            </div>

            <div>
              <Label htmlFor="state_id">State</Label>
              <SearchableSelect
                options={states.map((state) => ({ value: String(state.id), label: state.name }))}
                value={String(form.state_id || "")}
                onChange={(value) => {
                  setForm((prev) => ({ ...prev, state_id: Number(value) || 0, city_id: 0 }));
                  setError(null);
                }}
                placeholder="Select state"
              />
            </div>

            <div>
              <Label htmlFor="city_id">City</Label>
              <SearchableSelect
                options={cities.map((city) => ({ value: String(city.id), label: city.name }))}
                value={String(form.city_id || "")}
                onChange={(value) => {
                  setForm((prev) => ({ ...prev, city_id: Number(value) || 0 }));
                  setError(null);
                }}
                placeholder="Select city"
                disabled={!form.state_id}
              />
            </div>
          </div>
        </div>

        {mode === "add" ? (
          <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
            <h3 className="mb-4 text-sm font-semibold text-gray-800 dark:text-white/90">Password</h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <Label htmlFor="password">
                  Password <span className="text-error-500">*</span>
                </Label>
                <Input id="password" name="password" type="password" value={form.password} onChange={handleChange} placeholder="******" required />
              </div>

              <div>
                <Label htmlFor="confirmPassword">
                  Confirm Password <span className="text-error-500">*</span>
                </Label>
                <Input id="confirmPassword" name="confirmPassword" type="password" value={form.confirmPassword} onChange={handleChange} placeholder="******" required />
              </div>
            </div>
          </div>
        ) : null}

        <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-700">
          <h3 className="mb-4 text-sm font-semibold text-gray-800 dark:text-white/90">Bio</h3>
          <div className="space-y-4">
            <div>
              <Label htmlFor="bio">Bio</Label>
              <textarea
                id="bio"
                name="bio"
                value={form.bio}
                onChange={handleChange}
                rows={3}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                placeholder="Admin user"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                disabled={mode === "edit" && !canEditIsActive}
                className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500"
              />
              Is Active
            </label>
            {mode === "edit" && !canEditIsActive ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">You cannot change your own active status.</p>
            ) : null}
          </div>
        </div>
      </div>

      {error ? <p className="text-sm text-error-500">{error}</p> : null}

      <Button disabled={loading}>
        {loading ? "Saving..." : mode === "add" ? "Create User" : "Update User"}
      </Button>
    </form>
  );
}
