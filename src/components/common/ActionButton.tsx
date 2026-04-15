import React from "react";
import { DownloadIcon, EyeIcon, PencilIcon, TrashBinIcon } from "../../icons";

type ActionType = "edit" | "delete" | "download" | "view";

interface ActionButtonProps {
  action: ActionType;
  onClick?: () => void;
  disabled?: boolean;
  showLabel?: boolean;
  className?: string;
}

const actionConfig: Record<
  ActionType,
  {
    label: string;
    icon: React.ReactNode;
    className: string;
  }
> = {
  edit: {
    label: "Edit",
    icon: <PencilIcon className="size-4" />,
    className:
      "bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/25",
  },
  delete: {
    label: "Delete",
    icon: <TrashBinIcon className="size-4" />,
    className:
      "bg-error-50 text-error-600 hover:bg-error-100 dark:bg-error-500/15 dark:text-error-400 dark:hover:bg-error-500/25",
  },
  download: {
    label: "Download",
    icon: <DownloadIcon className="size-4" />,
    className:
      "bg-success-50 text-success-700 hover:bg-success-100 dark:bg-success-500/15 dark:text-success-400 dark:hover:bg-success-500/25",
  },
  view: {
    label: "View",
    icon: <EyeIcon className="size-4" />,
    className:
      "bg-blue-light-50 text-blue-light-700 hover:bg-blue-light-100 dark:bg-blue-light-500/15 dark:text-blue-light-400 dark:hover:bg-blue-light-500/25",
  },
};

export default function ActionButton({
  action,
  onClick,
  disabled = false,
  showLabel = false,
  className = "",
}: ActionButtonProps) {
  const config = actionConfig[action];

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={config.label}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${config.className} ${className}`}
    >
      {config.icon}
      {showLabel ? <span>{config.label}</span> : null}
    </button>
  );
}