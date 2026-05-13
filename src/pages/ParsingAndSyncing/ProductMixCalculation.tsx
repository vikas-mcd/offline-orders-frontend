import React from "react";
import ParsingStatusMatrix from "./ParsingStatusMatrix";

const ProductMixCalculation: React.FC = () => {
  return (
    <ParsingStatusMatrix
      endpoint="/dashboard/gmlite-calculation-status-matrix"
      errorMessage="Failed to load product mix calculation data"
    />
  );
};

export default ProductMixCalculation;