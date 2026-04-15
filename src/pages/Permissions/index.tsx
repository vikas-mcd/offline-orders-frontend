import PageBreadcrumb from "../../components/common/PageBreadCrumb";
import ComponentCard from "../../components/common/ComponentCard";
import PageMeta from "../../components/common/PageMeta";

export default function Permissions() {
  return (
    <>
      <PageMeta title="Permissions" description="Permissions page" />
      <PageBreadcrumb pageTitle="Permissions" />

      <div className="space-y-6">
        <ComponentCard title="Permissions">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Permissions management will be implemented here.
          </p>
        </ComponentCard>
      </div>
    </>
  );
}
