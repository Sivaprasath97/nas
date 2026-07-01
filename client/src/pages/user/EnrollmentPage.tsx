import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckSquare, Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import api from "@/services/api";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { isWorkingNow } from "@/utils/timeUtils";

const EnrollmentPage = () => {
  const { schemeId } = useParams();
  const navigate = useNavigate();
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [initialAmount, setInitialAmount] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successData, setSuccessData] = useState<any>(null);
  const [selectedPaymentDateOption, setSelectedPaymentDateOption] = useState<'current' | 'next'>('current');
  const [selectedPaymentDay, setSelectedPaymentDay] = useState<number>(1);

  const { data: enrollmentData, isLoading: loading } = useQuery({
    queryKey: ['enrollment-page-data', schemeId],
    queryFn: async () => {
      const [kycRes, schemeRes, ratesRes, termsRes, settingsRes] = await Promise.all([
        api.get("/kyc/me"),
        api.get(`/schemes/${schemeId}`),
        api.get("/live-rates"),
        api.get("/terms"),
        api.get("/settings")
      ]);
      return {
        kycStatus: kycRes.data?.status || "none",
        scheme: schemeRes.data,
        liveRates: Array.isArray(ratesRes.data) ? ratesRes.data[0] : ratesRes.data,
        terms: termsRes.data?.content || "",
        settings: settingsRes.data
      };
    },
    enabled: !!schemeId,
    refetchInterval: 1500 // Rates update every 1.5 seconds
  });

  const kycStatus = enrollmentData?.kycStatus || null;
  const scheme = enrollmentData?.scheme || null;
  const liveRates = enrollmentData?.liveRates || null;
  const appSettings = enrollmentData?.settings || null;
  const workingStatus = isWorkingNow(appSettings);
  
  const schemeMinAmount = Number(appSettings?.scheme_min_amounts?.find((item: any) => String(item.scheme_id?._id || item.scheme_id) === String(scheme?._id))?.min_amount || 0);
  const isMonthlyScheme = !!scheme?.scheme_type?.toLowerCase().includes('month') && !scheme?.scheme_type?.toLowerCase().includes('anytime') && !scheme?.scheme_type?.toLowerCase().includes('fd');
  const today = new Date();
  const showPaymentDateChooser = isMonthlyScheme && today.getDate() >= 21;
  const currentMonthName = today.toLocaleString('default', { month: 'long' });
  const nextMonthName = new Date(today.getFullYear(), today.getMonth() + 1, 1).toLocaleString('default', { month: 'long' });

  const handleSubmit = async () => {
    if (!accepted) return toast.error("Please accept the terms and conditions");
    if (kycStatus !== "approved") return toast.error("Your KYC must be approved before you can enroll.");
    if (!paymentMethod || !initialAmount) return toast.error("Please fill all required fields");
    if (schemeMinAmount > 0 && Number(initialAmount) < schemeMinAmount) {
      return toast.error(`Minimum amount for this scheme is ₹${schemeMinAmount}`);
    }
    
    // Validation for Transaction ID: Only if NOT Cash AND NOT Online Payment
    if (paymentMethod !== "Cash" && paymentMethod !== "Online Payment" && !transactionId) {
      return toast.error("Transaction ID is required for digital payments");
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("scheme_id", schemeId!);
      formData.append("payment_method", paymentMethod);
      formData.append("initial_deposit_amount", initialAmount);
      if (showPaymentDateChooser) {
        const settingsDay = enrollmentData?.settings?.day || 1;
        const isNextMonth = selectedPaymentDateOption === 'next';
        
        // Calculate based on user's choice, but always use settingsDay
        const chosenMonth = isNextMonth ? today.getMonth() + 1 : today.getMonth();
        const chosenDate = new Date(today.getFullYear(), chosenMonth, settingsDay);
        
        formData.append("actual_date", chosenDate.toISOString());
      } else {
        formData.append("actual_date", new Date().toISOString());
      }
      if (paymentMethod !== "Cash" && paymentMethod !== "Online Payment") {
        formData.append("transaction_id", transactionId);
        if (proofFile) formData.append("enrollment_proof", proofFile);
      }

      const res = await api.post("/enrollments", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      if (res.data.success || res.status === 201) {
        const enrollmentRes = res.data;
        if (enrollmentRes.payment_url) {
          toast.success("Redirecting to payment gateway...");
          window.location.href = enrollmentRes.payment_url;
          return;
        } else if (enrollmentRes.is_fallback) {
          toast.error("Online payment is temporarily unavailable. Your enrollment is saved as pending. Please pay via Cash or contact admin.");
          navigate("/user/chits");
          return;
        }
        
        // Show success popup with calculation
        setSuccessData({
           grams: getComputedGrams(initialAmount, scheme.metal_type),
           metal: scheme.metal_type.includes('gold') ? 'Gold' : 'Silver',
           rate: scheme.metal_type.includes('gold') ? liveRates.gold_per_gram : liveRates.silver_per_gram
        });
        setShowSuccess(true);
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Enrollment failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseSuccess = () => {
    setShowSuccess(false);
    navigate("/user/chits");
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  const getComputedGrams = (amount: string, metalType: string) => {
    if (!amount || !liveRates || isNaN(Number(amount))) return 0;
    let rate = 0;
    if (metalType.toLowerCase().includes('gold')) rate = liveRates.gold_per_gram;
    else if (metalType.toLowerCase().includes('silver')) rate = liveRates.silver_per_gram;
    return rate > 0 ? (Number(amount) / rate).toFixed(4) : 0;
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Scheme Enrollment</h1>
        {scheme && <p className="text-muted-foreground">Enrolling in: <span className="text-foreground font-semibold">{scheme.scheme_name}</span> ({scheme.scheme_type})</p>}
      </div>

      {/* KYC Warning */}
      {kycStatus !== "approved" && (
        <div className="flex items-start gap-3 bg-destructive/10 border border-destructive/20 rounded-xl p-4">
          <AlertTriangle className="h-5 w-5 text-destructive flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-sm text-destructive">KYC Verification Required</p>
            <p className="text-sm text-destructive/80">
              {kycStatus === "pending" 
                ? "Your KYC is currently under review. Please wait for approval." 
                : "You must complete your KYC verification before enrolling in a scheme."}
            </p>
            {kycStatus === "none" && (
              <Button variant="link" className="p-0 h-auto text-destructive underline" onClick={() => navigate("/user/profile")}>
                Complete KYC Now
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Terms */}
      <div className="bg-card border rounded-2xl p-6 space-y-4 shadow-sm">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <CheckSquare className="h-5 w-5 text-primary" /> Terms & Conditions
        </h2>
        <div className="bg-muted/30 rounded-xl p-4 h-40 overflow-y-auto text-sm text-muted-foreground border whitespace-pre-wrap">
          {enrollmentData?.terms || (
            <>
              <p>1. The scheme duration is fixed (11 monthly installments + 1 bonus month) and cannot be modified once enrolled.</p>
              <p className="mt-2">2. Installments must be paid on or before the due date every month.</p>
              <p className="mt-2">3. Failure to pay installments regularly may result in scheme cancellation or forfeit of bonus.</p>
              <p className="mt-2">4. Redemption is only available after completing all 11 installments.</p>
              <p className="mt-2">5. Gold/Silver rates at the time of redemption will apply based on system rules.</p>
              <p className="mt-2">6. Making charges, wastage, and GST will be applicable as per the scheme type.</p>
              <p className="mt-2">7. KYC verification is strictly mandatory for enrollment and redemption.</p>
            </>
          )}
        </div>
        <div className="flex items-center gap-3 pt-2">
          <Checkbox id="terms" checked={accepted} onCheckedChange={(v) => setAccepted(!!v)} className="h-5 w-5" />
          <Label htmlFor="terms" className="text-sm font-medium cursor-pointer">I accept the Terms & Conditions</Label>
        </div>
      </div>

      {/* Scheme Description */}
      {scheme && (
        <div className="space-y-4 animate-in fade-in duration-300">
          <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4">
            <p className="text-sm font-semibold text-primary mb-1">Scheme Information:</p>
            <p className="text-sm text-muted-foreground">
              {scheme.scheme_type?.toLowerCase().includes('11+1') && !scheme.scheme_type?.toLowerCase().includes('anytime') && !scheme.scheme_type?.toLowerCase().includes('fd') && "This is a fixed monthly scheme. You must pay the same amount every month for 11 months."}
              {scheme.scheme_type?.toLowerCase().includes('anytime') && "This is a flexible scheme. You can pay any amount month on month as per your convenience."}
              {scheme.scheme_type?.toLowerCase().includes('fd') && "This is a fixed deposit scheme. You need to make a one-time full payment at the time of enrollment. Redemption is available after 11 months."}
            </p>
          </div>
        </div>
      )}

      {/* Enrollment Form */}
      <div className="bg-card border rounded-2xl p-6 space-y-6 shadow-lg shadow-primary/5">
        <h2 className="text-lg font-bold">Enrollment Details</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
             {scheme && liveRates && (
                <div className="space-y-1">
                   <Label className="text-xs font-black uppercase tracking-widest text-primary">
                     {scheme.metal_type.includes('gold') ? 'Gold Rate' : 'Silver Rate'}:
                   </Label>
                   <div className="text-2xl font-black text-foreground">
                     ₹{scheme.metal_type.includes('gold') ? liveRates.gold_per_gram : liveRates.silver_per_gram}/g
                   </div>
                </div>
             )}

            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {scheme.scheme_type?.toLowerCase().includes('fd') ? "Full Deposit Amount (₹)" : "Initial Monthly Deposit (₹)"}
              </Label>
              <Input 
                type="number" 
                placeholder={scheme.scheme_type?.toLowerCase().includes('fd') ? "e.g. 50000" : "e.g. 5000"} 
                className="h-12 rounded-xl text-lg font-bold"
                value={initialAmount}
                onChange={(e) => setInitialAmount(e.target.value)}
                min={schemeMinAmount || 0}
              />
              {schemeMinAmount > 0 && (
                <p className="text-xs text-muted-foreground mt-2">Minimum amount for this scheme is ₹{schemeMinAmount}</p>
              )}
              {initialAmount && !isNaN(Number(initialAmount)) && (
                <div className="p-3 bg-primary/10 rounded-xl border border-primary/20 animate-in zoom-in-95 duration-200">
                   <p className="text-[10px] font-black uppercase tracking-widest text-primary/70">Estimated Accumulation</p>
                   <p className="text-lg font-black text-primary">
                    {getComputedGrams(initialAmount, scheme.metal_type)} Grams
                   </p>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2 pt-1">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="h-12 rounded-xl font-semibold">
                  <SelectValue placeholder="Select method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Online Payment">Online Payment (Instamojo)</SelectItem>
                  <SelectItem value="Cash">Cash</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {paymentMethod !== "Cash" && paymentMethod !== "Online Payment" && paymentMethod !== "" && (
          <div className="space-y-6 p-4 bg-muted/20 border rounded-2xl animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Transaction ID / Reference Number</Label>
              <Input 
                placeholder="Enter 12-digit transaction ID" 
                className="h-12 rounded-xl bg-background"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Payment Proof (Screenshot/Receipt)</Label>
              <div className="flex items-center gap-4">
                <Input 
                  type="file" 
                  className="hidden" 
                  id="proof-upload" 
                  onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                />
                <Button 
                  variant="outline" 
                  className="w-full h-12 rounded-xl border-dashed border-2 bg-background flex items-center gap-2"
                  onClick={() => document.getElementById("proof-upload")?.click()}
                >
                  <Upload className="h-4 w-4" /> 
                  {proofFile ? proofFile.name : "Select Proof Document"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {showPaymentDateChooser && (
          <div className="space-y-4 p-5 bg-primary/5 rounded-[2rem] border-2 border-primary/20 shadow-inner">
            <div className="space-y-3">
              <Label className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2">
                <AlertTriangle className="h-3 w-3" />
                Enrollment Timing Option
              </Label>
              <p className="text-[10px] text-muted-foreground font-medium italic mb-2">
                Since you are enrolling after the 20th, please choose when your scheme should officially start.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  className={`w-full rounded-2xl border-2 px-4 py-4 text-left transition-all ${selectedPaymentDateOption === 'current' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-background text-muted-foreground border-muted hover:border-primary/30'}`}
                  onClick={() => setSelectedPaymentDateOption('current')}
                >
                  <p className="text-xs font-black uppercase tracking-wider mb-1">Current Month</p>
                  <p className="text-[10px] opacity-80 leading-tight font-bold">Next payment due 1st-10th of {nextMonthName}.</p>
                </button>
                <button
                  type="button"
                  className={`w-full rounded-2xl border-2 px-4 py-4 text-left transition-all ${selectedPaymentDateOption === 'next' ? 'bg-primary text-white border-primary shadow-lg shadow-primary/20' : 'bg-background text-muted-foreground border-muted hover:border-primary/30'}`}
                  onClick={() => setSelectedPaymentDateOption('next')}
                >
                  <p className="text-xs font-black uppercase tracking-wider mb-1">Next Month</p>
                  <p className="text-[10px] opacity-80 leading-tight font-bold">First due date scheduled for the month after next.</p>
                </button>
              </div>
            </div>
          </div>
        )}
        {!workingStatus.isWorking && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 animate-in fade-in zoom-in-95 duration-300">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-sm font-bold text-amber-800">
              Enrollment Locked: {workingStatus.reason}
            </p>
          </div>
        )}

        <Button 
          className="w-full h-14 rounded-xl text-lg font-bold shadow-xl shadow-primary/20" 
          disabled={!accepted || kycStatus !== "approved" || submitting || !workingStatus.isWorking}
          onClick={handleSubmit}
        >
          {submitting ? (
            <> <Loader2 className="h-5 w-5 mr-2 animate-spin" /> Enrolling... </>
          ) : (
            <> <CheckSquare className="h-5 w-5 mr-2" /> Confirm & Complete Enrollment </>
          )}
        </Button>
      </div>

      {/* Success Dialog */}
      <Dialog open={showSuccess} onOpenChange={handleCloseSuccess}>
        <DialogContent className="sm:max-w-md bg-card border-2">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-center text-primary">Enrollment Success!</DialogTitle>
            <DialogDescription className="text-center font-medium">
               Your enrollment has been successfully submitted.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-primary/5 border rounded-2xl p-8 my-4 text-center space-y-2">
             <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-70">Estimated Metal To Be Obtained</p>
             <div className="flex flex-col items-center justify-center">
                <span className="text-5xl font-black text-primary leading-tight">{successData?.grams}</span>
                <span className="text-sm font-bold uppercase text-primary/80">Grams {successData?.metal}</span>
             </div>
             <p className="text-[10px] font-medium text-muted-foreground opacity-80 pt-2 italic">
                Calculation based on live rate: ₹{successData?.rate}/g
             </p>
          </div>
          <Button onClick={handleCloseSuccess} className="w-full h-12 rounded-xl font-bold text-base shadow-lg shadow-primary/20">
             Proceed to My Chits
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EnrollmentPage;

