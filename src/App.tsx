import { BrowserRouter as Router, Routes, Route } from "react-router";
import SignIn from "./pages/AuthPages/SignIn";
import NotFound from "./pages/OtherPage/NotFound";
import UserProfiles from "./pages/UserProfiles";
import Videos from "./pages/UiElements/Videos";
import Images from "./pages/UiElements/Images";
import Alerts from "./pages/UiElements/Alerts";
import Badges from "./pages/UiElements/Badges";
import Avatars from "./pages/UiElements/Avatars";
import Buttons from "./pages/UiElements/Buttons";
import LineChart from "./pages/Charts/LineChart";
import BarChart from "./pages/Charts/BarChart";
import {
  STLDParsing,
  SOSParsing,
  SalesRegisterCalculation,
  ProductMixCalculation,
  ReParseSTLD,
  RecalculateReports,
} from "./pages/ParsingAndSyncing";
import Calendar from "./pages/Calendar";
import BasicTables from "./pages/Tables/BasicTables";
import FormElements from "./pages/Forms/FormElements";
import Blank from "./pages/Blank";
import AppLayout from "./layout/AppLayout";
import { ScrollToTop } from "./components/common/ScrollToTop";
import Home from "./pages/Dashboard/Home";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import Users from "./pages/Users";
import AccountSettings from "./pages/AccountSettings";
import Reports from "./pages/Reports";
import SalesRegister from "./pages/Reports/SalesRegister";
import SOSReports from "./pages/Reports/SOSReports";
import SOSReportsResult from "./pages/Reports/SOSReports/Result";
import MTDCompReport from "./pages/Reports/MTDCompReport";
import MTDCompReportResult from "./pages/Reports/MTDCompReport/Result";
import MTDCompReportNew from "./pages/Reports/MTDCompReportNew";
import MTDCompReportNewResult from "./pages/Reports/MTDCompReportNew/Result";
import SPODCompReport from "./pages/Reports/SPODCompReport";
import SPODCompReportResult from "./pages/Reports/SPODCompReport/Result";
import SalesProductMixGMLite from "./pages/Reports/SalesProductMixGMLite";
import { PlannedGCsAndSalesForm, PlannedGCsAndSalesList } from "./pages/PlanningAndEstimates";
import { MasterStores } from "./pages/Masters";
import { Top10OverallSales } from "./pages/Dashboard/Graphs";

export default function App() {
  return (
    <>
      <Router>
        <ScrollToTop />
        <Routes>
          
          <Route path="/signin" element={<SignIn />} />
          {/* Dashboard Layout */}
          <Route element={<ProtectedRoute />}>
          <Route path="/reports/sos-reports/result" element={<SOSReportsResult />} />
          <Route path="/reports/mtd-comp-report/result" element={<MTDCompReportResult />} />
          <Route path="/reports/mtd-comp-report-new/result" element={<MTDCompReportNewResult />} />
          <Route path="/reports/spod-comp-report/result" element={<SPODCompReportResult />} />
          <Route element={<AppLayout />}>
            {/* Home Route - Shows Home if logged in, SignIn otherwise */}
            <Route path="/" element={<Home />} />
            <Route path="/users" element={<Users />} />
            {/* Others Page */}
            <Route path="/profile" element={<UserProfiles />} />
            <Route path="/account-settings" element={<AccountSettings />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/blank" element={<Blank />} />

            {/* Forms */}
            <Route path="/form-elements" element={<FormElements />} />

            {/* Tables */}
            <Route path="/basic-tables" element={<BasicTables />} />

            {/* Ui Elements */}
            <Route path="/alerts" element={<Alerts />} />
            <Route path="/avatars" element={<Avatars />} />
            <Route path="/badge" element={<Badges />} />
            <Route path="/buttons" element={<Buttons />} />
            <Route path="/images" element={<Images />} />
            <Route path="/videos" element={<Videos />} />

            {/* Charts */}
            <Route path="/line-chart" element={<LineChart />} />
            <Route path="/bar-chart" element={<BarChart />} />
            <Route path="/graphs/top-10-overall-sales" element={<Top10OverallSales />} />
            {/* Parsing and Syncing */}
            <Route path="/stld-parsing" element={<STLDParsing />} />
            <Route path="/sos-parsing" element={<SOSParsing />} />
            <Route path="/sales-register-calculation" element={<SalesRegisterCalculation />} />
            <Route path="/product-mix-calculation" element={<ProductMixCalculation />} />
            <Route path="/re-parse-stld" element={<ReParseSTLD />} />
            <Route path="/recalculate-reports" element={<RecalculateReports />} />

            {/* Reports */}
            <Route path="/reports" element={<Reports />} />
            <Route path="/reports/sales-register" element={<SalesRegister />} />
            <Route path="/reports/sos-reports" element={<SOSReports />} />
            <Route path="/reports/mtd-comp-report" element={<MTDCompReport />} />
            <Route path="/reports/mtd-comp-report-new" element={<MTDCompReportNew />} />
            <Route path="/reports/spod-comp-report" element={<SPODCompReport />} />
            <Route path="/reports/sales-product-mix-gmlite" element={<SalesProductMixGMLite />} />

            {/* Planning & Estimates */}
            <Route path="/planning-estimates/planned-gcs-sales" element={<PlannedGCsAndSalesList />} />
            <Route path="/planning-estimates/planned-gcs-sales/add" element={<PlannedGCsAndSalesForm />} />
            <Route path="/planning-estimates/planned-gcs-sales/edit/:plannedSalesId" element={<PlannedGCsAndSalesForm />} />

            {/* Master */}
            <Route path="/master/stores" element={<MasterStores />} />
          </Route>
          </Route>

          {/* Fallback Route */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Router>
    </>
  );
}
