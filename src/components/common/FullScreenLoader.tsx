import React from "react";

type FullScreenLoaderProps = {
  show: boolean;
  message?: string;
};

const FullScreenLoader: React.FC<FullScreenLoaderProps> = ({
  show,
  message = "Please wait...",
}) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 z-99999 flex items-center justify-center bg-gray-900/40 backdrop-blur-[1px]">
      <div className="flex min-w-56 items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-theme-lg dark:border-gray-700 dark:bg-gray-800">
        <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-200">
          {message}
        </span>
      </div>
    </div>
  );
};

export default FullScreenLoader;
