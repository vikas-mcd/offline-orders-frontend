import React from "react";
import { useNavigate } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import { DocsIcon, TableIcon } from "../../icons";

type ReportTile = {
  id: string;
  name: string;
  icon: React.ReactNode;
};

const Reports: React.FC = () => {
  const navigate = useNavigate();

  const tiles: ReportTile[] = [
    {
      id: "sales-register",
      name: "Sales Register",
      icon: <TableIcon className="h-6 w-6" />,
    },
    ...Array.from({ length: 19 }).map((_, idx) => ({
      id: `coming-soon-${idx + 1}`,
      name: "Coming Soon",
      icon: <DocsIcon className="h-6 w-6" />,
    })),
  ];

  return (
    <>
      <PageMeta title="Reports" description="Reports landing page" />
      <PageBreadcrumb pageTitle="Reports" />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8">
        {tiles.map((tile) => {
          const isSalesRegister = tile.id === "sales-register";
          const isComingSoon = !isSalesRegister;

          return (
            <button
              key={tile.id}
              type="button"
              disabled={isComingSoon}
              className={`group flex flex-col items-center justify-center rounded-xl border p-5 shadow-theme-xs transition focus:outline-hidden focus:shadow-focus-ring dark:border-gray-800 dark:bg-gray-900 ${
                isSalesRegister
                  ? "border-brand-200 bg-brand-50 hover:border-brand-300 hover:bg-brand-100 dark:border-brand-800/60 dark:bg-brand-500/10 dark:hover:bg-brand-500/15"
                  : "cursor-not-allowed border-gray-200 bg-gray-50 opacity-80 dark:border-gray-800 dark:bg-gray-900/60"
              }`}
              title={tile.name}
              onClick={() => {
                if (isSalesRegister) {
                  navigate("/reports/sales-register");
                }
              }}
            >
              <div
                className={`flex h-12 w-12 items-center justify-center rounded-xl transition ${
                  isSalesRegister
                    ? "bg-brand-100 text-brand-700 group-hover:bg-brand-200 dark:bg-brand-500/15 dark:text-brand-300 dark:group-hover:bg-brand-500/20"
                    : "bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500"
                }`}
              >
                {tile.icon}
              </div>
              <div
                className={`mt-3 text-center text-sm font-medium ${
                  isSalesRegister
                    ? "text-gray-900 dark:text-white/90"
                    : "text-gray-500 dark:text-white/40"
                }`}
              >
                {tile.name}
              </div>
            </button>
          );
        })}
      </div>
    </>
  );
};

export default Reports;
