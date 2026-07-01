import { useState, useEffect } from "react";
import { 
  History, Search, IndianRupee, CreditCard, ChevronRight, Loader2,
  Filter, ArrowLeft
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import api from "@/services/api";
import { toast } from "sonner";
import { format } from "date-fns";

const AllPaymentLogs = () => {
  const [loading, setLoading] = useState(true);
  const [logs, setLogs] = useState<any[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/payments/all");
      setLogs(data);
    } catch (error) {
      console.error("Failed to fetch payment logs", error);
      toast.error("Failed to load payment history");
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter((log) => {
    const user = log.enrollment_scheme_id?.user_id;
    const nameMatch = user?.name?.toLowerCase().includes(search.toLowerCase());
    const phoneMatch = user?.phone?.includes(search);
    return nameMatch || phoneMatch;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <Link to="/admin" className="p-2 hover:bg-muted rounded-lg transition-colors lg:hidden">
                <ArrowLeft className="h-5 w-5" />
            </Link>
            <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
                <div className="p-2 rounded-xl bg-success/10 text-success">
                <History className="h-7 w-7" />
                </div>
                Payment History
            </h1>
          </div>
          <p className="text-muted-foreground font-medium">Complete audit trail of all scheme payments and transactions.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative w-full sm:max-w-md group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
          <Input
            placeholder="Search by member name or phone..."
            className="pl-12 h-14 rounded-2xl border-2 focus:ring-primary/20 bg-muted/20"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-muted-foreground bg-muted/30 px-4 py-2 rounded-xl">
          <Filter className="h-4 w-4" />
          <span>Total Logs: {filteredLogs.length}</span>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-card border-2 rounded-[2.5rem] overflow-hidden shadow-xl shadow-black/5">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[1100px]">
            <thead>
              <tr className="bg-muted/50 text-left border-b-2">
                <th className="py-5 px-6 text-[10px] uppercase font-black text-muted-foreground tracking-widest pl-8">Member Information</th>
                <th className="py-5 px-6 text-[10px] uppercase font-black text-muted-foreground tracking-widest">Scheme Details</th>
                <th className="py-5 px-6 text-[10px] uppercase font-black text-muted-foreground tracking-widest text-center">Installment</th>
                <th className="py-5 px-6 text-[10px] uppercase font-black text-muted-foreground tracking-widest">Transaction Info</th>
                <th className="py-5 px-6 text-[10px] uppercase font-black text-muted-foreground tracking-widest text-right pr-8">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y-2">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-20 text-center text-muted-foreground italic text-lg">
                    No payment logs found matching your search.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const user = log.enrollment_scheme_id?.user_id;
                  const scheme = log.enrollment_scheme_id?.scheme_id;
                  
                  return (
                    <tr key={log._id} className="hover:bg-muted/30 transition-colors group">
                      <td className="py-6 px-6 pl-8">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary font-black text-lg border border-primary/5">
                            {user?.name?.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-extrabold text-base text-foreground leading-none">{user?.name || 'Unknown User'}</div>
                            <div className="text-xs text-muted-foreground mt-1.5 font-medium">{user?.phone || 'No phone provided'}</div>
                            <div className="text-[10px] text-muted-foreground/60 font-mono mt-1">{user?.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-6 px-6">
                        <div className="font-bold text-sm leading-tight line-clamp-1">{scheme?.scheme_name || 'N/A'}</div>
                        <p className="text-[9px] text-muted-foreground font-mono mt-0.5 uppercase">ID: {scheme?._id.slice(-8)}</p>
                        <div className="flex items-center gap-2 mt-1.5">
                            <Badge variant="outline" className="text-[9px] font-black uppercase tracking-widest bg-background/50 h-5">
                                {scheme?.metal_type}
                            </Badge>
                            <span className="text-[10px] text-muted-foreground font-medium">{scheme?.scheme_type}</span>
                        </div>
                      </td>
                      <td className="py-6 px-6 text-center">
                        <div className="inline-flex items-center justify-center h-10 px-3 rounded-xl bg-muted font-black text-xs border-2 whitespace-nowrap">
                            {['Anytime', 'FD'].some(type => scheme?.scheme_type?.includes(type)) ? 'Synopsis Active' : `Month ${log.month}`}
                        </div>
                      </td>
                      <td className="py-6 px-6">
                        <div className="flex items-center gap-1.5 font-black text-lg text-foreground">
                          <IndianRupee className="h-4 w-4 text-success" /> {log.amount.toLocaleString('en-IN')}
                        </div>
                        <div className="flex flex-col gap-1 mt-1.5">
                            <div className="flex items-center gap-2">
                                <div className="text-[10px] font-bold text-success flex items-center bg-success/5 px-1.5 py-0.5 rounded border border-success/10">+{log.gram_value}g</div>
                                {log.live_rate && (
                                   <div className="text-[9px] font-black text-secondary uppercase bg-secondary/5 px-1.5 py-0.5 rounded border border-secondary/10">Rate: ₹{log.live_rate}/g</div>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                                    <CreditCard className="h-3 w-3" /> {log.payment_method}
                                </div>
                                <div className="text-[9px] font-mono text-muted-foreground/50 truncate max-w-[100px]">{log.transaction_id || '---'}</div>
                            </div>
                        </div>
                      </td>
                      <td className="py-6 px-6 text-right pr-8">
                        <Badge 
                          className={`rounded-full px-4 py-1 text-[10px] font-black uppercase tracking-widest shadow-sm ${
                            log.status === 'approved' ? 'bg-success text-success-foreground' : 
                            log.status === 'pending' ? 'bg-warning text-warning-foreground' : 
                            'bg-destructive text-destructive-foreground'
                          }`}
                        >
                          {log.status === 'approved' ? 'Success' : log.status}
                        </Badge>
                        <div className="text-[10px] text-muted-foreground font-bold mt-2 uppercase tracking-tighter">
                            {format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}
                        </div>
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

export default AllPaymentLogs;
