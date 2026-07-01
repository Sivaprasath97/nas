import { useState } from "react";
import { HandCoins, ChevronDown, ChevronUp, Image as ImageIcon, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/services/api";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { getImageUrl } from "@/utils/imageUtils";


interface Redemption {
  _id: string;
  user_id?: {
    _id: string;
    name: string;
    email: string;
    phone: string;
  };
  enrollment_scheme_id?: {
    _id: string;
    scheme_id?: {
      _id: string;
      scheme_name: string;
      metal_type: string;
    };
    initial_deposit_amount: number;
  };
  total_amount: number;
  status: string;
  createdAt: string;
}

const RedemptionRequests = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [schemeFilter, setSchemeFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: requests = [], isLoading, error } = useQuery({
    queryKey: ['redemptions-admin'],
    queryFn: async () => {
      const { data } = await api.get("/redemptions");
      return data as Redemption[];
    }
  });

  const activeEnrollmentId = expandedId ? requests.find(r => r._id === expandedId)?.enrollment_scheme_id?._id : null;

  const { data: paymentLogs = [], isLoading: logsLoading } = useQuery({
    queryKey: ['enrollment-payments-redemption', activeEnrollmentId],
    queryFn: async () => {
      if (!activeEnrollmentId) return [];
      const { data } = await api.get(`/payments/enrollment/${activeEnrollmentId}`);
      return data;
    },
    enabled: !!activeEnrollmentId
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return api.put(`/redemptions/${id}/status`, { status });
    },
    onSuccess: (_, variables) => {
      toast.success(`Request ${variables.status} successfully`);
      queryClient.invalidateQueries({ queryKey: ['redemptions-admin'] });
    },
    onError: () => toast.error("Failed to update status")
  });

  const filteredRequests = requests.filter(r => {
    const matchesSearch = r.user_id?.name?.toLowerCase().includes(search.toLowerCase()) || r._id?.toLowerCase().includes(search.toLowerCase());
    const matchesScheme = schemeFilter === "all" || r.enrollment_scheme_id?.scheme_id?.scheme_name === schemeFilter;
    return matchesSearch && matchesScheme;
  });

  const uniqueSchemes = Array.from(new Set(requests.map(r => r.enrollment_scheme_id?.scheme_id?.scheme_name).filter(Boolean)));

  if (isLoading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (error) return <div className="flex justify-center py-20"><div className="text-center text-destructive">Error loading redemption requests: {error.message}</div></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <HandCoins className="h-6 w-6 text-secondary" /> Redemption Requests
      </h1>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search name or ID..." className="pl-10 rounded-xl h-11" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={schemeFilter} onValueChange={setSchemeFilter}>
          <SelectTrigger className="w-full md:w-[200px] h-11 rounded-xl"><SelectValue placeholder="Scheme" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All</SelectItem>{uniqueSchemes.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <div className="space-y-4">
        {filteredRequests.map((r) => (
          <div key={r._id} className="bg-card border-2 rounded-[2rem] overflow-hidden shadow-sm transition-all hover:border-primary/20">
            <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">{r.user_id?.name?.charAt(0) || '?'}</div>
                <div><p className="font-bold">{r.user_id?.name || 'Unknown User'}</p><p className="text-xs text-muted-foreground">{r.user_id?.email || ''} · {r.user_id?.phone || ''}</p></div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 flex-1 max-w-2xl px-4">
                <div><Label className="text-[10px] uppercase font-bold text-muted-foreground">Scheme</Label><p className="text-sm font-semibold truncate">{r.enrollment_scheme_id?.scheme_id?.scheme_name || 'Unknown Scheme'}</p></div>
                <div><Label className="text-[10px] uppercase font-bold text-muted-foreground">Total Paid</Label><p className="text-sm font-bold text-primary">₹{r.total_amount?.toLocaleString() || '0'}</p></div>
                <div className="hidden lg:block text-right">
                  <Badge variant={r.status === 'processed' ? "default" : r.status === 'rejected' ? "destructive" : "secondary"}>
                    {r.status === 'processed' ? "COMPLETED" : r.status === 'rejected' ? "CANCELLED" : (r.status || 'pending').toUpperCase()}
                  </Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setExpandedId(expandedId === r._id ? null : r._id)} className="rounded-lg h-9">
                  {expandedId === r._id ? <ChevronUp className="h-4 w-4 mr-1" /> : <ChevronDown className="h-4 w-4 mr-1" />}
                  {expandedId === r._id ? "Close" : "Details"}
                </Button>
                {r.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => statusMutation.mutate({ id: r._id, status: 'processed' })} className="bg-success hover:bg-success/90 rounded-lg">Approve</Button>
                    <Button size="sm" variant="destructive" onClick={() => statusMutation.mutate({ id: r._id, status: 'rejected' })} className="rounded-lg">Reject</Button>
                  </div>
                )}
              </div>
            </div>
            {expandedId === r._id && (
              <div className="p-6 border-t bg-muted/20 animate-in slide-in-from-top-2">
                <div className="space-y-4">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">Verification Audit Log</h3>
                  {logsLoading ? (
                    <div className="flex items-center gap-2 py-4"><Loader2 className="h-4 w-4 animate-spin" /> Loading...</div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {paymentLogs.map((log: any) => (
                        <div key={log._id} className="bg-card border-2 rounded-2xl p-4 text-xs space-y-2 relative">
                           <div className="flex justify-between items-start"><Badge variant="outline" className="text-[10px] rounded-full">Month {log.month}</Badge><span className="text-[10px] text-muted-foreground">{format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}</span></div>
                           <div className="flex justify-between"><span className="font-bold text-base">₹{log.amount.toLocaleString()}</span><span className="text-[10px] bg-muted px-2 py-0.5 rounded-full font-bold uppercase">{log.payment_method}</span></div>
                           <p className="text-[10px] font-mono opacity-50">TXN: {log.transaction_id || 'CASH'}</p>
                           {log.image && <a href={getImageUrl(log.image)} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[10px] text-primary font-bold hover:underline"><ImageIcon className="h-3 w-3" /> Proof</a>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
        {filteredRequests.length === 0 && <div className="text-center py-20 bg-card border-2 border-dashed rounded-[2rem] font-bold text-muted-foreground uppercase opacity-40">No redemption requests.</div>}
      </div>
    </div>
  );
};

export default RedemptionRequests;
