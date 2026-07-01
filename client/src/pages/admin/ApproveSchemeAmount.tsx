import { useState } from "react";
import { Check, X, Loader2, IndianRupee, User, Gem, Calendar, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import api from "@/services/api";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface PaymentLog {
  _id: string;
  amount: number;
  month: number;
  payment_method: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  enrollment_scheme_id: {
    user_id: {
      name: string;
      email: string;
      phone: string;
    };
    scheme_id: {
      _id: string;
      scheme_name: string;
      scheme_type: string;
      metal_type: string;
    };
  };
  live_rate?: number;
  gram_value?: number;
}

const ApproveSchemeAmount = () => {
  const queryClient = useQueryClient();
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');

  const { data: payments = [], isLoading: loading } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: async () => {
      const { data } = await api.get("/payments/all");
      return data as PaymentLog[];
    }
  });

  const handleAction = async (paymentId: string, status: 'approved' | 'rejected') => {
    setProcessingId(paymentId);
    try {
      await api.post("/payments/admin-approve", { payment_id: paymentId, status });
      toast.success(`Payment ${status} successfully`);
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
    } catch (error: any) {
      toast.error(error.response?.data?.message || `Failed to ${status} payment`);
    } finally {
      setProcessingId(null);
    }
  };

  const filteredPayments = payments.filter(p => {
    if (filterStatus === 'all') return true;
    return p.status === filterStatus;
  });

  const counts = {
    all: payments.length,
    pending: payments.filter(p => p.status === 'pending').length,
    approved: payments.filter(p => p.status === 'approved').length,
    rejected: payments.filter(p => p.status === 'rejected').length,
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Approve Payments</h1>
        <div className="flex bg-muted/40 p-1.5 rounded-2xl border-2">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
            <Button
              key={status}
              variant={filterStatus === status ? "default" : "ghost"}
              size="sm"
              onClick={() => setFilterStatus(status)}
              className={`rounded-xl px-4 font-black text-[10px] uppercase tracking-widest transition-all ${
                filterStatus === status ? "shadow-lg shadow-primary/20" : "text-muted-foreground hover:bg-muted/60"
              }`}
            >
              {status}
              <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[9px] ${
                filterStatus === status ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted/50"
              }`}>
                {counts[status]}
              </span>
            </Button>
          ))}
        </div>
      </div>

      {filteredPayments.length === 0 ? (
        <div className="text-center py-24 bg-card border-2 rounded-[2.5rem] border-dashed shadow-sm">
          <div className="h-16 w-16 bg-muted/20 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-muted/10">
            <Gem className="h-8 w-8 text-muted-foreground/40" />
          </div>
          <p className="text-muted-foreground font-black text-lg uppercase tracking-widest">No payments found</p>
          <p className="text-sm text-muted-foreground/60 mt-1">There are no {filterStatus !== 'all' ? filterStatus : ''} transactions to display.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {filteredPayments.map((p) => (
            <div key={p._id} className="bg-card border rounded-2xl p-6 shadow-sm hover:shadow-md transition-all">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1">
                  {/* User Info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <User className="h-4 w-4" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">User Details</span>
                    </div>
                    <p className="font-bold text-lg">{p.enrollment_scheme_id?.user_id?.name || "Unknown User"}</p>
                    <p className="text-xs text-muted-foreground">{p.enrollment_scheme_id?.user_id?.email}</p>
                    <p className="text-xs text-muted-foreground font-medium">{p.enrollment_scheme_id?.user_id?.phone}</p>
                  </div>

                  {/* Scheme Info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Gem className="h-4 w-4" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">Scheme Details</span>
                    </div>
                    <p className="font-bold text-lg leading-tight">{p.enrollment_scheme_id?.scheme_id?.scheme_name || "Scheme N/A"}</p>
                    <p className="text-[10px] text-muted-foreground font-mono">SCHEME-ID: {p.enrollment_scheme_id?.scheme_id?._id.slice(-8).toUpperCase()}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="secondary" className="text-[10px] px-2 h-5 font-black uppercase tracking-tight">
                        {['Anytime', 'FD'].some(type => p.enrollment_scheme_id?.scheme_id?.scheme_type?.includes(type)) ? 'Synopsis Active' : `Month ${p.month}`}
                      </Badge>
                      <span className="text-[10px] font-black uppercase text-primary/80 tracking-widest">{p.enrollment_scheme_id?.scheme_id?.metal_type}</span>
                    </div>
                  </div>

                  {/* Payment Info */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <IndianRupee className="h-4 w-4" />
                      <span className="text-[10px] font-bold uppercase tracking-wider">Payment Details</span>
                    </div>
                    <p className="text-2xl font-black text-primary">₹{p.amount}</p>
                    <div className="flex flex-col gap-1">
                      <div className="text-[10px] font-black text-success uppercase tracking-widest flex items-center gap-1.5">
                         <TrendingUp className="h-3 w-3" /> Accumulated: {p.gram_value || 0}g
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                         <Calendar className="h-3 w-3" />
                         <span className="text-[10px] font-medium">{new Date(p.createdAt).toLocaleDateString()} at {new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      {p.live_rate && (
                        <div className="text-[10px] font-black text-secondary uppercase tracking-widest">
                           Live Rate: ₹{p.live_rate}/g
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-3 border-t md:border-t-0 pt-6 md:pt-0">
                  {p.status === 'pending' ? (
                    <>
                      <Button 
                        variant="outline" 
                        className="flex-1 md:flex-none h-12 px-6 rounded-2xl border-2 border-destructive/20 hover:bg-destructive/5 text-destructive font-black text-[11px] uppercase tracking-widest transition-all"
                        onClick={() => handleAction(p._id, 'rejected')}
                        disabled={processingId === p._id}
                      >
                        <X className="h-4 w-4 mr-2" /> Reject
                      </Button>
                      <Button 
                        className="flex-1 md:flex-none h-12 px-10 rounded-2xl font-black text-[11px] uppercase tracking-widest shadow-xl shadow-primary/20 transition-all hover:translate-y-[-2px] active:translate-y-0"
                        onClick={() => handleAction(p._id, 'approved')}
                        disabled={processingId === p._id}
                      >
                        {processingId === p._id ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />}
                        Approve
                      </Button>
                    </>
                  ) : (
                    <div className="flex flex-col items-end gap-2 pr-4">
                       <Badge 
                        variant={p.status === 'approved' ? 'default' : 'destructive'} 
                        className={`rounded-full px-5 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] shadow-sm ${
                          p.status === 'approved' ? 'bg-success text-success-foreground' : 'bg-destructive text-destructive-foreground'
                        }`}
                      >
                        {p.status === 'approved' ? 'Processed' : 'Denied'}
                      </Badge>
                      <span className="text-[9px] font-black uppercase text-muted-foreground/60 tracking-widest tabular-nums leading-none pr-1">
                        Ref: {p._id.slice(-6)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ApproveSchemeAmount;
