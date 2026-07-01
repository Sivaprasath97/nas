import { useState } from "react";
import { 
  AlertCircle, User, Gem, IndianRupee, 
  Phone, Mail, Loader2, Search, 
  MessageSquare, CheckCircle, XCircle, Clock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import api from "@/services/api";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface UnpaidUser {
  enrollment_id: string;
  user: {
    name: string;
    email: string;
    phone: string;
  };
  scheme: {
    scheme_name: string;
    scheme_type: string;
    metal_type: string;
  };
  initial_amount: number;
  current_month: number;
  paid_months: number;
  due_months: number;
  createdAt: string;
}

const UnpaidManagement = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'unpaid' | 'excuses'>('unpaid');
  const [search, setSearch] = useState("");

  const { data: unpaidUsers = [], isLoading: loadingUnpaid } = useQuery({
    queryKey: ['unpaid-dues'],
    queryFn: async () => {
      const { data } = await api.get("/payments/unpaid");
      return data as UnpaidUser[];
    },
    enabled: activeTab === 'unpaid'
  });

  const { data: excuses = [], isLoading: loadingExcuses } = useQuery({
    queryKey: ['excuses-admin'],
    queryFn: async () => {
      const { data } = await api.get("/excuses/admin");
      return data;
    },
    enabled: activeTab === 'excuses'
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return api.put(`/excuses/${id}/status`, { status });
    },
    onSuccess: (_, variables) => {
      toast.success(`Excuse ${variables.status} successfully`);
      queryClient.invalidateQueries({ queryKey: ['excuses-admin'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update status");
    }
  });

  const loading = activeTab === 'unpaid' ? loadingUnpaid : loadingExcuses;

  const filteredUnpaid = unpaidUsers.filter((u) => {
    const nameMatch = u.user?.name?.toLowerCase().includes(search.toLowerCase());
    const phoneMatch = u.user?.phone?.includes(search);
    return nameMatch || phoneMatch;
  });

  const filteredExcuses = excuses.filter((ex: any) => 
    ex.user_id?.name?.toLowerCase().includes(search.toLowerCase()) || 
    ex.user_id?.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
            <div className={`p-2 rounded-xl ${activeTab === 'unpaid' ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>
              {activeTab === 'unpaid' ? <AlertCircle className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
            </div>
            {activeTab === 'unpaid' ? "Unpaid Dues" : "Excuse Management"}
          </h1>
          <p className="text-muted-foreground font-medium italic">
            {activeTab === 'unpaid' 
              ? "Identify and follow up with members missing installments." 
              : "Review and respond to late payment excuse requests."}
          </p>
        </div>
        
        <div className="flex bg-muted/40 p-1.5 rounded-2xl border-2 self-stretch md:self-auto">
          <Button
            variant={activeTab === 'unpaid' ? "default" : "ghost"}
            size="sm"
            onClick={() => { setActiveTab('unpaid'); setSearch(""); }}
            className={`flex-1 md:flex-none rounded-xl px-6 font-black text-[10px] uppercase tracking-widest transition-all ${
              activeTab === 'unpaid' ? "shadow-lg shadow-destructive/20 bg-destructive hover:bg-destructive/90" : "text-muted-foreground hover:bg-muted/60"
            }`}
          >
            Unpaid Dues
          </Button>
          <Button
            variant={activeTab === 'excuses' ? "default" : "ghost"}
            size="sm"
            onClick={() => { setActiveTab('excuses'); setSearch(""); }}
            className={`flex-1 md:flex-none rounded-xl px-6 font-black text-[10px] uppercase tracking-widest transition-all ${
              activeTab === 'excuses' ? "shadow-lg shadow-primary/20 bg-primary hover:bg-primary/90" : "text-muted-foreground hover:bg-muted/60"
            }`}
          >
            Excuse Requests
          </Button>
        </div>
      </div>

      <div className="relative group max-w-md">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
        <Input
          placeholder={activeTab === 'unpaid' ? "Search by name or phone..." : "Search by name or email..."}
          className="pl-12 h-14 rounded-2xl border-2 focus:ring-primary/20 bg-muted/20"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading && filteredUnpaid.length === 0 && filteredExcuses.length === 0 ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <>
          {activeTab === 'unpaid' ? (
            <div className="grid grid-cols-1 gap-6">
              {filteredUnpaid.length === 0 ? (
                <div className="bg-card border-2 rounded-[3.5rem] p-24 text-center border-dashed">
                    <Gem className="h-12 w-12 text-muted-foreground/20 mx-auto mb-4" />
                    <p className="text-xl font-black text-muted-foreground tracking-tighter uppercase">No unpaid members found</p>
                </div>
              ) : (
                filteredUnpaid.map((item) => (
                  <div key={item.enrollment_id} className="bg-card border-2 rounded-[2.5rem] p-6 sm:p-8 shadow-xl shadow-black/5 hover:border-destructive/30 transition-all relative overflow-hidden group">
                     <div className="absolute top-0 right-0 w-32 h-32 bg-destructive/5 rounded-bl-full -z-10 transition-colors"></div>
                     <div className="flex flex-col lg:flex-row justify-between gap-8">
                        <div className="flex-1 space-y-4">
                            <div className="flex items-center gap-3 text-destructive"><User className="h-4 w-4" /><span className="text-[10px] font-black uppercase tracking-[.2em]">Member</span></div>
                            <div className="flex items-center gap-4">
                                <div className="h-14 w-14 rounded-2xl bg-destructive/10 flex items-center justify-center text-destructive font-black text-xl border-2 border-destructive/20">{item.user?.name?.charAt(0).toUpperCase()}</div>
                                <div><h3 className="text-xl font-black tracking-tight">{item.user?.name || "Unknown"}</h3><div className="flex flex-wrap items-center gap-3 mt-1.5 font-bold text-xs text-muted-foreground"><div className="flex items-center gap-1.5"><Phone className="h-3 w-3" /> {item.user?.phone}</div><div className="flex items-center gap-1.5"><Mail className="h-3 w-3" /> {item.user?.email}</div></div></div>
                            </div>
                        </div>
                        <div className="flex-1 space-y-4 border-t lg:border-t-0 lg:border-x px-0 lg:px-8 pt-6 lg:pt-0 border-muted/50"><div className="flex items-center gap-3 text-muted-foreground"><Gem className="h-4 w-4" /><span className="text-[10px] font-black uppercase tracking-[.2em]">Scheme</span></div><div><h4 className="font-bold text-lg leading-none">{item.scheme?.scheme_name}</h4><div className="flex items-center gap-2 mt-2"><Badge variant="outline" className="bg-background/50 border-2 rounded-lg text-[10px] font-black uppercase tracking-tighter">{item.scheme?.metal_type}</Badge><span className="text-xs font-bold text-muted-foreground">{item.scheme?.scheme_type}</span></div></div></div>
                        <div className="flex-1 space-y-4 pt-6 lg:pt-0"><div className="flex items-center gap-3 text-muted-foreground"><IndianRupee className="h-4 w-4" /><span className="text-[10px] font-black uppercase tracking-[.2em]">Due Particulars</span></div><div className="flex items-end justify-between"><p className="text-3xl font-black text-foreground">₹{item.initial_amount.toLocaleString('en-IN')}</p><div className="text-right"><span className="text-[9px] font-black uppercase tracking-widest text-destructive mb-1 block">OVERDUE</span><div className="bg-destructive/10 border-2 border-destructive/20 p-2 rounded-xl flex items-center gap-2 min-w-[100px] justify-center text-destructive"><span className="text-xs font-black opacity-40 uppercase">Month</span><span className="text-2xl font-black tracking-tighter">{item.current_month}</span><span className="text-xs font-black opacity-40">/ 11</span></div></div></div></div>
                     </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="bg-card border-2 rounded-[2.5rem] overflow-hidden shadow-xl shadow-black/5">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="bg-muted/50 border-b-2">
                      <th className="px-8 py-5 text-[10px] font-black uppercase tracking-widest">Member</th>
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest">Scheme</th>
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest">Late Period</th>
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest">Explanation</th>
                      <th className="px-6 py-5 text-[10px] font-black uppercase tracking-widest">Status</th>
                      <th className="px-8 py-5 text-right text-[10px] font-black uppercase tracking-widest">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2">
                    {filteredExcuses.length === 0 ? (
                      <tr><td colSpan={6} className="px-8 py-20 text-center text-muted-foreground font-black uppercase tracking-widest opacity-20">No requests found.</td></tr>
                    ) : (
                      filteredExcuses.map((ex: any) => (
                        <tr key={ex._id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-8 py-6"><div className="font-bold text-base leading-none">{ex.user_id?.name}</div><div className="text-[10px] text-muted-foreground mt-1.5 font-bold">{ex.user_id?.email}</div></td>
                          <td className="px-6 py-6 font-bold">{ex.enrollment_scheme_id?.scheme_id?.scheme_name}</td>
                          <td className="px-6 py-6 font-bold uppercase tracking-tighter opacity-80 decoration-primary underline-offset-4 decoration-2 decoration-dotted underline">{new Date(0, ex.month - 1).toLocaleString('default', { month: 'long' })} {ex.year}</td>
                          <td className="px-6 py-6 max-w-xs"><div className="flex items-start gap-2 bg-muted/20 p-3 rounded-xl border border-muted/20"><MessageSquare className="h-4 w-4 text-primary shrink-0 rotate-12" /><span className="italic text-[11px] font-bold text-muted-foreground leading-tight">"{ex.message}"</span></div></td>
                          <td className="px-6 py-6"><Badge className={`rounded-full px-4 text-[10px] font-black uppercase tracking-widest ${ex.status === 'approved' ? 'bg-success text-success-foreground' : ex.status === 'rejected' ? 'bg-destructive text-destructive-foreground' : 'bg-warning text-warning-foreground'}`}>{ex.status}</Badge></td>
                          <td className="px-8 py-6 text-right">{ex.status === 'pending' ? (<div className="flex justify-end gap-2"><Button size="icon" variant="outline" className="h-10 w-10 border-success/30 hover:bg-success/5 text-success rounded-xl" onClick={() => statusMutation.mutate({ id: ex._id, status: "approved" })}><CheckCircle className="h-5 w-5" /></Button><Button size="icon" variant="outline" className="h-10 w-10 border-destructive/30 hover:bg-destructive/5 text-destructive rounded-xl" onClick={() => statusMutation.mutate({ id: ex._id, status: "rejected" })}><XCircle className="h-5 w-5" /></Button></div>) : <span className="text-[9px] font-black uppercase text-muted-foreground/40 leading-none">Processed</span>}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default UnpaidManagement;
