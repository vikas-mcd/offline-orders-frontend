import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import PageBreadcrumb from "../../../components/common/PageBreadCrumb";
import PageMeta from "../../../components/common/PageMeta";
import DatePicker from "../../../components/form/date-picker";
import Button from "../../../components/ui/button/Button";
import api from "../../../lib/api";

const MTDCompReport: React.FC = () => {
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [lessDiscountAndPackagingChargesAdjustment, setLessDiscountAndPackagingChargesAdjustment] = useState(false);
  const [removeZeroSales, setRemoveZeroSales] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isDateRangeValid = useMemo(() => {
    if (!fromDate || !toDate) return true;
    return fromDate <= toDate;
  }, [fromDate, toDate]);

  const isFormValid = fromDate && toDate && isDateRangeValid;

  const onGenerate = async () => {
    setSubmitError(null);

    if (!fromDate || !toDate) {
      setSubmitError("Please select From Date and To Date");
      return;
    }

    if (!isDateRangeValid) {
      setSubmitError("To Date must be on or after From Date");
      return;
    }

    try {
      setIsSubmitting(true);

      const payload = {
        from_date: fromDate,
        to_date: toDate,
        less_discount_and_packaging_charges_adjustment: lessDiscountAndPackagingChargesAdjustment,
        remove_zero_sales: removeZeroSales,
      };

      const response = await api.post("/reports/comp_basic", payload);

      const reportId = `mtd-comp-report-${Date.now()}`;
      localStorage.setItem(reportId, JSON.stringify(response.data));
      window.open(
        `/reports/mtd-comp-report/result?reportId=${encodeURIComponent(reportId)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (error: any) {
      setSubmitError(error?.message ?? "Failed to generate MTD Comp Report");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta title="MTD Comp Report (258)" description="MTD Comp Report (258)" />
      <div className="flex items-center justify-between gap-3">
        <PageBreadcrumb pageTitle="MTD Comp Report (258)" />
        <Button variant="outline" onClick={() => navigate("/reports")}>Back</Button>
      </div>

      <div className="mt-2 rounded border bg-white p-4">
        <h1 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white/90">MTD Comp Report (258)</h1>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <DatePicker
            id="mtd-comp-report-from-date"
            label="From Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={fromDate || undefined}
            maxDate={toDate || undefined}
            onChange={(_, dateStr) => {
              setFromDate(dateStr);
              if (toDate && dateStr && dateStr > toDate) {
                setToDate("");
              }
            }}
          />

          <DatePicker
            id="mtd-comp-report-to-date"
            label="To Date"
            placeholder="DD-MM-YYYY"
            displayFormat="d-m-Y"
            defaultDate={toDate || undefined}
            minDate={fromDate || undefined}
            onChange={(_, dateStr) => setToDate(dateStr)}
          />
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              id="mtd-comp-less-discount-and-packaging-charges-adjustment"
              type="checkbox"
              checked={lessDiscountAndPackagingChargesAdjustment}
              onChange={(event) => setLessDiscountAndPackagingChargesAdjustment(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 dark:border-gray-700"
            />
            Less Discount & Packaging Charges Adjustment
          </label>

          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              id="mtd-comp-remove-zero-sales"
              type="checkbox"
              checked={removeZeroSales}
              onChange={(event) => setRemoveZeroSales(event.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 dark:border-gray-700"
            />
            Remove Zero Sale
          </label>
        </div>

        {submitError && <div className="mt-4 text-sm text-red-600">{submitError}</div>}

        <div className="mt-5 flex items-center justify-end">
          <Button onClick={onGenerate} disabled={!isFormValid || isSubmitting}>
            {isSubmitting ? "Generating..." : "Generate"}
          </Button>
        </div>
      </div>
    </>
  );
};

export default MTDCompReport;
