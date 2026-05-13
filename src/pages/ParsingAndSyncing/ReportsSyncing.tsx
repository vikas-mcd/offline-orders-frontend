import React from "react";
import ParsingStatusMatrix from "./ParsingStatusMatrix";

const ReportsSyncing: React.FC = () => {
  return (
    <ParsingStatusMatrix
      endpoint="/dashboard/report-generation-matrix"
      errorMessage="Failed to load report syncing data"
    />
  );
};

export default ReportsSyncing;
