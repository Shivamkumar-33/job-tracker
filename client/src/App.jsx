import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import DashboardLayout from "./layouts/DashboardLayout.jsx";
import Account from "./pages/Account.jsx";
import AddApplication from "./pages/AddApplication.jsx";
import ApplicationDetails from "./pages/ApplicationDetails.jsx";
import Applications from "./pages/Applications.jsx";
import EditApplication from "./pages/EditApplication.jsx";
import Home from "./pages/Home.jsx";
import NotFound from "./pages/NotFound.jsx";

const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const FollowUps = lazy(() => import("./pages/FollowUps.jsx"));
const Interviews = lazy(() => import("./pages/Interviews.jsx"));
const Kanban = lazy(() => import("./pages/Kanban.jsx"));

export default function App() {
  return (
    <Suspense
      fallback={
        <p className="center-card panel" role="status">
          Loading page…
        </p>
      }
    >
      <Routes>
        <Route index element={<Home />} />
        <Route path="login" element={<Account key="login" />} />
        <Route path="register" element={<Account key="register" register />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="applications" element={<Applications />} />
            <Route path="applications/new" element={<AddApplication />} />
            <Route path="applications/:id" element={<ApplicationDetails />} />
            <Route path="applications/:id/edit" element={<EditApplication />} />
            <Route path="kanban" element={<Kanban />} />
            <Route path="interviews" element={<Interviews />} />
            <Route path="follow-ups" element={<FollowUps />} />
            <Route path="analytics" element={<Analytics />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
