import { Navigate, Route, Routes } from "react-router-dom";
import { AuthGuard } from "@/features/session/AuthGuard";
import { AppShell } from "@/components/layout/AppShell";
import { LandingPage } from "@/pages/LandingPage";
import { LoginPage } from "@/pages/LoginPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { PositionsPage } from "@/pages/PositionsPage";
import { HoldingsPage } from "@/pages/HoldingsPage";
import { PayoffPage } from "@/pages/PayoffPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { AdminStatusPage } from "@/pages/AdminStatusPage";
import { BuilderRoute } from "@/pages/BuilderPage";
import { StockPage } from "@/pages/StockPage";
import { ResearchPage } from "@/pages/ResearchPage";
import { ResearchAdminPage } from "@/pages/ResearchAdminPage";
import { PublicResearchPage } from "@/pages/PublicResearchPage";
import { PublicStockPage } from "@/pages/PublicStockPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { PrivacyPage } from "@/pages/PrivacyPage";
import { TermsPage } from "@/pages/TermsPage";
import { StagingBanner } from "@/components/layout/StagingBanner";
import { isStagingEnvironment } from "@/lib/environment";

export default function App() {
  return (
    <>
      {isStagingEnvironment(import.meta.env.VITE_ENVIRONMENT) && <StagingBanner />}
      <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      {/* Research teaser for visitors; the API answers a bare 404 until GB_RESEARCH_PUBLIC is on. */}
      <Route path="/stocks" element={<PublicResearchPage />} />
      <Route path="/stocks/:symbol" element={<PublicStockPage />} />

      {/* Authenticated shell */}
      <Route element={<AuthGuard />}>
        <Route element={<AppShell />}>
          <Route path="/app" element={<DashboardPage />} />
          <Route path="/app/positions" element={<PositionsPage />} />
          <Route path="/app/holdings" element={<HoldingsPage />} />
          <Route path="/app/payoff" element={<PayoffPage />} />
          <Route path="/app/builder" element={<BuilderRoute />} />
          <Route path="/app/research" element={<ResearchPage />} />
          <Route path="/app/stocks/:symbol" element={<StockPage />} />
          {/* Risk is hidden until it is defined; old bookmarks land on Positions, which carries the margin column. */}
          <Route path="/app/risk" element={<Navigate to="/app/positions" replace />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app/admin" element={<AdminStatusPage />} />
          <Route path="/app/admin/research" element={<ResearchAdminPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
