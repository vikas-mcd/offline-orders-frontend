import React from "react";

interface RightDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  widthClassName?: string;
  hideCloseButton?: boolean;
  bodyClassName?: string;
}

export default function RightDrawer({
  isOpen,
  onClose,
  title,
  children,
  widthClassName = "max-w-2xl",
  hideCloseButton = false,
  bodyClassName = "p-6",
}: RightDrawerProps) {
  React.useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isOpen) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  React.useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  return (
    <div
      className={`fixed inset-0 z-[100000] transition-opacity duration-300 ${
        isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
    >
      <div className="absolute inset-0 bg-gray-900/40" onClick={onClose} />

      <div
        className={`absolute right-0 top-0 flex h-full w-full flex-col overflow-hidden ${widthClassName} bg-white transition-transform duration-300 ease-out dark:bg-gray-900 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {(title || !hideCloseButton) && (
          <div className="sticky top-0 z-20 flex items-center justify-between border-b border-gray-200 bg-white px-6 py-4 dark:border-gray-700 dark:bg-gray-900">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90">{title}</h2>
            {!hideCloseButton ? (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                Close
              </button>
            ) : null}
          </div>
        )}

        <div
          className={`flex-1 overflow-y-auto ${bodyClassName} pb-0 [&>form]:flex [&>form]:min-h-full [&>form]:flex-col [&>form]:space-y-0 [&>form]:gap-5 [&>form>*:last-child]:sticky [&>form>*:last-child]:bottom-0 [&>form>*:last-child]:z-10 [&>form>*:last-child]:-mx-6 [&>form>*:last-child]:mt-auto [&>form>*:last-child]:border-t [&>form>*:last-child]:border-gray-200 [&>form>*:last-child]:bg-white [&>form>*:last-child]:px-6 [&>form>*:last-child]:py-4 dark:[&>form>*:last-child]:border-gray-700 dark:[&>form>*:last-child]:bg-gray-900`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}