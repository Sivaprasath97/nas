import { useState, useEffect } from "react";
import { 
  Users, ShieldCheck, AlertCircle, HandCoins, TrendingUp, Settings, 
  Clock, Loader2, Send, ChevronRight, LayoutGrid, History,
  Coins, IndianRupee, CreditCard
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import api from "@/services/api";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const AdminDashboard = () => {
  const queryClient = useQueryClient();
  const [goldRate, setGoldRate] = useState("");
  const [silverRate, setSilverRate] = useState("");
  const [savingRates, setSavingRates] = useState(false);

  // Consolidated Fetch for Dashboard Data
  const { data: dashboardData, isLoading: loading } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: async () => {
      const [
        usersRes, 
        kycRes, 
        paymentsPendingRes, 
        redemptionsRes, 
        liveRatesRes,
        excusesRes,
        schemesRes,
        allPaymentsRes
      ] = await Promise.all([
        api.get("/users"),
        api.get("/kyc"),
        api.get("/payments/pending"),
        api.get("/redemptions"),
        api.get("/live-rates"),
        api.get("/excuses/admin"),
        api.get("/schemes"),
        api.get("/payments/all")
      ]);

      const allUsers = usersRes.data.filter((u: any) => u.role === 'user');
      const pendingKYC = kycRes.data.filter((k: any) => k.status === 'pending');
      const pendingPayments = paymentsPendingRes.data;
      const pendingRedemptions = redemptionsRes.data.filter((r: any) => r.status === 'pending');
      
      // Update local rate states only if not currently editing (basic heuristic)
      if (liveRatesRes.data) {
        const rate = Array.isArray(liveRatesRes.data) ? liveRatesRes.data[0] : liveRatesRes.data;
        if (rate && !goldRate && !silverRate) {
           setGoldRate(rate.gold_per_gram.toString());
           setSilverRate(rate.silver_per_gram.toString());
        }
      }

      const pendingPaymentsCount = pendingPayments.length.toString();
      const pendingRedemptionsCount = pendingRedemptions.length.toString();

      return {
        stats: [
          { label: "Total Members", value: allUsers.length.toString(), icon: Users, color: "text-primary", link: "/admin/users" },
          { label: "Pending KYC", value: pendingKYC.length.toString(), icon: ShieldCheck, color: "text-yellow-600", link: "/admin/kyc" },
          { label: "Pending Payments", value: pendingPaymentsCount, icon: AlertCircle, color: "text-destructive", link: "/admin/approve-payments" },
          { label: "Claims", value: pendingRedemptionsCount, icon: HandCoins, color: "text-success", link: "/admin/redemptions" },
        ],
        kycQueue: pendingKYC.slice(0, 3),
        unpaidExcuses: excusesRes.data.filter((e: any) => e.status === 'pending').slice(0, 2),
        schemes: schemesRes.data,
        allPaymentLogs: allPaymentsRes.data,
        currentRates: liveRatesRes.data,
        recentActivities: [
           ...(pendingPayments.length > 0 ? [{
            text: `New payment of ₹${pendingPayments[0].amount} pending approval from ${pendingPayments[0].enrollment_scheme_id?.user_id?.name || 'User'}`,
            time: formatDistanceToNow(new Date(pendingPayments[0].createdAt), { addSuffix: true }),
            icon: AlertCircle
          }] : []),
          ...(pendingKYC.length > 0 ? [{
            text: `KYC submission from ${pendingKYC[0].user_id?.name || 'User'}`,
            time: formatDistanceToNow(new Date(pendingKYC[0].createdAt), { addSuffix: true }),
            icon: ShieldCheck
          }] : []),
          ...(allUsers.length > 0 ? [{
            text: `${allUsers[0].name} joined the platform`,
            time: formatDistanceToNow(new Date(allUsers[0].createdAt), { addSuffix: true }),
            icon: Users
          }] : [])
        ]
      };
    }
  });

  const handleSaveRates = async () => {
    if (!goldRate || !silverRate) {
      return toast.error("Please enter both gold and silver gram rates");
    }
    setSavingRates(true);
    try {
      await api.post("/live-rates", {
        gold_per_gram: Number(goldRate),
        silver_per_gram: Number(silverRate),
      });
      toast.success("Live rates updated successfully");
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to update rates");
    } finally {
      setSavingRates(false);
    }
  };

  const handleApproveKYC = async (id: string) => {
    try {
      await api.put(`/kyc/${id}/status`, { status: 'approved' });
      toast.success("KYC approved");
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (error) {
      toast.error("Failed to approve KYC");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  const { stats, kycQueue, unpaidExcuses, schemes, allPaymentLogs, recentActivities } = dashboardData || {
    stats: [], kycQueue: [], unpaidExcuses: [], schemes: [], allPaymentLogs: [], recentActivities: []
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-sm text-muted-foreground">Overview of system performance and pending actions.</p>
        </div>
        <Button onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })} variant="outline" size="sm" className="rounded-xl">
           Refresh Data
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((s: any) => (
          <Link key={s.label} to={s.link} className="block group">
            <div className="stat-card flex items-center gap-3 sm:gap-4 bg-card border rounded-2xl p-4 sm:p-5 shadow-sm group-hover:shadow-md group-hover:border-primary/50 transition-all cursor-pointer">
              <div className={`h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-muted group-hover:bg-primary/5 flex items-center justify-center transition-colors ${s.color}`}>
                <s.icon className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div>
                <p className="text-[10px] sm:text-xs uppercase font-bold text-muted-foreground tracking-wider">{s.label}</p>
                <p className="text-lg sm:text-2xl font-black">{s.value}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Rate Overview */}
        <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm overflow-hidden relative">
          <div className="absolute top-0 right-0 w-32 h-32 bg-secondary/5 rounded-bl-full -z-0"></div>
          <h2 className="font-bold mb-6 flex items-center gap-2 text-lg relative z-10">
            <TrendingUp className="h-5 w-5 text-secondary" /> Market Rates
          </h2>
          <div className="grid grid-cols-2 gap-4 mb-6 relative z-10">
            <div className="p-4 bg-secondary/10 rounded-xl border border-secondary/20">
              <p className="text-[10px] font-bold uppercase text-secondary/60 mb-1">Gold (22K/g)</p>
              <div className="flex items-center">
                <span className="text-muted-foreground mr-1">₹</span>
                <input 
                  type="number" 
                  value={goldRate} 
                  onChange={(e) => setGoldRate(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 text-2xl font-black text-secondary w-full"
                />
              </div>
            </div>
            <div className="p-4 bg-muted/50 rounded-xl border">
              <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">Silver (per/g)</p>
              <div className="flex items-center">
                <span className="text-muted-foreground mr-1">₹</span>
                <input 
                  type="number" 
                  value={silverRate} 
                  onChange={(e) => setSilverRate(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 text-2xl font-black text-foreground w-full"
                />
              </div>
            </div>
          </div>
          <div className="flex gap-2 relative z-10">
            <Button 
              onClick={handleSaveRates} 
              disabled={savingRates}
              className="flex-1 h-11 rounded-xl font-bold bg-secondary hover:bg-secondary/90 text-secondary-foreground"
            >
              {savingRates ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Settings className="h-4 w-4 mr-2" />}
              Update Rates
            </Button>
            <Link to="/admin/rates" className="shrink-0">
              <Button variant="outline" className="h-11 w-11 rounded-xl p-0">
                <ChevronRight className="h-5 w-5" />
              </Button>
            </Link>
          </div>
        </div>

        {/* KYC Queue */}
        <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm">
          <h2 className="font-bold mb-5 flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-warning" /> KYC Verification Queue
          </h2>
          <div className="space-y-4">
            {kycQueue.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm italic bg-muted/20 rounded-xl border border-dashed">
                No pending KYC requests.
              </div>
            ) : (
              kycQueue.map((item: any) => (
                <div key={item._id} className="flex items-center justify-between p-4 bg-muted/30 rounded-xl border hover:border-primary/20 transition-all group">
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate group-hover:text-primary transition-colors">{item.user_id?.name || 'Unknown User'}</p>
                    <p className="text-[10px] text-muted-foreground uppercase">{item.id_type} · {new Date(item.createdAt).toLocaleDateString()}</p>
                  </div>
                  <Button size="sm" variant="outline" className="rounded-lg h-8 text-xs font-bold" onClick={() => handleApproveKYC(item._id)}>Verify</Button>
                </div>
              ))
            )}
            {kycQueue.length > 0 && (
              <Link to="/admin/kyc">
                <Button variant="ghost" className="w-full text-xs text-primary font-bold h-8 mt-2">
                  View All Pending KYC <ChevronRight className="h-3 w-3 ml-1" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Unpaid Users (Excuse Requests) */}
      <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex justify-between items-center mb-5">
          <h2 className="font-bold flex items-center gap-2 text-lg">
            <AlertCircle className="h-5 w-5 text-destructive" /> Recent Excuse Requests
          </h2>
        </div>
        
        {unpaidExcuses.length === 0 ? (
          <div className="text-center py-10 bg-muted/10 rounded-2xl border border-dashed">
             <p className="text-muted-foreground text-sm italic">No pending excuse requests at the moment.</p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-3 text-[10px] uppercase font-bold text-muted-foreground tracking-widest pl-2">Name</th>
                    <th className="pb-3 text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Scheme</th>
                    <th className="pb-3 text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Requested For</th>
                    <th className="pb-3 text-[10px] uppercase font-bold text-muted-foreground tracking-widest text-right pr-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {unpaidExcuses.map((ex: any) => (
                    <tr key={ex._id} className="hover:bg-muted/30 transition-all group">
                      <td className="py-4 pl-2">
                        <div className="font-bold text-sm group-hover:text-primary transition-colors">{ex.user_id?.name}</div>
                        <div className="text-[10px] text-muted-foreground truncate max-w-[150px]">{ex.user_id?.email}</div>
                      </td>
                      <td className="py-4">
                        <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 text-[10px] font-bold">
                          {ex.enrollment_scheme_id?.scheme_id?.scheme_name}
                        </Badge>
                      </td>
                      <td className="py-4">
                        <span className="text-xs font-medium">Month {ex.month}, {ex.year}</span>
                      </td>
                      <td className="py-4 text-right pr-2">
                        <Link to="/admin/unpaid">
                          <Button size="sm" variant="outline" className="rounded-lg h-8 text-xs font-bold">
                            <Send className="h-3 w-3 mr-1.5" /> Handle
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile */}
            <div className="sm:hidden space-y-3">
              {unpaidExcuses.map((ex: any) => (
                <div key={ex._id} className="p-4 bg-muted/30 rounded-2xl border space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-bold text-sm tracking-tight">{ex.user_id?.name}</p>
                      <p className="text-[10px] text-muted-foreground">{ex.enrollment_scheme_id?.scheme_id?.scheme_name}</p>
                    </div>
                    <Badge variant="outline" className="text-[10px] bg-primary/5 shadow-none font-bold">M-{ex.month}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-muted-foreground font-bold uppercase italic truncate max-w-[150px] leading-none shrink-0 border-l-2 border-primary/50 pl-2">"{ex.message?.substring(0, 30)}..."</span>
                    <Link to="/admin/unpaid">
                      <Button size="sm" variant="outline" className="h-8 rounded-lg text-[10px] font-bold">Handle Request</Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Schemes Overview */}
      <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex justify-between items-center mb-5">
          <h2 className="font-bold flex items-center gap-2 text-lg">
            <LayoutGrid className="h-5 w-5 text-primary" /> Schemes Overview
          </h2>
          <Link to="/admin/schemes">
            <Button variant="ghost" className="text-xs text-primary font-bold h-8">
              Manage Schemes <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
          </Link>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {schemes.length === 0 ? (
            <div className="col-span-full text-center py-6 text-muted-foreground text-sm italic bg-muted/20 rounded-xl border border-dashed">
              No schemes found.
            </div>
          ) : (
            schemes.slice(0, 6).map((scheme: any) => (
              <div key={scheme._id} className="p-4 bg-muted/30 rounded-2xl border hover:border-primary/20 transition-all group">
                <div className="flex items-start justify-between mb-2">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors">
                    {scheme.metal_type?.toLowerCase().includes('gold') ? <Coins className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                  </div>
                  {/* Scheme type badge removed */}
                </div>
                <h3 className="font-bold text-sm tracking-tight mb-1 truncate">{scheme.scheme_name}</h3>
                <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest leading-tight">{scheme.metal_type}</p>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Payment Logs */}
      <div className="bg-card border rounded-2xl p-5 sm:p-6 shadow-sm overflow-hidden">
        <div className="flex justify-between items-center mb-5">
          <h2 className="font-bold flex items-center gap-2 text-lg">
            <History className="h-5 w-5 text-success" /> Recent Payment Logs
          </h2>
          <Link to="/admin/payment-logs">
            <Button variant="ghost" className="text-xs text-success font-bold h-8">
              Full History <ChevronRight className="h-3 w-3 ml-1" />
            </Button>
          </Link>
        </div>
        
        <div className="overflow-x-auto -mx-5 sm:mx-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 text-left">
                <th className="py-3 px-5 text-[10px] uppercase font-black text-muted-foreground tracking-widest pl-6">Member</th>
                <th className="py-3 px-5 text-[10px] uppercase font-black text-muted-foreground tracking-widest">Scheme</th>
                <th className="py-3 px-5 text-[10px] uppercase font-black text-muted-foreground tracking-widest text-center">Month</th>
                <th className="py-3 px-5 text-[10px] uppercase font-black text-muted-foreground tracking-widest">Amount</th>
                <th className="py-3 px-5 text-[10px] uppercase font-black text-muted-foreground tracking-widest">Method</th>
                <th className="py-3 px-5 text-[10px] uppercase font-black text-muted-foreground tracking-widest text-right pr-6">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y border-b">
              {allPaymentLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted-foreground italic text-sm">No payment logs found.</td>
                </tr>
              ) : (
                allPaymentLogs.slice(0, 5).map((log: any) => {
                  const user = log.enrollment_scheme_id?.user_id;
                  const scheme = log.enrollment_scheme_id?.scheme_id;
                  
                  return (
                    <tr key={log._id} className="hover:bg-muted/20 transition-all group">
                      <td className="py-4 px-5 pl-6">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-[10px]">
                            {user?.name?.charAt(0)}
                          </div>
                          <div>
                            <div className="font-bold text-sm leading-none group-hover:text-primary transition-colors">{user?.name || 'Unknown'}</div>
                            <div className="text-[10px] text-muted-foreground mt-1">{user?.phone || 'No phone'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-5">
                        <div className="text-xs font-bold leading-tight line-clamp-1">{scheme?.scheme_name || 'N/A'}</div>
                        <div className="text-[9px] text-muted-foreground uppercase mt-0.5 tracking-tighter">{scheme?.metal_type}</div>
                      </td>
                      <td className="py-4 px-5 text-center">
                        <Badge variant="secondary" className="h-6 px-2 text-[10px] font-bold rounded-md">{log.month}</Badge>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-1 font-black text-sm text-foreground">
                          <IndianRupee className="h-3 w-3" /> {log.amount.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[9px] font-bold text-success mt-0.5 leading-none">+{log.gram_value}g</div>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                          <CreditCard className="h-3 w-3" /> {log.payment_method}
                        </div>
                        <div className="text-[9px] text-muted-foreground/60 font-mono mt-0.5 truncate max-w-[80px]">{log.transaction_id || '---'}</div>
                      </td>
                      <td className="py-4 px-5 text-right pr-6">
                        <Badge 
                          className={`rounded-full px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest ${
                            log.status === 'approved' ? 'bg-success/15 text-success border-success/20' : 
                            log.status === 'pending' ? 'bg-warning/15 text-warning border-warning/20' : 
                            'bg-destructive/15 text-destructive border-destructive/20'
                          }`}
                          variant="outline"
                        >
                          {log.status === 'approved' ? 'Success' : log.status}
                        </Badge>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
