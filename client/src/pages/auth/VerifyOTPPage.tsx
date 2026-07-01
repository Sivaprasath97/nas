import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ShieldCheck, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import api from "@/services/api";
import { toast } from "sonner";

const VerifyOTPPage = () => {
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || "";
  const devOtp = location.state?.devOtp || "";

  useEffect(() => {
    if (devOtp) {
      setOtp(devOtp);
    }
  }, [devOtp]);

  if (!email) {
    navigate("/register");
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) return toast.error("Please enter the OTP");

    setLoading(true);
    try {
      const { data } = await api.post("/auth/verify-otp", { email, otp });
      login(data);
      toast.success("Email verified successfully!");
      
      if (data.role === 'admin') {
        navigate("/admin/dashboard");
      } else {
        navigate("/user");
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-xl font-semibold">Verify Your Email</h2>
        <p className="text-sm text-muted-foreground mt-2">
          We've sent a 6-digit OTP to <span className="font-medium text-foreground">{email}</span>
        </p>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <Label htmlFor="otp">Enter OTP</Label>
          <div className="relative">
            <ShieldCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              id="otp" 
              type="text" 
              placeholder="123456" 
              className="pl-10 text-center tracking-[1em] font-bold" 
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              maxLength={6}
              required
            />
          </div>
        </div>
        
        <Button className="w-full" size="lg" disabled={loading}>
          {loading ? "Verifying..." : "Verify & Sign In"}
        </Button>
      </form>

      <div className="text-center text-sm">
        <p className="text-muted-foreground">
          Didn't receive the code? {" "}
          <button 
            type="button" 
            className="text-primary font-medium hover:underline"
            onClick={async () => {
                try {
                    await api.post("/auth/resend-otp", { email }); // I should probably add this endpoint or just reuse register logic without creating new user
                    toast.success("OTP resent to your email");
                } catch (err) {
                    toast.error("Failed to resend OTP");
                }
            }}
          >
            Resend OTP
          </button>
        </p>
      </div>
    </div>
  );
};

export default VerifyOTPPage;
