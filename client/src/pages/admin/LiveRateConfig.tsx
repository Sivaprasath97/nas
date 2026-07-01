import { TrendingUp, Save, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api from "@/services/api";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { useState, useEffect } from "react";

const LiveRateConfig = () => {
  const queryClient = useQueryClient();
  const [goldPerGram, setGoldPerGram] = useState("");
  const [silverPerGram, setSilverPerGram] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const { data: latestRates, isLoading: ratesLoading } = useQuery({
    queryKey: ['live-rates'],
    queryFn: async () => {
      const { data } = await api.get("/live-rates");
      return data;
    }
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ['live-rates-history'],
    queryFn: async () => {
      const { data } = await api.get("/live-rates/history");
      return data;
    }
  });

  useEffect(() => {
    if (latestRates) {
      setGoldPerGram(latestRates.gold_per_gram?.toString() || "");
      setSilverPerGram(latestRates.silver_per_gram?.toString() || "");
    }
  }, [latestRates]);

  const saveMutation = useMutation({
    mutationFn: async (newRates: any) => {
      return await api.post("/live-rates", newRates);
    },
    onSuccess: () => {
      toast.success("Live rates saved successfully");
      queryClient.invalidateQueries({ queryKey: ['live-rates'] });
      queryClient.invalidateQueries({ queryKey: ['live-rates-history'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to save rates");
    }
  });

  const handleSave = () => {
    if (!goldPerGram || !silverPerGram) {
      return toast.error("Please fill both Gold and Silver gram rates");
    }
    saveMutation.mutate({
      gold_per_gram: Number(goldPerGram),
      silver_per_gram: Number(silverPerGram),
    });
  };

  const loading = ratesLoading;
  const saving = saveMutation.isPending;
  const lastUpdated = latestRates;

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground">Loading rates...</div>;

  return (
    <div className="space-y-8 max-w-4xl animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10">
            <TrendingUp className="h-7 w-7 text-primary" />
          </div>
          Live Rate Configuration
        </h1>
        <p className="text-muted-foreground font-medium">Set the current gold and silver rates. These rates will be visible to all users.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Gold */}
        <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-yellow-500"></span>
            Gold Rate
          </h2>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Gold per Gram (₹)</Label>
              <Input 
                type="number" 
                placeholder="e.g. 6250" 
                className="h-14 rounded-2xl border-2 bg-muted/20 font-bold text-lg"
                value={goldPerGram} 
                onChange={(e) => setGoldPerGram(e.target.value)} 
              />
            </div>
          </div>
        </div>

        {/* Silver */}
        <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-gray-400"></span>
            Silver Rate
          </h2>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Silver per Gram (₹)</Label>
              <Input 
                type="number" 
                placeholder="e.g. 78" 
                className="h-14 rounded-2xl border-2 bg-muted/20 font-bold text-lg"
                value={silverPerGram} 
                onChange={(e) => setSilverPerGram(e.target.value)} 
              />
            </div>
          </div>
        </div>
      </div>

      {/* Last Updated Info */}
      {lastUpdated && (
        <div className="p-5 bg-muted/30 border-2 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-3 text-sm">
          <span className="text-muted-foreground font-bold">Last Updated:</span>
          <span className="font-extrabold">{new Date(lastUpdated.updatedAt).toLocaleString('en-IN')}</span>
          {lastUpdated.user_id?.name && (
            <>
              <span className="text-muted-foreground hidden sm:inline">·</span>
              <span className="text-muted-foreground font-bold">By: <span className="text-foreground font-extrabold">{lastUpdated.user_id.name}</span></span>
            </>
          )}
        </div>
      )}

      <Button 
        size="lg" 
        className="h-16 px-12 rounded-2xl text-lg font-black shadow-2xl shadow-primary/20"
        onClick={handleSave}
        disabled={saving}
      >
        <Save className="h-5 w-5 mr-3" /> {saving ? "Saving..." : "Save Rates"}
      </Button>

      {/* Rate Change History */}
      <div className="pt-10 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black tracking-tight uppercase tracking-tighter">Rate Change History</h2>
          <div className="px-3 py-1 bg-primary/10 rounded-full text-[10px] font-bold text-primary uppercase tracking-widest">
            {logs.length} Total Logs
          </div>
        </div>

        <div className="bg-card border-2 rounded-[2rem] overflow-hidden shadow-xl shadow-primary/5">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent border-b-2">
                <TableHead className="font-black uppercase text-[10px] tracking-widest py-5 px-8">Gold Rate (₹)</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest py-5 px-8">Silver Rate (₹)</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest py-5 px-8">Updated On</TableHead>
                <TableHead className="font-black uppercase text-[10px] tracking-widest py-5 px-8 text-right">By Admin</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground font-medium">
                    No history logs found.
                  </TableCell>
                </TableRow>
              ) : (
                logs
                  .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                  .map((log) => (
                    <TableRow key={log._id} className="group hover:bg-primary/5 transition-colors">
                      <TableCell className="py-5 px-8">
                        <div className="space-y-0.5">
                          <p className="font-bold text-sm">₹{log.gold_per_gram} <span className="text-muted-foreground text-[10px] font-medium">/g</span></p>
                        </div>
                      </TableCell>
                      <TableCell className="py-5 px-8">
                        <div className="space-y-0.5">
                          <p className="font-bold text-sm">₹{log.silver_per_gram} <span className="text-muted-foreground text-[10px] font-medium">/g</span></p>
                        </div>
                      </TableCell>
                      <TableCell className="py-5 px-8 font-bold text-xs text-muted-foreground group-hover:text-foreground transition-colors">
                        {new Date(log.createdAt).toLocaleString('en-IN', {
                          day: '2-digit', month: '2-digit', year: 'numeric',
                          hour: '2-digit', minute: '2-digit', second: '2-digit',
                          hour12: true
                        })}
                      </TableCell>
                      <TableCell className="py-5 px-8 text-right">
                        <div className="flex items-center justify-end gap-2">
                           <div className="h-7 w-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-black text-primary uppercase">
                            {(log.user_id?.name || 'A')[0]}
                          </div>
                          <span className="text-xs font-black uppercase tracking-tight">{log.user_id?.name || 'Admin'}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
              )}
            </TableBody>
          </Table>
        </div>

        {logs.length > itemsPerPage && (
          <div className="flex items-center justify-between px-2">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, logs.length)} of {logs.length}
            </p>
            <Pagination className="w-auto mx-0">
              <PaginationContent className="gap-2">
                <PaginationItem>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 rounded-xl border-2 hover:bg-primary hover:text-primary-foreground disabled:opacity-50 transition-all"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </PaginationItem>
                
                {Array.from({ length: Math.ceil(logs.length / itemsPerPage) }).map((_, i) => (
                  <PaginationItem key={i + 1} className="hidden sm:block">
                    <Button
                      variant={currentPage === i + 1 ? "default" : "outline"}
                      className={`h-9 w-9 rounded-xl border-2 font-bold transition-all ${
                        currentPage === i + 1 ? "shadow-lg shadow-primary/20" : "hover:bg-primary/10"
                      }`}
                      onClick={() => setCurrentPage(i + 1)}
                    >
                      {i + 1}
                    </Button>
                  </PaginationItem>
                ))}

                <PaginationItem>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 rounded-xl border-2 hover:bg-primary hover:text-primary-foreground disabled:opacity-50 transition-all"
                    onClick={() => setCurrentPage(prev => Math.min(Math.ceil(logs.length / itemsPerPage), prev + 1))}
                    disabled={currentPage === Math.ceil(logs.length / itemsPerPage)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveRateConfig;
