import { PublicResearchLayout } from "@/features/research/PublicResearchLayout";
import { ResearchPage } from "@/pages/ResearchPage";

/** `/stocks`: the company list and filters for a visitor, linking to the public stock pages. */
export function PublicResearchPage() {
  return (
    <PublicResearchLayout title="Quarterly results of NSE companies: revenue, profit, P/E, growth | GoldenBook">
      <div className="pb-8">
        <ResearchPage scope="public" />
      </div>
    </PublicResearchLayout>
  );
}
