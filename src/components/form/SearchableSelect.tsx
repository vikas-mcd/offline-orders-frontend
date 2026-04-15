import React from "react";

export interface SearchableOption {
  value: string;
  label: string;
}

interface SearchableSelectProps {
  id?: string;
  placeholder?: string;
  options: SearchableOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  onSearchChange?: (value: string) => void;
  loading?: boolean;
  emptyMessage?: string;
  footer?: React.ReactNode;
}

export default function SearchableSelect({
  id,
  placeholder = "Search and select",
  options,
  value,
  onChange,
  disabled = false,
  onSearchChange,
  loading = false,
  emptyMessage = "No results found",
  footer,
}: SearchableSelectProps) {
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value) ?? null;

  React.useEffect(() => {
    if (selectedOption) {
      setQuery(selectedOption.label);
      return;
    }
    setQuery("");
  }, [selectedOption?.label, value]);

  React.useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, []);

  const filteredOptions = onSearchChange
    ? options
    : options.filter((option) => option.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="relative" ref={wrapperRef}>
      <input
        id={id}
        value={query}
        autoComplete="off"
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          const nextValue = event.target.value;
          setQuery(nextValue);
          setOpen(true);
          if (value) {
            onChange("");
          }
          onSearchChange?.(nextValue);
        }}
        className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 pr-10 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800"
      />

      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5 7.5L10 12.5L15 7.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {open && !disabled ? (
        <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-theme-md dark:border-gray-700 dark:bg-gray-900">
          {loading ? (
            <p className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">Loading...</p>
          ) : filteredOptions.length ? (
            <>
              {filteredOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setQuery(option.label);
                  setOpen(false);
                }}
                className="block w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                {option.label}
              </button>
              ))}
              {footer ? <div className="border-t border-gray-100 px-2 py-2 dark:border-gray-800">{footer}</div> : null}
            </>
          ) : (
            <p className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400">{emptyMessage}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}