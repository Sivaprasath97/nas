import { useState, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Gem, Home, LayoutGrid, CreditCard, FileText, HandCoins, ShieldCheck,
  Menu, X, Bell, Search, ChevronDown, User as UserIcon, LogOut, Receipt, History,
  AlertTriangle, Check, LifeBuoy
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import api from "@/services/api";
import { Badge } from "@/components/ui/badge";
import logo from "@/assets/branding/nit.png";
import Footer from "@/components/Footer";
import { getImageUrl } from "@/utils/imageUtils";



const UserLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dbNotifications, setDbNotifications] = useState<any[]>([]);
  const [notiOpen, setNotiOpen] = useState(false);
  const { userInfo, logout } = useAuth();
  const { settings } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const [liveRates, setLiveRates] = useState<any>(null);
  const [hasEnrollment, setHasEnrollment] = useState(false);
  const [kycData, setKycData] = useState<any>(null);

  useEffect(() => {
    const fetchRatesAndEnrollment = async () => {
      if (!userInfo) return;
      try {
        const [ratesRes, enrollmentsRes, kycRes, notifRes] = await Promise.all([
          api.get("/live-rates"),
          api.get("/enrollments/my"),
          api.get("/kyc/me"),
          api.get("/notifications")
        ]);

        if (ratesRes.data) {
          const rates = Array.isArray(ratesRes.data) ? ratesRes.data[0] : ratesRes.data;
          setLiveRates(rates);
        }

        setHasEnrollment(Array.isArray(enrollmentsRes.data) && enrollmentsRes.data.length > 0);
        setKycData(kycRes.data || { status: 'not_submitted' });
        setDbNotifications(notifRes.data || []);
      } catch (error) {
        console.error("Failed to fetch topbar data", error);
        setKycData({ status: 'not_submitted' });
      }
    };
    fetchRatesAndEnrollment();

    const interval = setInterval(async () => {
      try {
        const { data } = await api.get("/notifications");
        setDbNotifications(data);
      } catch (e) {}
    }, 30000);

    return () => clearInterval(interval);
  }, [userInfo]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const handleClearAll = async () => {
    try {
      await api.delete("/notifications/clear");
      setDbNotifications([]);
      setNotiOpen(false);
    } catch (error) {
      console.error("Failed to clear notifications", error);
    }
  };

  const navItems = [
    { label: "Dashboard", icon: Home, path: "/user" },
    { label: "Schemes", icon: LayoutGrid, path: "/user/schemes" },
    { label: "My Chits", icon: Receipt, path: "/user/chits" },
    { label: "Payments", icon: CreditCard, path: "/user/payments" },
    { label: "Receipts", icon: FileText, path: "/user/receipts" },
    { label: "Redemptions", icon: HandCoins, path: "/user/redemptions" },
    { label: "Profile", icon: UserIcon, path: "/user/profile" },
    { label: "Support", icon: LifeBuoy, path: "/user/support" },
  ];

  const getMergedNotifications = () => {
    const list = [...dbNotifications.map(n => ({
      id: n._id,
      title: n.type || 'Update',
      message: n.message,
      icon: n.type === 'KYC' ? ShieldCheck : n.type === 'Payment' ? CreditCard : n.type === 'Excuse' ? AlertTriangle : Bell,
      color: n.type === 'KYC' ? 'text-blue-500' : n.type === 'Payment' ? 'text-emerald-500' : n.type === 'Excuse' ? 'text-amber-500' : 'text-primary',
      bg: n.type === 'KYC' ? 'bg-blue-500/10' : n.type === 'Payment' ? 'bg-emerald-500/10' : n.type === 'Excuse' ? 'bg-amber-500/10' : 'bg-primary/10',
      link: n.type === 'Payment' ? '/user/payments' : n.type === 'Redemption' ? '/user/redemptions' : n.type === 'KYC' ? '/user/profile' : '/user'
    }))];

    if (kycData) {
      switch (kycData.status) {
        case 'not_submitted':
          list.push({
            id: 'kyc-reminder',
            title: 'KYC Required',
            message: 'Please complete your KYC to start enrolling in schemes.',
            icon: ShieldCheck,
            color: 'text-amber-500',
            bg: 'bg-amber-500/10',
            link: '/user/profile'
          });
          break;
        case 'pending':
          list.push({
            id: 'kyc-pending',
            title: 'KYC Under Review',
            message: 'Our admin is reviewing your documents. We\'ll notify you soon.',
            icon: History,
            color: 'text-blue-500',
            bg: 'bg-blue-500/10',
            link: '/user/profile'
          });
          break;
        case 'rejected':
          list.push({
            id: 'kyc-rejected',
            title: 'KYC Rejected',
            message: kycData.admin_comments || 'Please check and re-submit your KYC documents.',
            icon: AlertTriangle,
            color: 'text-destructive',
            bg: 'bg-destructive/10',
            link: '/user/profile'
          });
          break;
      }
    }
    return list;
  };

  const notifications = getMergedNotifications();
  const kycStatus = kycData?.status || 'not_submitted';

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } w-64 bg-sidebar text-sidebar-foreground flex flex-col transition-all duration-300 ease-in-out flex-shrink-0 fixed inset-y-0 left-0 z-40 lg:relative shadow-2xl`}
      >
        <div className="flex items-center justify-between px-6 py-8">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Logo" className="h-10 w-10 rounded-xl object-contain" />
            <span className="font-bold text-xl text-sidebar-primary tracking-tight">{settings?.app_name || 'JewelSave'}</span>
          </div>
          <button className="lg:hidden text-sidebar-foreground/50 hover:text-sidebar-foreground" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-2 px-4 space-y-2">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-lg shadow-black/20"
                    : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  }`}
              >
                <item.icon className={`h-5 w-5 flex-shrink-0 ${active ? "text-sidebar-primary" : ""}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-20 bg-card/80 backdrop-blur-md flex items-center justify-between px-4 lg:px-8 flex-shrink-0 sticky top-0 z-30 border-b shadow-sm">
          <div className="flex items-center gap-6">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden text-muted-foreground hover:text-foreground p-2 hover:bg-muted rounded-xl transition-colors">
              <Menu className="h-6 w-6" />
            </button>
            <div className="hidden lg:flex items-center gap-4 text-sm font-medium">
              {hasEnrollment && liveRates && (
                <>
                  <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-full border">
                    <TrendingUpIcon className="h-4 w-4 text-primary" />
                    <span className="text-muted-foreground whitespace-nowrap">Gold: <span className="text-foreground font-bold">₹{liveRates.gold_per_gram}/g</span></span>
                  </div>
                  <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-full border">
                    <TrendingUpIcon className="h-4 w-4 text-primary" />
                    <span className="text-muted-foreground whitespace-nowrap">Silver: <span className="text-foreground font-bold">₹{liveRates.silver_per_gram}/g</span></span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {kycStatus !== 'approved' && (
              <div className="hidden md:flex items-center gap-2 bg-amber-500/10 text-amber-600 px-4 py-2 rounded-xl border border-amber-500/20 text-xs font-bold animate-pulse">
                <ShieldCheck className="h-4 w-4" />
                KYC Not Verified. Please complete your KYC.
              </div>
            )}
            {kycStatus === 'approved' && (
              <div className="hidden md:flex items-center gap-2 bg-emerald-500/10 text-emerald-600 px-4 py-2 rounded-xl border border-emerald-500/20 text-xs font-bold">
                <ShieldCheck className="h-4 w-4" />
                KYC Verified. You can now enroll in schemes.
              </div>
            )}
            <div className="relative">
              <button 
                onClick={() => {
                  setNotiOpen(!notiOpen);
                  setProfileOpen(false);
                }}
                className={`relative p-2.5 rounded-xl transition-all ${notiOpen ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
              >
                <Bell className="h-5 w-5" />
                {notifications.length > 0 && (
                  <span className="absolute top-2 right-2 h-4 w-4 bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-card">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notiOpen && (
                <div 
                  className="absolute right-0 top-14 bg-card border rounded-2xl shadow-2xl py-2 w-80 z-50 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200"
                  onMouseLeave={() => setNotiOpen(false)}
                >
                  <div className="px-5 py-3 border-b flex justify-between items-center bg-muted/20">
                    <p className="text-xs font-bold text-foreground uppercase tracking-widest">Notifications</p>
                    <div className="flex items-center gap-2">
                       {notifications.length > 0 && <Badge variant="secondary" className="text-[10px]">{notifications.length}</Badge>}
                       {dbNotifications.length > 0 && (
                          <button onClick={handleClearAll} className="text-[10px] font-black uppercase text-primary hover:underline tracking-widest ml-2">Clear All</button>
                       )}
                    </div>
                  </div>
                  <div className="max-h-[400px] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-5 py-8 text-center">
                        <Bell className="h-10 w-10 text-muted-foreground/20 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">Catch up time! No new notifications.</p>
                      </div>
                    ) : (
                      <div className="divide-y">
                        {notifications.map((notif) => (
                          <Link 
                            key={notif.id} 
                            to={notif.link}
                            onClick={() => setNotiOpen(false)}
                            className="flex gap-4 px-5 py-4 hover:bg-muted/50 transition-colors group"
                          >
                            <div className={`h-10 w-10 shrink-0 rounded-full ${notif.bg} flex items-center justify-center`}>
                              <notif.icon className={`h-5 w-5 ${notif.color}`} />
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-bold group-hover:text-primary transition-colors">{notif.title}</p>
                              <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{notif.message}</p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="h-10 w-px bg-border mx-1 hidden sm:block"></div>

            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-3 p-1.5 pl-3 hover:bg-muted rounded-xl transition-all group"
              >
                <div className="flex flex-col items-end hidden md:flex">
                  <span className="text-sm font-bold text-foreground capitalize">{userInfo?.name}</span>
                  <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Customer</span>
                </div>
                {userInfo?.image ? (
                  <img
                    src={getImageUrl(userInfo.image)}
                    alt={userInfo.name}
                    className="h-10 w-10 rounded-xl object-cover shadow-lg shadow-primary/10 group-hover:scale-105 transition-all"
                  />
                ) : (
                  <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm shadow-lg shadow-primary/20 group-hover:scale-105 transition-transform">
                    {userInfo?.name?.substring(0, 1).toUpperCase()}
                  </div>
                )}
                <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${profileOpen ? "rotate-180" : ""}`} />
              </button>

              {profileOpen && (
                <div
                  className="absolute right-0 top-14 bg-card border rounded-2xl shadow-2xl py-3 w-56 z-50 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200"
                  onMouseLeave={() => setProfileOpen(false)}
                >
                  <div className="px-5 py-2 mb-2 border-b">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Account Settings</p>
                  </div>
                  <Link
                    to="/user/profile"
                    className="flex items-center gap-3 px-5 py-3 text-sm font-medium hover:bg-muted transition-colors"
                    onClick={() => setProfileOpen(false)}
                  >
                    <UserIcon className="h-4 w-4 text-primary" /> Profile Details
                  </Link>
                  <div className="h-px bg-border my-2"></div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-5 py-3 text-sm font-bold hover:bg-destructive/5 text-destructive transition-colors"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Page Content */}
        <main className="flex-1 overflow-y-auto flex flex-col">
          <div className="flex-1 p-4 lg:p-10 pb-24 md:pb-10">
            <Outlet />
          </div>
          <div className="sticky bottom-0 z-20 mt-auto bg-sidebar border-t border-sidebar-border/20 shadow-[0_-4px_10px_rgba(0,0,0,0.1)]">
            <Footer />
          </div>
        </main>
      </div>
    </div>
  );
};

// Helper component for the trending rate icons
const TrendingUpIcon = ({ className }: { className?: string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
);

export default UserLayout;
