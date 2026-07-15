import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router";
import { ScrollToTop } from "./components/common/ScrollToTop";
import {
  clearAuthSession,
  getLoginRouteForRole,
  getStoredUserRole,
  isUserLoggedIn,
  type UserRole,
} from "./lib/authSession";
import DcSignIn from "./pages/AuthPages/DcSignIn";
import DcHomePage from "./pages/DC";
import DcOrderDetailPage from "./pages/DC/OrderDetail";
import SignIn from "./pages/AuthPages/SignIn";
import StoreHomePage from "./pages/Store";
import StorePreviousOrdersPage from "./pages/Store/PreviousOrders";

function RoleProtectedRoute({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  if (!isUserLoggedIn()) {
    return <Navigate to={getLoginRouteForRole(allowedRole)} replace />;
  }

  const currentRole = getStoredUserRole();
  if (currentRole !== allowedRole) {
    clearAuthSession();
    return <Navigate to={getLoginRouteForRole(allowedRole)} replace />;
  }

  return <>{children}</>;
}

function LoginRedirect({ role }: { role: UserRole }) {
  if (!isUserLoggedIn()) {
    return role === "dc" ? <DcSignIn /> : <SignIn />;
  }

  const currentRole = getStoredUserRole();
  if (!currentRole) {
    clearAuthSession();
    return role === "dc" ? <DcSignIn /> : <SignIn />;
  }

  return <Navigate to={currentRole === "dc" ? "/dc/home" : "/home"} replace />;
}

export default function App() {
  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LoginRedirect role="restaurant" />} />
        <Route path="/dc" element={<LoginRedirect role="dc" />} />
        <Route path="/home" element={<RoleProtectedRoute allowedRole="restaurant"><StoreHomePage /></RoleProtectedRoute>} />
        <Route path="/home/previous-orders" element={<RoleProtectedRoute allowedRole="restaurant"><StorePreviousOrdersPage /></RoleProtectedRoute>} />
        <Route path="/dc/home" element={<RoleProtectedRoute allowedRole="dc"><DcHomePage /></RoleProtectedRoute>} />
        <Route path="/dc/orders/:orderId" element={<RoleProtectedRoute allowedRole="dc"><DcOrderDetailPage /></RoleProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}
