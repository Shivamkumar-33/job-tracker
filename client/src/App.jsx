import { Route, Routes, useLocation } from "react-router";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import DashboardLayout, { Header } from "./layouts/DashboardLayout.jsx";
import Account from "./pages/Account.jsx";
import AddApplication from "./pages/AddApplication.jsx";
import ApplicationDetails from "./pages/ApplicationDetails.jsx";
import Applications from "./pages/Applications.jsx";
import EditApplication from "./pages/EditApplication.jsx";
import Home from "./pages/Home.jsx";
import NotFound from "./pages/NotFound.jsx";

export default function App() {
  const { pathname } = useLocation();
  return (
    <>
      {pathname !== "/" && <Header />}

      <Routes>
        <Route index element={<Home />} />
        <Route path="login" element={<Account key="login" />} />
        <Route path="register" element={<Account key="register" isRegistering />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="dashboard" element={<Applications showDashboard />} />

            <Route path="applications">
              <Route index element={<Applications />} />
              <Route path="new" element={<AddApplication />} />
              <Route path=":id" element={<ApplicationDetails />} />
              <Route path=":id/edit" element={<EditApplication />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
