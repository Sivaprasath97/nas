import { useState } from "react";
import { Search, Loader2, CreditCard, User as UserIcon, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import api from "@/services/api";
import { toast } from "sonner";
import { format } from "date-fns";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getImageUrl } from "@/utils/imageUtils";

const PayDueManagement = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showOnlyDues, setShowOnlyDues] = useState(false);
  
  // Payment Dialog States
  const [isPayDialogOpen, setIsPayDialogOpen] = useState(false);
  const [selectedEnrollmentForPay, setSelectedEnrollmentForPay] = useState<any>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [isPaying, setIsPaying] = useState(false);
  const [latestRates, setLatestRates] = useState<any>(null);

  // Queries
  const { data: adminData, isLoading: loading } = useQuery({
    queryKey: ['admin-pay-due-data'],
    queryFn: async () => {
      const [usersRes, enrollmentsRes, settingsRes] = await Promise.all([
        api.get("/users"),
        api.get("/enrollments/all"),
        api.get("/settings")
      ]);
      return {
        users: usersRes.data,
        enrollments: enrollmentsRes.data,
        settings: settingsRes.data
      };
    }
  });

  const users = adminData?.users || [];
  const allEnrollments = adminData?.enrollments || [];

  const calculatePendingMonths = (createdAt: string, paidMonths: number) => {
    const created = new Date(createdAt);
    const now = new Date();
    const monthsPassed = (now.getFullYear() - created.getFullYear()) * 12 + (now.getMonth() - created.getMonth()) + 1;
    const pending = monthsPassed - paidMonths;
    return pending > 0 ? pending : 0;
  };

  const handleOpenPayDialog = async (enrollment: any) => {
    setSelectedEnrollmentForPay(enrollment);
    const isMonthly = enrollment.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !enrollment.scheme_id?.scheme_type?.toLowerCase().includes('anytime');
    
    if (isMonthly) {
      const pending = calculatePendingMonths(enrollment.createdAt, enrollment.paidMonths || 0);
      setPayAmount(String(pending * (enrollment.initial_deposit_amount || 0)));
    } else {
      setPayAmount(String(enrollment.initial_deposit_amount || ""));
    }
    
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setIsPayDialogOpen(true);
    try {
      const { data } = await api.get("/live-rates");
      setLatestRates(Array.isArray(data) ? data[0] : data);
    } catch (error) {
      console.error("Failed to fetch rates", error);
    }
  };

  const handleAdminPay = async () => {
    if (!payAmount || Number(payAmount) <= 0) return toast.error("Please enter a valid amount");
    setIsPaying(true);
    try {
      await api.post("/payments/admin-pay", {
        enrollment_scheme_id: selectedEnrollmentForPay._id,
        amount: Number(payAmount),
        paymentDate: paymentDate
      });
      toast.success("Payment processed successfully");
      setIsPayDialogOpen(false);
      queryClient.invalidateQueries({ queryKey: ['admin-pay-due-data'] });
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Payment failed");
    } finally {
      setIsPaying(false);
    }
  };

  const filteredEnrollments = allEnrollments.filter((en: any) => {
    const searchLower = search.toLowerCase();
    const userMatch = 
        en.user_id?.name?.toLowerCase().includes(searchLower) || 
        en.user_id?.phone?.includes(searchLower) ||
        en.user_id?.email?.toLowerCase().includes(searchLower);
    
    const enrollmentIdMatch = en._id?.toLowerCase().includes(searchLower);
    
    const matchesSearch = userMatch || enrollmentIdMatch;
    
    if (!matchesSearch) return false;

    if (showOnlyDues) {
      const isMonthly = en.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !en.scheme_id?.scheme_type?.toLowerCase().includes('anytime');
      if (isMonthly) {
        return calculatePendingMonths(en.createdAt, en.paidMonths || 0) > 0;
      }
      // For anytime/others, maybe we can't easily define "due" without specific logic, 
      // but let's assume they are always relevant if active
      return en.status === 'active'; 
    }

    return true;
  });

  return (
    <div className="space-y-6 px-4 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-xl sm:text-2xl font-bold">Pay Due Management</h1>
        <div className="flex items-center gap-3 bg-card border rounded-xl px-4 py-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Label htmlFor="due-filter" className="text-sm font-medium">Filter Due Payments</Label>
          <Switch 
            id="due-filter" 
            checked={showOnlyDues} 
            onCheckedChange={setShowOnlyDues} 
          />
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Search Name, Phone, or Enrollment ID..." 
          className="pl-10 h-11 rounded-xl" 
          value={search} 
          onChange={(e) => setSearch(e.target.value)} 
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEnrollments.map((en: any) => {
            const pending = calculatePendingMonths(en.createdAt, en.paidMonths || 0);
            const isMonthly = en.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !en.scheme_id?.scheme_type?.toLowerCase().includes('anytime');
            
            return (
              <div key={en._id} className="bg-card border rounded-2xl p-5 space-y-4 shadow-sm relative overflow-hidden group hover:border-primary/40 transition-all">
                <div className="flex items-center gap-3">
                  {en.user_id?.image ? (
                    <img src={getImageUrl(en.user_id.image)} className="h-10 w-10 rounded-full object-cover border" />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center border text-primary">
                      <UserIcon className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-bold truncate">{en.user_id?.name}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{en.user_id?.phone}</p>
                  </div>
                </div>

                <div className="bg-muted/30 rounded-xl p-3 space-y-1">
                  <div className="flex justify-between items-center text-[10px] uppercase font-bold text-muted-foreground">
                    <span>Scheme</span>
                    <Badge variant="outline" className="text-[9px] h-4">{en.status}</Badge>
                  </div>
                  <p className="text-sm font-bold text-primary">{en.scheme_id?.scheme_name}</p>
                  <p className="text-[9px] text-muted-foreground font-mono">ID: ...{en._id.slice(-8).toUpperCase()}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-primary/5 p-2 rounded-lg text-center">
                    <span className="text-[9px] block uppercase text-muted-foreground font-bold">Grams</span>
                    <span className="text-sm font-black text-primary">{en.totalAccumulatedGrams || 0}g</span>
                  </div>
                  <div className="bg-primary/5 p-2 rounded-lg text-center">
                    <span className="text-[9px] block uppercase text-muted-foreground font-bold">Paid</span>
                    <span className="text-sm font-black text-primary">₹{en.totalPaidAmount || 0}</span>
                  </div>
                </div>

                {isMonthly && (
                  <div className={`p-2 rounded-lg text-center border ${pending > 0 ? 'bg-orange-500/10 border-orange-500/20 text-orange-600' : 'bg-green-500/10 border-green-500/20 text-green-600'}`}>
                    <span className="text-[10px] font-black uppercase">
                      {pending > 0 ? `Pending: ${pending} Months` : 'Up to Date'}
                    </span>
                  </div>
                )}

                <Button 
                  onClick={() => handleOpenPayDialog(en)}
                  disabled={isMonthly && pending <= 0}
                  className={`w-full h-10 rounded-xl font-bold shadow-lg ${
                    isMonthly && pending <= 0 
                      ? 'bg-muted text-muted-foreground' 
                      : 'bg-primary shadow-primary/20'
                  }`}
                >
                  <CreditCard className="h-4 w-4 mr-2" />
                  {isMonthly && pending <= 0 ? 'Up to Date' : 'Pay Due'}
                </Button>
              </div>
            );
          })}
          {filteredEnrollments.length === 0 && (
            <div className="col-span-full py-20 text-center bg-muted/20 rounded-3xl border-2 border-dashed">
              <p className="text-muted-foreground">No enrollments found matching your search.</p>
            </div>
          )}
        </div>
      )}

      {/* Pay Due Dialog */}
      <Dialog open={isPayDialogOpen} onOpenChange={setIsPayDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" /> Process Admin Payment
            </DialogTitle>
          </DialogHeader>
          {selectedEnrollmentForPay && (
            <div className="space-y-6 py-4">
              <div className="bg-primary/5 p-4 rounded-2xl border border-primary/10">
                <div className="flex items-center gap-3 mb-3">
                   <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                      <UserIcon className="h-4 w-4" />
                   </div>
                   <div>
                     <p className="text-xs font-bold uppercase text-muted-foreground leading-none">Customer</p>
                     <p className="font-bold">{selectedEnrollmentForPay.user_id?.name}</p>
                   </div>
                </div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground mb-1">Enrolled Scheme</p>
                <p className="font-bold text-lg">{selectedEnrollmentForPay.scheme_id?.scheme_name}</p>
                <div className="flex justify-between items-center mt-2 pt-2 border-t text-sm">
                  <span className="text-muted-foreground">Current Status:</span>
                  <Badge variant="outline" className="capitalize">{selectedEnrollmentForPay.status}</Badge>
                </div>
              </div>

              {latestRates && (
                <div className="grid grid-cols-1 gap-3">
                  {selectedEnrollmentForPay.scheme_id?.metal_type?.toLowerCase() === 'gold' ? (
                    <div className="bg-muted/50 p-3 rounded-xl border">
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Gold Rate</p>
                      <p className="font-bold">₹{latestRates.gold_per_gram}/g</p>
                    </div>
                  ) : selectedEnrollmentForPay.scheme_id?.metal_type?.toLowerCase() === 'silver' ? (
                    <div className="bg-muted/50 p-3 rounded-xl border">
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Silver Rate</p>
                      <p className="font-bold">₹{latestRates.silver_per_gram}/g</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-muted/50 p-3 rounded-xl border">
                        <p className="text-[10px] font-bold uppercase text-muted-foreground">Gold Rate</p>
                        <p className="font-bold">₹{latestRates.gold_per_gram}/g</p>
                      </div>
                      <div className="bg-muted/50 p-3 rounded-xl border">
                        <p className="text-[10px] font-bold uppercase text-muted-foreground">Silver Rate</p>
                        <p className="font-bold">₹{latestRates.silver_per_gram}/g</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                     <Label className="text-xs font-bold uppercase text-muted-foreground px-1">Payment Date</Label>
                     <Input 
                       type="date" 
                       value={paymentDate} 
                       onChange={(e) => setPaymentDate(e.target.value)} 
                       max={new Date().toISOString().split('T')[0]}
                       className="h-12 rounded-xl font-bold"
                     />
                   </div>
                   <div className="space-y-2">
                     <Label className="text-xs font-bold uppercase text-muted-foreground px-1">Amount (₹)</Label>
                     <Input 
                       type="number" 
                       value={payAmount} 
                       onChange={(e) => setPayAmount(e.target.value)} 
                       disabled={selectedEnrollmentForPay.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !selectedEnrollmentForPay.scheme_id?.scheme_type?.toLowerCase().includes('anytime')}
                       placeholder="Amount"
                       className={`h-12 rounded-xl font-bold text-lg ${selectedEnrollmentForPay.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !selectedEnrollmentForPay.scheme_id?.scheme_type?.toLowerCase().includes('anytime') ? 'bg-muted' : ''}`}
                     />
                   </div>
                </div>
                
                {selectedEnrollmentForPay.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !selectedEnrollmentForPay.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && (
                  <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 text-[10px] font-bold text-primary flex justify-between uppercase">
                    <span>Pending Months: {calculatePendingMonths(selectedEnrollmentForPay.createdAt, selectedEnrollmentForPay.paidMonths || 0)}</span>
                    <span>Installment: ₹{selectedEnrollmentForPay.initial_deposit_amount}</span>
                  </div>
                )}
                
                <div className="bg-green-500/5 p-3 rounded-xl border border-green-500/10 text-[10px] text-green-700 font-medium">
                  Note: This payment will be recorded as **Cash** and marked as **Approved** immediately.
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button variant="outline" className="flex-1 h-12 rounded-xl" onClick={() => setIsPayDialogOpen(false)}>Cancel</Button>
                <Button 
                  className="flex-1 h-12 rounded-xl bg-primary shadow-lg shadow-primary/20" 
                  onClick={handleAdminPay}
                  disabled={isPaying}
                >
                  {isPaying ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : "Confirm Payment"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PayDueManagement;
