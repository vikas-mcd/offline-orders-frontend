import { Navigate, Outlet } from "react-router";
import { isUserLoggedIn } from "../../lib/authSession";

export default function ProtectedRoute() {
  return isUserLoggedIn() ? <Outlet /> : <Navigate to="/signin" replace />;
}