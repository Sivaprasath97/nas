import { Outlet, Link, useLocation } from "react-router-dom";
import logo from "@/assets/branding/nit.png";

const AuthLayout = () => {
  const location = useLocation();
  const isLogin = location.pathname === "/login";

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-2">
            <img src={logo} alt="NAS Jewellers" className="h-16 w-16 object-contain" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">NAS Jewellers</h1>
        </div>
        <div className="bg-card rounded-lg border shadow-sm p-6">
          <Outlet />
        </div>
        <p className="text-center text-sm text-muted-foreground mt-4">
          {isLogin ? (
            <>Don't have an account? <Link to="/register" className="text-primary font-medium hover:underline">Register</Link></>
          ) : (
            <>Already have an account? <Link to="/login" className="text-primary font-medium hover:underline">Login</Link></>
          )}
        </p>
      </div>
    </div>
  );
};

export default AuthLayout;
