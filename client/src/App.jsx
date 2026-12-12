import { Route, Routes } from "react-router";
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
  return (
    <>
      <Header />
      <Routes>
        <Route index element={<Home />} />
        <Route path="login" element={<Account key="login" />} />
        <Route path="register" element={<Account key="register" register />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="dashboard" element={<Applications />} />
            <Route path="applications" element={<Applications />} />
            <Route path="applications/new" element={<AddApplication />} />
            <Route path="applications/:id" element={<ApplicationDetails />} />
            <Route path="applications/:id/edit" element={<EditApplication />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
