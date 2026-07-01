import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "./context/AuthContext";

import AuthLayout from "./layouts/AuthLayout";
import AdminLayout from "./layouts/AdminLayout";
import UserLayout from "./layouts/UserLayout";

import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import VerifyOTPPage from "./pages/auth/VerifyOTPPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";

import AdminDashboard from "./pages/admin/AdminDashboard";
import UserManagement from "./pages/admin/UserManagement";
import SchemeManagement from "./pages/admin/SchemeManagement";
import SchemeDetail from "./pages/admin/SchemeDetail";
import RedemptionRequests from "./pages/admin/RedemptionRequests";
import ReceiptReport from "./pages/admin/ReceiptReport";
import KYCVerification from "./pages/admin/KYCVerification";
import LiveRateConfig from "./pages/admin/LiveRateConfig";
import ChargesConfig from "./pages/admin/ChargesConfig";
import AppSettings from "./pages/admin/AppSettings";
import StaffDashboard from "./pages/admin/StaffDashboard";
import ManagerDashboard from "./pages/admin/ManagerDashboard";
import ApproveSchemeAmount from "./pages/admin/ApproveSchemeAmount";
import AllPaymentLogs from "./pages/admin/AllPaymentLogs";
import UnpaidManagement from "./pages/admin/UnpaidManagement";
import PayDueManagement from "@/pages/admin/PayDueManagement";
import TermsManagement from "./pages/admin/TermsManagement";
import SupportManagement from "./pages/admin/SupportManagement";

import UserDashboard from "./pages/user/UserDashboard";
import SchemesPage from "./pages/user/SchemesPage";
import EnrollmentPage from "./pages/user/EnrollmentPage";
import MyChitsPage from "./pages/user/MyChitsPage";
import PaymentsPage from "./pages/user/PaymentsPage";
import UserReceiptsPage from "./pages/user/UserReceiptsPage";
import UserRedemptionsPage from "./pages/user/UserRedemptionsPage";
import KYCUploadPage from "./pages/user/KYCUploadPage";
import ProfilePage from "./pages/user/ProfilePage";
import SupportPage from "./pages/user/SupportPage";

import EnrolledSchemeDetail from "./pages/user/EnrolledSchemeDetail";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      staleTime: 60000,
      retry: 2,
    }
  }
});

const ProtectedRoute = ({ children, role }: { children: React.ReactNode, role?: string }) => {
  const { userInfo } = useAuth();
  if (!userInfo) return <Navigate to="/login" replace />;
  if (role && userInfo.role !== role) {
    return <Navigate to={userInfo.role === 'admin' ? "/admin" : "/user"} replace />;
  }
  return <>{children}</>;
};

const App = () => {
  const { userInfo } = useAuth();

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            {/* Home handler */}
            <Route path="/" element={
              userInfo ? (
                <Navigate to={userInfo.role === 'admin' ? "/admin" : "/user"} replace />
              ) : (
                <Navigate to="/login" replace />
              )
            } />

            {/* Auth Routes */}
            <Route element={<AuthLayout />}>
              <Route path="/login" element={!userInfo ? <LoginPage /> : <Navigate to={userInfo.role === 'admin' ? "/admin" : "/user"} replace />} />
              <Route path="/register" element={!userInfo ? <RegisterPage /> : <Navigate to={userInfo.role === 'admin' ? "/admin" : "/user"} replace />} />
              <Route path="/verify-otp" element={<VerifyOTPPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>

            {/* Admin Routes */}
            <Route path="/admin" element={<ProtectedRoute role="admin"><AdminLayout /></ProtectedRoute>}>
              <Route index element={<AdminDashboard />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="users" element={<UserManagement />} />
              <Route path="schemes" element={<SchemeManagement />} />
              <Route path="schemes/:id" element={<SchemeDetail />} />
              <Route path="redemptions" element={<RedemptionRequests />} />
              <Route path="receipts" element={<ReceiptReport />} />
              <Route path="kyc" element={<KYCVerification />} />
              <Route path="rates" element={<LiveRateConfig />} />
              <Route path="charges" element={<ChargesConfig />} />
              <Route path="settings" element={<AppSettings />} />
              <Route path="staff" element={<StaffDashboard />} />
              <Route path="manager" element={<ManagerDashboard />} />
              <Route path="approve-payments" element={<ApproveSchemeAmount />} />
              <Route path="payment-logs" element={<AllPaymentLogs />} />
              <Route path="unpaid" element={<UnpaidManagement />} />
              <Route path="pay-due" element={<PayDueManagement />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="terms" element={<TermsManagement />} />
              <Route path="support" element={<SupportManagement />} />
            </Route>

            {/* User Routes */}
            <Route path="/user" element={<ProtectedRoute role="user"><UserLayout /></ProtectedRoute>}>
              <Route index element={<UserDashboard />} />
              <Route path="schemes" element={<SchemesPage />} />
              <Route path="enroll/:schemeId" element={<EnrollmentPage />} />
              <Route path="chits" element={<MyChitsPage />} />
              <Route path="chits/:id" element={<EnrolledSchemeDetail />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="receipts" element={<UserReceiptsPage />} />
              <Route path="redemptions" element={<UserRedemptionsPage />} />
              <Route path="kyc" element={<KYCUploadPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="support" element={<SupportPage />} />
            </Route>

            {/* Dashboard Redirects */}
            <Route path="/dashboard" element={
               <ProtectedRoute>
                  {userInfo?.role === 'admin' ? <Navigate to="/admin" replace /> : <Navigate to="/user" replace />}
               </ProtectedRoute>
            } />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
