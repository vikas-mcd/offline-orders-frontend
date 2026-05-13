import React from "react";

type ReportGenerationStateProps = {
  title?: string;
  message?: string;
};

const ReportGenerationState: React.FC<ReportGenerationStateProps> = ({
  title = "We are generating your report",
  message = "Please wait while we prepare the latest data for you.",
}) => {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-10">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-[28px] border border-amber-200/70 bg-[radial-gradient(circle_at_top,_rgba(251,191,36,0.18),_transparent_45%),linear-gradient(135deg,_#fffdf6_0%,_#ffffff_55%,_#fff7e8_100%)] p-8 text-center shadow-[0_24px_80px_-36px_rgba(180,83,9,0.45)] dark:border-amber-400/20 dark:bg-[radial-gradient(circle_at_top,_rgba(251,191,36,0.14),_transparent_40%),linear-gradient(135deg,_rgba(41,37,36,1)_0%,_rgba(28,25,23,1)_55%,_rgba(17,24,39,1)_100%)] sm:p-10">
        <div className="absolute -left-12 top-6 h-24 w-24 rounded-full bg-amber-200/40 blur-2xl dark:bg-amber-300/10" />
        <div className="absolute -right-10 bottom-0 h-28 w-28 rounded-full bg-orange-200/50 blur-2xl dark:bg-orange-300/10" />
        <div className="relative">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-amber-300/70 bg-white/80 shadow-lg shadow-amber-100/80 dark:border-amber-300/20 dark:bg-white/5 dark:shadow-none">
            <span className="h-10 w-10 animate-spin rounded-full border-[3px] border-amber-500/25 border-t-amber-600 dark:border-amber-200/20 dark:border-t-amber-300" />
          </div>
          <div className="mt-6 inline-flex items-center rounded-full border border-amber-300/60 bg-white/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.32em] text-amber-700 dark:border-amber-300/20 dark:bg-white/5 dark:text-amber-200/80">
            Report Queue
          </div>
          <h2 className="mt-5 text-2xl font-semibold tracking-tight text-gray-900 dark:text-white sm:text-3xl">
            {title}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-gray-600 dark:text-gray-300 sm:text-base">
            {message}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ReportGenerationState;