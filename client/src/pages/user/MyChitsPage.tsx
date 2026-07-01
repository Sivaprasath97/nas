import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Gem, CreditCard, Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/AuthContext";
import api from "@/services/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";

interface Enrollment {
  _id: string;
  scheme_id: {
    _id: string;
    scheme_name: string;
    scheme_type: string;
    metal_type: string;
  };
  initial_deposit_amount: number;
  status: string;
  paidMonths?: number;
  totalPaidAmount?: number;
  totalAccumulatedGrams?: number;
  createdAt: string;
}

const MyChitsPage = () => {
  const { userInfo } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  
  // Queries
  const { data: globalData, isLoading: loading } = useQuery({
    queryKey: ['my-enrollments'],
    queryFn: async () => {
      const [enrollmentsRes, ratesRes, settingsRes, redemptionsRes] = await Promise.all([
        api.get("/enrollments/my"),
        api.get("/live-rates"),
        api.get("/settings"),
        api.get("/redemptions/my")
      ]);
      
      const sortedEnrollments = enrollmentsRes.data.sort((a: any, b: any) => {
        const getNextDue = (e: any) => {
          const date = new Date(e.createdAt);
          const monthsToAdd = e.paidMonths || 0;
          date.setMonth(date.getMonth() + monthsToAdd);
          return date.getTime();
        };
        return getNextDue(a) - getNextDue(b);
      });

      return {
        enrollments: sortedEnrollments as Enrollment[],
        liveRates: ratesRes.data[0] || ratesRes.data,
        appSettings: settingsRes.data,
        myRedemptions: redemptionsRes.data
      };
    },
    refetchInterval: 1500
  });

  const redemptionMutation = useMutation({
    mutationFn: async (enrollmentId: string) => {
      return api.post("/redemptions", { enrollment_scheme_id: enrollmentId });
    },
    onSuccess: () => {
      toast.success("Redemption request submitted!");
      queryClient.invalidateQueries({ queryKey: ['my-enrollments'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Redemption request failed");
    }
  });

  useEffect(() => {
    const id = searchParams.get("id");
    if (id) {
       navigate(`/user/chits/${id}`);
    }
  }, [searchParams, navigate]);

  const enrollments = globalData?.enrollments || [];

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">My Enrolled Schemes</h1>

      {enrollments.length === 0 ? (
        <div className="text-center py-12 bg-card border rounded-2xl border-dashed">
          <Gem className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">You haven't enrolled in any schemes yet.</p>
          <Button variant="link" onClick={() => navigate("/user/schemes")}>Browse available schemes</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {enrollments.map((e) => {
            const isCompleted = e.status === "completed";
            const schemeName = e.scheme_id?.scheme_name || "Unknown Scheme";
            const metalType = e.scheme_id?.metal_type || "Unknown";
            const schemeType = e.scheme_id?.scheme_type || "";
            
            // Check if scheme has reached its end date (11 months from enrollment)
            const isSchemeCompleted = (() => {
              const enrollmentDate = new Date(e.createdAt);
              const schemeEndDate = new Date(enrollmentDate);
              schemeEndDate.setMonth(schemeEndDate.getMonth() + 11);
              return new Date() >= schemeEndDate;
            })();
            
            // Calculate redemption date
            const enrollmentDate = new Date(e.createdAt);
            let redemptionDate = null;
            
            if (schemeType.toLowerCase().includes('fd')) {
              // FD schemes: 11 months from enrollment
              redemptionDate = new Date(enrollmentDate);
              redemptionDate.setMonth(redemptionDate.getMonth() + 11);
            } else if (schemeType.toLowerCase().includes('month') && !schemeType.toLowerCase().includes('fd')) {
              // Monthly schemes: 11 months from enrollment
              redemptionDate = new Date(enrollmentDate);
              redemptionDate.setMonth(redemptionDate.getMonth() + 11);
            }
            // For anytime schemes, no fixed redemption date
            
            const myRedemption = globalData?.myRedemptions?.find((r: any) => r.enrollment_scheme_id?._id === e._id);
            
            return (
              <div key={e._id} className="bg-card border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all group">
                <div 
                  className="p-4 sm:p-6 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  onClick={() => navigate(`/user/chits/${e._id}`)}
                >
                  <div className="flex items-center gap-4">
                    <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/20 transition-colors">
                      <Gem className={`h-5 w-5 sm:h-6 sm:w-6 ${metalType.toLowerCase().includes('gold') ? "text-secondary" : "text-slate-400"}`} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base sm:text-lg">{schemeName}</h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant={isCompleted ? "default" : "secondary"} className="text-[9px] px-2 h-4 rounded-full uppercase">
                           {e.status}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground font-mono">ID: {e._id.slice(-8).toUpperCase()}</span>
                      </div>
                      {redemptionDate && (
                        <div className="mt-1">
                          <span className="text-[10px] text-muted-foreground">Redemption: {format(redemptionDate, 'dd/MM/yyyy HH:mm')}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between sm:justify-end gap-3">
                     <div className="hidden sm:block text-right mr-4">
                        <p className="text-[10px] font-bold text-muted-foreground uppercase opacity-60">Grams Accumulated</p>
                        <p className="font-bold text-primary">{e.totalAccumulatedGrams || 0}g</p>
                     </div>
                     <div className="flex items-center gap-2">
                         {isSchemeCompleted && !myRedemption && (
                            <Button size="sm" variant="outline" className="border-primary text-primary hover:bg-primary/5" onClick={(e_click) => {
                                e_click.stopPropagation();
                                redemptionMutation.mutate(e._id);
                            }} disabled={redemptionMutation.isPending}>
                                Request Redemption
                            </Button>
                         )}
                         {myRedemption && (
                           <div onClick={(e_click) => e_click.stopPropagation()}>
                             {myRedemption.status === 'pending' ? (
                               <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 font-black text-[10px] py-1 px-3">
                                 REDEMPTION REQUESTED
                               </Badge>
                             ) : myRedemption.status === 'processed' ? (
                               <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 font-black text-[10px] py-1 px-3">
                                 COMPLETED
                               </Badge>
                             ) : (
                               <Badge className="bg-destructive/10 text-destructive border-destructive/30 font-black text-[10px] py-1 px-3">
                                 CANCELLED
                               </Badge>
                             )}
                           </div>
                         )}
                        <Button variant="outline" size="sm" className="rounded-full h-8 px-4 font-black text-[10px] uppercase tracking-widest bg-primary text-white border-primary hover:bg-primary/90">
                            View DETAILS
                        </Button>
                     </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MyChitsPage;

