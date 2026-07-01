import { useState, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, Gem, HandCoins, AlertCircle, FileText,
  Settings, TrendingUp, ShieldCheck, Menu, X, Bell, Search, ChevronDown, LogOut, User as UserIcon, History, CreditCard, LifeBuoy
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import api from "@/services/api";
import logo from "@/assets/branding/nit.png";
import Footer from "@/components/Footer";
import { getImageUrl } from "@/utils/imageUtils";



const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/admin" },
  { label: "User Management", icon: Users, path: "/admin/users" },
  { label: "Pay Due", icon: CreditCard, path: "/admin/pay-due" },
  { label: "Scheme Management", icon: Gem, path: "/admin/schemes" },
  { label: "Redemption Requests", icon: HandCoins, path: "/admin/redemptions" },
  { label: "Approve Payments", icon: ShieldCheck, path: "/admin/approve-payments" },
  { label: "All Payment Logs", icon: History, path: "/admin/payment-logs" },
  { label: "Unpaid & Excuse", icon: AlertCircle, path: "/admin/unpaid" },
  { label: "Receipt Report", icon: FileText, path: "/admin/receipts" },
  { label: "KYC Verifications", icon: ShieldCheck, path: "/admin/kyc" },
  { label: "Live Rate Config", icon: TrendingUp, path: "/admin/rates" },
  { label: "Charges Config", icon: Settings, path: "/admin/charges" },
  { label: "App Settings", icon: Settings, path: "/admin/settings" },
  { label: "Terms & Conditions", icon: FileText, path: "/admin/terms" },
  { label: "Support Management", icon: LifeBuoy, path: "/admin/support" },
];

interface PendingAlert {
  id: string;
  label: string;
  count: number;
  path: string;
  icon: string;
  color: string;
}

const AdminLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { userInfo, logout } = useAuth();
  const { settings } = useSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const [liveRates, setLiveRates] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notiOpen, setNotiOpen] = useState(false);
  const [pendingCounts, setPendingCounts] = useState<Record<string, number>>({});
  const [pendingAlerts, setPendingAlerts] = useState<PendingAlert[]>([]);

  useEffect(() => {
    const fetchRates = async () => {
      try {
        const { data } = await api.get("/live-rates");
        if (data && data.length > 0) {
          setLiveRates(data[0]);
        }
      } catch (error) {
        console.error("Failed to fetch admin topbar rates", error);
      }
    };
    fetchRates();

    const fetchNotifications = async () => {
      try {
        const { data } = await api.get("/notifications");
        setNotifications(data);
      } catch (error) {
        console.error("Failed to fetch notifications", error);
      }
    };
    fetchNotifications();

    const fetchPendingCounts = async () => {
      try {
        const [paymentsRes, excusesRes, kycRes, redemptionsRes] = await Promise.all([
          api.get("/payments/pending"),
          api.get("/excuses/admin"),
          api.get("/kyc"),
          api.get("/redemptions")
        ]);

        const pendingPayments = Array.isArray(paymentsRes.data) ? paymentsRes.data.length : 0;
        const pendingExcuses = Array.isArray(excusesRes.data) ? excusesRes.data.filter((e: any) => e.status === 'pending').length : 0;
        const pendingKyc = Array.isArray(kycRes.data) ? kycRes.data.filter((k: any) => k.status === 'pending').length : 0;
        const pendingRedemptions = Array.isArray(redemptionsRes.data) ? redemptionsRes.data.filter((r: any) => r.status === 'pending').length : 0;

        setPendingCounts({
          "/admin/approve-payments": pendingPayments,
          "/admin/unpaid": pendingExcuses,
          "/admin/kyc": pendingKyc,
          "/admin/redemptions": pendingRedemptions,
        });

        // Build actionable alerts for bell icon
        const alerts: PendingAlert[] = [];
        if (pendingPayments > 0) {
          alerts.push({ id: 'payments', label: 'Pending Payments', count: pendingPayments, path: '/admin/approve-payments', icon: '💳', color: 'bg-amber-500' });
        }
        if (pendingRedemptions > 0) {
          alerts.push({ id: 'redemptions', label: 'Pending Redemptions', count: pendingRedemptions, path: '/admin/redemptions', icon: '🪙', color: 'bg-blue-500' });
        }
        if (pendingExcuses > 0) {
          alerts.push({ id: 'excuses', label: 'Pending Excuses', count: pendingExcuses, path: '/admin/unpaid', icon: '⚠️', color: 'bg-orange-500' });
        }
        if (pendingKyc > 0) {
          alerts.push({ id: 'kyc', label: 'Pending KYC', count: pendingKyc, path: '/admin/kyc', icon: '🛡️', color: 'bg-emerald-500' });
        }
        setPendingAlerts(alerts);
      } catch (error) {
        console.error("Failed to fetch pending counts", error);
      }
    };
    fetchPendingCounts();

    // Polling for new notifications and pending counts every 30 seconds
    const interval = setInterval(() => {
      fetchNotifications();
      fetchPendingCounts();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleClearAll = async () => {
    try {
      await api.delete("/notifications/clear");
      setNotifications([]);
      setNotiOpen(false);
    } catch (error) {
      console.error("Failed to clear notifications", error);
    }
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } w-64 bg-sidebar text-sidebar-foreground flex flex-col transition-transform duration-300 flex-shrink-0 fixed inset-y-0 left-0 z-40 lg:relative shadow-xl`}
      >
        <div className="flex items-center justify-between px-6 py-8">
          <div className="flex items-center gap-3">
            <img src={logo} alt="Logo" className="h-10 w-10 rounded-lg object-contain" />
            <span className="font-bold text-xl text-sidebar-primary tracking-tight">{settings?.app_name || 'JewelSave'}</span>
          </div>
          <button className="lg:hidden text-sidebar-foreground/50 hover:text-sidebar-foreground" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-2 px-4 space-y-2">
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            const badgeCount = pendingCounts[item.path] || 0;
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
                <span className="flex-1">{item.label}</span>
                {badgeCount > 0 && (
                  <span className="ml-auto h-5 min-w-[20px] px-1.5 bg-destructive text-destructive-foreground text-[10px] font-black flex items-center justify-center rounded-full animate-pulse shadow-sm">
                    {badgeCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 bg-background/50">
        {/* Top Bar */}
        <header className="h-20 bg-card/80 backdrop-blur-md flex items-center justify-between px-4 lg:px-8 flex-shrink-0 sticky top-0 z-30 shadow-sm border-b">
          <div className="flex items-center gap-6">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden text-muted-foreground hover:text-foreground p-2 hover:bg-muted rounded-lg transition-colors">
              <Menu className="h-6 w-6" />
            </button>
            <div className="hidden md:flex items-center gap-3 bg-muted/50 border rounded-xl px-4 py-2.5 focus-within:ring-2 ring-primary/20 transition-all">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input placeholder="Search documents, users..." className="bg-transparent text-sm outline-none w-48" />
            </div>

            {liveRates && (
              <div className="hidden lg:flex items-center gap-3 text-sm font-medium">
                <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-full border border-primary/20">
                  <div className="h-2 w-2 rounded-full bg-yellow-500 animate-pulse" />
                  <span className="text-muted-foreground whitespace-nowrap text-xs">Gold: <span className="text-foreground font-bold">₹{liveRates.gold_per_gram}/g</span></span>
                </div>
                <div className="flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-full border border-primary/20">
                  <div className="h-2 w-2 rounded-full bg-slate-400 animate-pulse" />
                  <span className="text-muted-foreground whitespace-nowrap text-xs">Silver: <span className="text-foreground font-bold">₹{liveRates.silver_per_gram}/g</span></span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <button 
                onClick={() => setNotiOpen(!notiOpen)}
                className={`relative p-2.5 rounded-xl transition-all ${
                  notiOpen ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Bell className="h-5 w-5" />
                {(pendingAlerts.length > 0 || notifications.length > 0) && (
                  <span className="absolute top-1.5 right-1.5 h-5 w-5 bg-destructive text-destructive-foreground text-[9px] font-black flex items-center justify-center rounded-full border-2 border-card animate-pulse">
                    {pendingAlerts.reduce((sum, a) => sum + a.count, 0) + notifications.length}
                  </span>
                )}
              </button>

              {notiOpen && (
                <div
                  className="absolute right-0 top-14 bg-card border rounded-2xl shadow-2xl w-96 z-50 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200"
                  onMouseLeave={() => setNotiOpen(false)}
                >
                  <div className="px-5 py-4 border-b flex items-center justify-between bg-muted/30">
                    <h4 className="text-sm font-bold">Notifications</h4>
                    {notifications.length > 0 && (
                      <button 
                        onClick={handleClearAll}
                        className="text-[10px] font-black uppercase text-primary hover:underline tracking-widest"
                      >
                        Clear All
                      </button>
                    )}
                  </div>

                  {/* Pending Action Items */}
                  {pendingAlerts.length > 0 && (
                    <div className="p-3 border-b bg-destructive/5">
                      <p className="text-[10px] font-black uppercase tracking-widest text-destructive mb-2 px-2">⚡ Action Required</p>
                      <div className="space-y-1.5">
                        {pendingAlerts.map((alert) => (
                          <button
                            key={alert.id}
                            onClick={() => {
                              navigate(alert.path);
                              setNotiOpen(false);
                            }}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-background/80 transition-all group text-left"
                          >
                            <span className="text-lg">{alert.icon}</span>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-bold leading-tight group-hover:text-primary transition-colors">{alert.label}</p>
                              <p className="text-[10px] text-muted-foreground">Click to review</p>
                            </div>
                            <span className={`h-6 min-w-[24px] px-1.5 ${alert.color} text-white text-[10px] font-black flex items-center justify-center rounded-full shadow-sm`}>
                              {alert.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Notification Messages */}
                  <div className="max-h-[280px] overflow-y-auto">
                    {notifications.length === 0 && pendingAlerts.length === 0 ? (
                      <div className="py-10 text-center">
                        <Bell className="h-8 w-8 text-muted-foreground/20 mx-auto mb-2" />
                        <p className="text-xs text-muted-foreground font-medium">No new notifications</p>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="py-6 text-center">
                        <p className="text-[10px] text-muted-foreground font-medium">No recent messages</p>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div 
                          key={n._id} 
                          className="px-5 py-3.5 border-b last:border-0 hover:bg-muted/50 transition-colors cursor-pointer group"
                          onClick={() => {
                            const path = n.type === 'Payment' ? '/admin/approve-payments' :
                                         n.type === 'Redemption' ? '/admin/redemptions' :
                                         n.type === 'Excuse' ? '/admin/unpaid' :
                                         n.type === 'KYC' ? '/admin/kyc' : '/admin';
                            navigate(path);
                            setNotiOpen(false);
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`mt-0.5 h-2 w-2 rounded-full flex-shrink-0 ${
                                n.type === 'Payment' ? 'bg-success' : 
                                n.type === 'Excuse' ? 'bg-orange-500' : 
                                n.type === 'KYC' ? 'bg-blue-500' :
                                n.type === 'Redemption' ? 'bg-violet-500' : 'bg-primary'
                            }`} />
                            <div className="space-y-1 flex-1 min-w-0">
                              <p className="text-xs font-semibold leading-tight group-hover:text-primary transition-colors">{n.message}</p>
                              <p className="text-[10px] text-muted-foreground line-clamp-1">
                                {new Date(n.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                              </p>
                            </div>
                            <ChevronDown className="h-3 w-3 -rotate-90 text-muted-foreground/40 group-hover:text-primary transition-colors flex-shrink-0 mt-1" />
                          </div>
                        </div>
                      ))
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
                  <span className="text-sm font-bold text-foreground capitalize">{userInfo?.name || "Admin"}</span>
                  <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{userInfo?.role || "Staff"}</span>
                </div>
                {userInfo?.image ? (
                  <img
                    src={getImageUrl(userInfo.image)}
                    alt={userInfo.name}
                    className="h-10 w-10 rounded-xl object-cover shadow-lg shadow-primary/10 group-hover:scale-105 transition-all"
                  />
                ) : (
                  <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm shadow-lg shadow-primary/20 group-hover:scale-105 transition-transform">
                    {userInfo?.name?.substring(0, 1).toUpperCase() || "A"}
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
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">Admin Control</p>
                  </div>
                  <Link
                    to="/admin/profile"
                    className="flex items-center gap-3 px-5 py-3 text-sm font-medium hover:bg-muted transition-colors"
                    onClick={() => setProfileOpen(false)}
                  >
                    <UserIcon className="h-4 w-4 text-primary" /> Profile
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

        {/* Content */}
        <main className="flex-1 overflow-y-auto bg-background flex flex-col">
          <div className="flex-1 p-4 lg:p-6">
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

export default AdminLayout;
