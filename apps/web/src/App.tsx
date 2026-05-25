import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Frame } from "./layout/Frame";
import { EmployeesPage } from "./pages/Employees";
import { HrCertificatesPage } from "./pages/HrCertificates";
import { HrChangesPage } from "./pages/HrChanges";
import { Home } from "./pages/Home";
import { MyBidsPage } from "./pages/MyBids";
import { CertificateUploadPage } from "./pages/CertificateUpload";
import { ProjectsPage } from "./pages/Projects";
import { ProjectDetailPage } from "./pages/ProjectDetail";
import { MobileUploadPage } from "./pages/MobileUpload";
import { HrOverviewPage } from "./pages/HrOverview";
import { CompanyLicensesPage } from "./pages/CompanyLicenses";
import { CertificatesLedgerPage } from "./pages/CertificatesLedger";
import { LoginPage } from "./pages/Login";
import { RegisterPage } from "./pages/Register";
import { AccountManagementPage } from "./pages/AccountManagement";
import { BidsManagementPage } from "./pages/BidsManagement";
import { ApprovalsPage } from "./pages/Approvals";
import { ApprovalDetailPage } from "./pages/ApprovalDetail";
import { MessagesCenterPage } from "./pages/MessagesCenter";
import { AuthProvider, useAuth } from "./user";
import { getMyProjects } from "./api";
import { useEffect, useState } from "react";

function RequireAuth(props: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div>加载中...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return props.children;
}

function RoleLanding() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === "admin") return <Navigate to="/account-management" replace />;
  if (user.role === "boss") return <Navigate to="/hr" replace />;
  if (user.role === "hr") return <Navigate to="/hr" replace />;
  return <Home />;
}

function RequireAdmin() {
  const { user, loading } = useAuth();
  if (loading) return <div>加载中...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireNotAdmin() {
  const { user, loading } = useAuth();
  if (loading) return <div>加载中...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === "admin") return <Navigate to="/account-management" replace />;
  return <Outlet />;
}

function RequireHr() {
  const { user, loading } = useAuth();
  if (loading) return <div>加载中...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "hr" && user.role !== "boss") return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireBossOrManager() {
  const { user, loading } = useAuth();
  if (loading) return <div>加载中...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "boss" && user.role !== "manager") return <Navigate to="/" replace />;
  return <Outlet />;
}

function RequireBidsManagement() {
  const { user, loading } = useAuth();
  const [checking, setChecking] = useState(false);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) return;
    if (user.role !== "manager") {
      setAllowed(false);
      return;
    }

    setChecking(true);
    void (async () => {
      try {
        const list = await getMyProjects();
        const ok = list.some((p: any) => p?.projectManager === user.id);
        setAllowed(ok);
      } catch {
        setAllowed(false);
      } finally {
        setChecking(false);
      }
    })();
  }, [loading, user]);

  if (loading || checking) return <div>加载中...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowed) return <Navigate to="/" replace />;
  return <Outlet />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/mobile-upload" element={<MobileUploadPage />} />
          <Route
            element={
              <RequireAuth>
                <Frame />
              </RequireAuth>
            }
          >
            <Route path="/" element={<RoleLanding />} />

            <Route element={<RequireAdmin />}>
              <Route path="/account-management" element={<AccountManagementPage />} />
              <Route path="*" element={<Navigate to="/account-management" replace />} />
            </Route>

            <Route element={<RequireNotAdmin />}>
              <Route element={<RequireHr />}>
                <Route path="/hr" element={<HrOverviewPage />} />
                <Route path="/employees" element={<EmployeesPage />} />
                <Route path="/hr-certificates" element={<HrCertificatesPage />} />
                <Route path="/hr-changes" element={<HrChangesPage />} />
              </Route>
              <Route element={<RequireBossOrManager />}>
                <Route path="/licenses-company" element={<CompanyLicensesPage />} />
              </Route>
              <Route element={<RequireBidsManagement />}>
                <Route path="/bids-management" element={<BidsManagementPage />} />
              </Route>
              <Route path="/approvals" element={<ApprovalsPage />} />
              <Route path="/approvals/:id" element={<ApprovalDetailPage />} />
              <Route path="/messages" element={<MessagesCenterPage />} />
              <Route path="/certificates-ledger" element={<CertificatesLedgerPage />} />
              <Route path="/my-bids" element={<MyBidsPage />} />
              <Route path="/certificate-upload" element={<CertificateUploadPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/:id" element={<ProjectDetailPage />} />
              <Route path="*" element={<RoleLanding />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
