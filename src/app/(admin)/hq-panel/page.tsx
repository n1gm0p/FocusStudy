import { HqReports } from "@/components/admin/hq-reports";
import { PageHeader } from "@/components/layout/page-header";
import { listPendingReports } from "@/features/reports/repository";

export default async function HqPanelPage() {
  const reports = await listPendingReports();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Reports"
        subtitle={
          reports.length === 0
            ? "Nothing pending."
            : `${reports.length} pending`
        }
      />
      <HqReports reports={reports} />
    </div>
  );
}
