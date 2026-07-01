import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Gem, CreditCard, Loader2, CheckCircle2, AlertCircle, MessageSquare, FileText, Download, History, ArrowLeft, Calendar, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useAuth } from "@/context/AuthContext";
import api from "@/services/api";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { isWorkingNow } from "@/utils/timeUtils";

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

const EnrolledSchemeDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { userInfo } = useAuth();
  const queryClient = useQueryClient();
  
  // Payment Form State
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [amount, setAmount] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [isExcuseModalOpen, setIsExcuseModalOpen] = useState(false);
  const [excuseMessage, setExcuseMessage] = useState("");

  const [isReceiptViewOpen, setIsReceiptViewOpen] = useState(false);
  const [selectedReceiptData, setSelectedReceiptData] = useState<any>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  // Queries
  const { data: globalData, isLoading: loading } = useQuery({
    queryKey: ['enrolled-scheme-detail', id],
    queryFn: async () => {
      const [enrollRes, ratesRes, settingsRes] = await Promise.all([
        api.get(`/enrollments/${id}`),
        api.get("/live-rates"),
        api.get("/settings")
      ]);
      
      return {
        enrollment: enrollRes.data as Enrollment,
        liveRates: ratesRes.data[0] || ratesRes.data,
        appSettings: settingsRes.data
      };
    },
    refetchInterval: 1500
  });

  const { data: paymentLogs = [], isLoading: loadingPayments } = useQuery({
    queryKey: ['enrollment-payments', id],
    queryFn: async () => {
      const { data } = await api.get(`/payments/enrollment/${id}`);
      return data;
    },
    enabled: !!id
  });

  const { data: myExcuses = [] } = useQuery({
    queryKey: ['enrollment-excuses', id],
    queryFn: async () => {
      const { data } = await api.get(`/excuses/my/${id}`);
      return data;
    },
    enabled: !!id
  });

  const { data: myRedemptions = [] } = useQuery({
    queryKey: ['my-redemptions', id],
    queryFn: async () => {
      const { data } = await api.get('/redemptions/my');
      return data;
    },
    enabled: !!id
  });

  const enrollment = globalData?.enrollment;
  const liveRates = globalData?.liveRates;
  const appSettings = globalData?.appSettings;
  const workingStatus = isWorkingNow(appSettings);

  const schemeType = enrollment?.scheme_id?.scheme_type?.toLowerCase() || "";
  const isAnytime = schemeType.includes("anytime");
  const isFd = schemeType.includes("fd");
  const isMonthly = schemeType.includes("month") && !isAnytime && !isFd;
  const schemeMinAmount = Number(appSettings?.scheme_min_amounts?.find((item: any) => String(item.scheme_id?._id || item.scheme_id) === String(enrollment?.scheme_id?._id))?.min_amount || 0);
  const excuseLimit = Number(appSettings?.excuse_limit || 3);
  const hasAnyExcuse = myExcuses.length > 0;
  const hasReachedExcuseLimit = isMonthly && myExcuses.length > excuseLimit;
  const nextDueDate = enrollment ? new Date(new Date(enrollment.createdAt).setMonth(new Date(enrollment.createdAt).getMonth() + (enrollment.paidMonths || 0))) : null;
  const nextDueMonth = enrollment ? (enrollment.paidMonths || 0) + 1 : 1;
  const redemptionRequest = myRedemptions.find((r: any) => String(r.enrollment_scheme_id?._id) === String(id));
  const hasRedemptionRequest = Boolean(redemptionRequest);
  const isCompleted = enrollment?.status === "completed";
  
  // Check if scheme has reached its end date (11 months from enrollment)
  const isSchemeCompleted = enrollment ? (() => {
    const enrollmentDate = new Date(enrollment.createdAt);
    const schemeEndDate = new Date(enrollmentDate);
    schemeEndDate.setMonth(schemeEndDate.getMonth() + 11);
    return new Date() >= schemeEndDate;
  })() : false;
  
  const actionButtonHidden = isMonthly && !isCompleted && hasReachedExcuseLimit && nextDueDate ? new Date() > nextDueDate : false;
  const monthlyPaymentRows = isMonthly && enrollment ? Array.from({ length: 11 }, (_, index) => {
    const month = index + 1;
    const log = paymentLogs.find((l: any) => l.month === month);
    const status = log ? (log.status === 'approved' ? 'Paid' : log.status === 'pending' ? 'Pending' : log.status.toUpperCase()) : month === nextDueMonth ? 'Next Due' : 'Locked';
    return { month, log, status };
  }) : [];
  const paymentRows = isMonthly
    ? monthlyPaymentRows
    : paymentLogs.map((log: any, index: number) => ({
        month: index + 1,
        log,
        status: log.status === 'approved' ? 'Paid' : log.status === 'pending' ? 'Pending' : log.status?.toUpperCase() || 'UNKNOWN'
      }));

  // Mutations
  const payMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      return api.post("/payments", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
    },
    onSuccess: (res) => {
      if (res.data.success && res.data.payment_url) {
        toast.success("Redirecting to payment gateway...");
        window.location.href = res.data.payment_url;
        return;
      }
      toast.success("Payment submitted successfully!");
      setIsPayModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['enrolled-scheme-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['enrollment-payments', id] });
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Payment failed");
    }
  });

  const excuseMutation = useMutation({
    mutationFn: async (data: any) => {
      return api.post("/excuses/request", data);
    },
    onSuccess: () => {
      toast.success("Excuse request submitted successfully");
      setIsExcuseModalOpen(false);
      setExcuseMessage("");
      queryClient.invalidateQueries({ queryKey: ['enrolled-scheme-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['enrollment-excuses', id] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to submit excuse");
    }
  });

  const redemptionMutation = useMutation({
    mutationFn: async (enrollmentId: string) => {
      return api.post("/redemptions", { enrollment_scheme_id: enrollmentId });
    },
    onSuccess: () => {
      toast.success("Redemption request submitted!");
      queryClient.invalidateQueries({ queryKey: ['enrolled-scheme-detail', id] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Redemption request failed");
    }
  });

  const getBucketEndDay = (day: number) => {
    if (day <= 5) return 5;
    if (day <= 10) return 10;
    if (day <= 15) return 15;
    if (day <= 20) return 20;
    if (day <= 25) return 25;
    return 31;
  };

  const resetForm = () => {
    setPaymentMethod("");
    setTransactionId("");
    setProofFile(null);
  };

  const getComputedGrams = (amt: string, metalType: string) => {
    if (!amt || !liveRates || isNaN(Number(amt))) return 0;
    let rate = 0;
    if (metalType.toLowerCase().includes('gold')) rate = liveRates.gold_per_gram;
    else if (metalType.toLowerCase().includes('silver')) rate = liveRates.silver_per_gram;
    return rate > 0 ? (Number(amt) / rate).toFixed(4) : 0;
  };

  const handleDownloadPDF = async () => {
    if (!receiptRef.current) return;
    setIsDownloading(true);
    try {
      const canvas = await html2canvas(receiptRef.current, { scale: 3, useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      const isIndividual = selectedReceiptData?.logs?.length === 1;
      const fileName = isIndividual 
        ? `Receipt_${enrollment?._id}_Log_${selectedReceiptData?.logs[0]._id.slice(-6)}.pdf`
        : `Consolidated_Receipt_${enrollment?._id}.pdf`;
      pdf.save(fileName);
      toast.success("Receipt downloaded successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF");
    } finally {
      setIsDownloading(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  if (!enrollment) return <div className="text-center py-20">Scheme not found</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full h-10 w-10">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-2xl font-bold tracking-tight">Scheme Details</h1>
      </div>

      <div className="bg-card border rounded-3xl overflow-hidden shadow-sm">
        <div className="p-6 sm:p-10 bg-primary/5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
              <Gem className={`h-7 w-7 sm:h-8 sm:w-8 ${enrollment.scheme_id.metal_type.toLowerCase().includes('gold') ? "text-secondary" : "text-slate-400"}`} />
            </div>
            <div>
              <h3 className="font-extrabold text-xl sm:text-2xl">{enrollment.scheme_id.scheme_name}</h3>
              <div className="flex items-center gap-3 mt-1.5">
                <Badge variant={isCompleted ? "default" : "secondary"} className="rounded-full px-3 py-0.5 uppercase text-[10px] font-bold">
                   {enrollment.status}
                </Badge>
                <code className="text-[11px] bg-muted px-2 py-0.5 rounded font-mono text-muted-foreground">ID: {enrollment._id.toUpperCase()}</code>
              </div>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
             {!isSchemeCompleted && (
                enrollment.scheme_id.scheme_type?.toLowerCase().includes('fd') ? (
                  <Badge variant="outline" className="bg-success/10 text-success border-success/20 py-1.5 px-4 font-bold rounded-xl">Fully Paid</Badge>
                ) : (!actionButtonHidden && (() => {
                  const enrollmentDate = new Date(enrollment.createdAt);
                  const enrollmentDay = enrollmentDate.getDate();
                  const today = new Date();
                  const eligibilityDate = new Date(enrollmentDate);
                  eligibilityDate.setMonth(enrollmentDate.getMonth() + (enrollment.paidMonths || 0));
                  const bucketEndDay = getBucketEndDay(enrollmentDay);
                  const bucketEndDate = new Date(eligibilityDate);
                  bucketEndDate.setDate(bucketEndDay);

                  const isDueReached = today >= eligibilityDate;
                  const isAnytime = enrollment.scheme_id.scheme_type?.toLowerCase().includes('anytime');
                  const isExcuseTime = !isAnytime && today > eligibilityDate && today <= bucketEndDate;
                  return (
                    <Button 
                      size="lg" 
                      className="rounded-2xl px-6 font-bold shadow-lg shadow-primary/20"
                      onClick={() => {
                        setAmount(enrollment.initial_deposit_amount.toString());
                        setIsPayModalOpen(true);
                      }}
                      disabled={(!isAnytime && !isDueReached) || !workingStatus.isWorking}
                    >
                      <CreditCard className="h-5 w-5 mr-3" /> 
                      {!workingStatus.isWorking ? "Payments Locked" : isExcuseTime ? "Manage / Request Excuse" : isAnytime ? "Pay Again" : isDueReached ? "Pay Monthly" : "Paid for this Month"}
                    </Button>
                  );
                })())
             )}
             {isSchemeCompleted && !hasRedemptionRequest && (
                <Button size="lg" className="rounded-2xl px-6" onClick={() => redemptionMutation.mutate(enrollment._id)} disabled={redemptionMutation.isPending}>
                  {redemptionMutation.isPending ? <Loader2 className="h-5 w-5 animate-spin mr-3" /> : <CheckCircle2 className="h-5 w-5 mr-3" />}
                   Request Redemption
                </Button>
             )}
             {isSchemeCompleted && hasRedemptionRequest && (
                <Badge variant="secondary" className="rounded-full px-4 py-1 uppercase text-[10px] font-bold">Redemption Requested</Badge>
             )}
          </div>
          {isMonthly && nextDueDate && (
            <div className="px-6 pb-6 text-sm text-muted-foreground">
              Next due date: {format(nextDueDate, 'dd MMM yyyy')} • Amount: ₹{enrollment.initial_deposit_amount}
            </div>
          )}
        </div>

        <div className="p-6 sm:p-10 space-y-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                <div className="space-y-1">
                    <Label className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">Metal Type</Label>
                    <p className="font-bold text-lg flex items-center gap-2 capitalize">
                        <span className={`w-3 h-3 rounded-full ${enrollment.scheme_id.metal_type.toLowerCase().includes('gold') ? 'bg-secondary shadow-[0_0_8px_rgba(234,179,8,0.5)]' : 'bg-slate-400'}`}></span>
                        {enrollment.scheme_id.metal_type}
                    </p>
                </div>
                <div className="space-y-1">
                    <Label className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">Scheme Type</Label>
                    <p className="font-bold text-lg">{enrollment.scheme_id.scheme_type}</p>
                </div>
                <div className="space-y-1">
                    <Label className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">Enrolled On</Label>
                    <p className="font-bold text-lg flex items-center gap-2"><Calendar className="h-4 w-4 text-primary" /> {format(new Date(enrollment.createdAt), 'dd/MM/yyyy HH:mm')}</p>
                </div>
                <div className="space-y-1">
                    <Label className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">Total Duration</Label>
                    <p className="font-bold text-lg italic">11 Months</p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-primary/5 border border-primary/10 rounded-3xl p-6 relative overflow-hidden group">
                    <div className="absolute -right-4 -bottom-4 bg-primary/5 w-24 h-24 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
                    <Label className="text-[11px] uppercase text-primary font-black tracking-widest mb-2 block">Total Grams Accumulated</Label>
                    <p className="text-4xl font-extrabold text-primary">{enrollment.totalAccumulatedGrams || 0}g</p>
                </div>
                <div className="bg-secondary/5 border border-secondary/20 rounded-3xl p-6 relative overflow-hidden group">
                     <div className="absolute -right-4 -bottom-4 bg-secondary/5 w-24 h-24 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
                    <Label className="text-[11px] uppercase text-secondary font-black tracking-widest mb-2 block">Total Paid Amount</Label>
                    <p className="text-4xl font-extrabold text-secondary">₹{enrollment.totalPaidAmount || 0}</p>
                </div>
                {!isAnytime && !isFd && (
                  <div className="bg-muted/50 border rounded-3xl p-6 flex flex-col justify-center">
                      <Label className="text-[11px] uppercase text-muted-foreground font-black tracking-widest mb-2 block">Payments Status</Label>
                      <div className="space-y-2">
                          <div className="flex justify-between text-xs font-bold">
                              <span>{enrollment.paidMonths || 0} / 11 Months</span>
                              <span>{Math.round(((enrollment.paidMonths || 0) / 11) * 100)}%</span>
                          </div>
                          <Progress value={((enrollment.paidMonths || 0) / 11) * 100} className="h-2.5" />
                      </div>
                  </div>
                )}
            </div>

            <div className="space-y-4">
                <div className="flex items-center gap-3 border-b pb-4">
                    <History className="h-5 w-5 text-primary" />
                    <h4 className="font-bold text-lg uppercase tracking-tight">Payment Logs & Receipts</h4>
                </div>

                {loadingPayments ? (
                    <div className="flex justify-center p-10"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                ) : paymentLogs.length === 0 ? (
                    <div className="text-center py-10 bg-muted/20 border border-dashed rounded-2xl">
                        <p className="text-muted-foreground italic text-sm">No payment records found yet.</p>
                    </div>
                ) : (
                    <div className="border rounded-2xl overflow-hidden bg-background shadow-sm">
                        <div className="bg-muted/50 px-6 py-4 font-black text-[10px] uppercase text-muted-foreground grid grid-cols-9 gap-4 border-b">
                            <div>{['Anytime', 'FD'].some(type => enrollment.scheme_id?.scheme_type?.includes(type)) ? 'Synopsis' : 'Month'}</div>
                            <div className="col-span-1">Invoice</div>
                            <div>Date</div>
                            <div>Amount</div>
                            <div>Grams</div>
                            <div>Live Rate</div>
                            <div>Method</div>
                            <div className="col-span-2 text-right">Actions</div>
                        </div>
                        <div className="divide-y">
                            {paymentRows.map((row: any, index: number) => {
                                const { month, log, status } = row;
                                const isApproved = log?.status === 'approved';
                                const badgeVariant = status === 'Paid' ? 'default' : status === 'Pending' || status === 'Next Due' ? 'secondary' : 'destructive';
                                return (
                                <div key={log?._id || `month-${month}`} className="grid grid-cols-9 gap-4 px-6 py-4 text-sm items-center hover:bg-muted/30 transition-colors">
                                    <div className="font-bold text-primary">
                                        {isMonthly ? `Month ${month}` : index + 1}
                                    </div>
                                    <div className="text-[10px] font-mono opacity-60 truncate">{log?.invoice_id || '---'}</div>
                                    <div className="text-muted-foreground leading-tight">
                                        <span className="block font-medium">{log?.createdAt ? format(new Date(log.createdAt), 'dd/MM/yy') : '---'}</span>
                                        <span className="text-[10px] opacity-70">{log?.createdAt ? format(new Date(log.createdAt), 'HH:mm') : ''}</span>
                                    </div>
                                    <div className="font-extrabold">{log?.amount ? `₹${log.amount}` : '---'}</div>
                                    <div className="text-primary font-black">{log?.gram_value != null ? `${log.gram_value}g` : '---'}</div>
                                    <div className="text-secondary font-bold text-[10px]">{log?.live_rate ? `₹${log.live_rate}/g` : '---'}</div>
                                    <div className="text-muted-foreground whitespace-nowrap text-xs">{log?.payment_method || '---'}</div>
                                    <div className="col-span-2 flex items-center justify-end gap-2">
                                        <Badge variant={badgeVariant} className="text-[9px] rounded-full px-2 h-5 font-bold">
                                            {status}
                                        </Badge>
                                        {isApproved && (
                                            <div className="flex gap-1">
                                                <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg border-primary/20 text-primary hover:bg-primary/5" onClick={() => { setSelectedReceiptData({ enrollment, logs: [log] }); setIsReceiptViewOpen(true); }}>
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                                <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg border-primary/20 text-primary hover:bg-primary/5" onClick={() => { setSelectedReceiptData({ enrollment, logs: [log] }); setTimeout(handleDownloadPDF, 100); }}>
                                                    <Download className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                        <div className="bg-muted/10 p-4 border-t flex justify-between items-center px-6">
                            <p className="text-[10px] text-muted-foreground font-bold italic">* Individual receipts are available for approved payments only.</p>
                            <Button size="sm" variant="outline" className="border-primary text-primary hover:bg-primary font-bold transition-all hover:text-white" onClick={() => { 
                                const approvedLogs = paymentLogs.filter((l: any) => l.status === 'approved');
                                if (approvedLogs.length === 0) return toast.error("No approved payments to show");
                                setSelectedReceiptData({ enrollment, logs: approvedLogs });
                                setIsReceiptViewOpen(true);
                            }}>
                                <FileText className="h-4 w-4 mr-2" /> Consolidated Receipt
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
      </div>

      {/* Payment Modal */}
      <Dialog open={isPayModalOpen} onOpenChange={setIsPayModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl overflow-hidden p-0 border-none shadow-2xl">
            <div className="bg-primary p-6 text-white">
                <DialogTitle className="text-2xl font-black uppercase tracking-tight">Payment Setup</DialogTitle>
                <p className="opacity-70 text-xs font-medium mt-1 uppercase tracking-widest">{enrollment.scheme_id.scheme_name}</p>
            </div>
            <div className="p-6 space-y-6">
                {!enrollment.scheme_id.scheme_type?.toLowerCase().includes('anytime') && (
                    <div className="bg-muted/30 rounded-2xl p-4 border space-y-3">
                        <div className="flex justify-between text-xs font-bold uppercase text-muted-foreground">
                            <span>Installment Progress</span>
                            <span>{enrollment.paidMonths || 0} / 11 Paid</span>
                        </div>
                        <Progress value={((enrollment.paidMonths || 0) / 11) * 100} className="h-2" />
                    </div>
                )}

                {(() => {
                    const today = new Date();
                    const enrollmentDate = new Date(enrollment.createdAt);
                    const enrollmentDay = enrollmentDate.getDate();
                    const bucketEndDay = getBucketEndDay(enrollmentDay);
                    const nextDueMonth = (enrollment.paidMonths || 0) + 1;
                    const targetEligibilityDate = new Date(enrollmentDate);
                    targetEligibilityDate.setMonth(enrollmentDate.getMonth() + (nextDueMonth - 1));
                    targetEligibilityDate.setDate(enrollmentDay);

                    const bucketEndDate = new Date(targetEligibilityDate);
                    bucketEndDate.setDate(bucketEndDay);

                    const isDueReached = today >= targetEligibilityDate;
                    const isAnytime = enrollment.scheme_id.scheme_type?.toLowerCase().includes('anytime');
                    const isExcuseTime = !isAnytime && today > targetEligibilityDate && today <= bucketEndDate;
                    const isAfterBucket = !isAnytime && today > bucketEndDate;
                    
                    const currentMonthExcuse = myExcuses.find((ex: any) => ex.month === (targetEligibilityDate.getMonth() + 1) && ex.year === targetEligibilityDate.getFullYear());
                    const isExcuseApproved = currentMonthExcuse?.status === 'approved';
                    const isBlocked = (today > targetEligibilityDate) && !isExcuseApproved;
                    const hasReachedExcuseLimit = isMonthly && myExcuses.length > excuseLimit;
                    
                    if (isBlocked && !isAnytime) {
                    return (
                        <div className={`p-6 ${isAfterBucket ? "bg-destructive/5 border-destructive/20" : "bg-orange-500/5 border-orange-500/20"} border rounded-3xl text-center space-y-4`}>
                        <AlertCircle className={`h-12 w-12 ${isAfterBucket ? "text-destructive" : "text-orange-600"} mx-auto`} />
                        <div className="space-y-1">
                            <p className={`text-lg font-black ${isAfterBucket ? "text-destructive" : "text-orange-700"} uppercase tracking-tighter italic`}>
                            {isAfterBucket ? "Payment Locked" : "Excuse Period Active"}
                            </p>
                            <p className="text-[11px] text-muted-foreground font-bold leading-relaxed">
                            {isAfterBucket ? `System access restricted as the excuse bucket (until ${bucketEndDay}th) has expired. Please contact admin.` : `Your monthly due date (${enrollmentDay}th) has passed. You are now in the excuse window (until ${bucketEndDay}th).`}
                            </p>
                        </div>
                        {!currentMonthExcuse ? (
                            <Button className={`${isAfterBucket ? 'bg-destructive' : 'bg-orange-600'} w-full h-11 rounded-xl shadow-lg`} onClick={() => setIsExcuseModalOpen(true)}>Submit Late Fee Excuse</Button>
                        ) : null}
                        </div>
                    );
                    }

                    return (
                    <div className="space-y-6">
                        {liveRates && (
                            <div className="flex gap-4">
                                <div className="flex-1 bg-primary/5 border border-primary/10 rounded-2xl p-4 text-center">
                                    <p className="text-[9px] font-black uppercase text-primary/60 mb-1 tracking-widest">Live Rate</p>
                                    <p className="text-lg font-black text-primary">₹{enrollment.scheme_id.metal_type.toLowerCase().includes('gold') ? liveRates.gold_per_gram : liveRates.silver_per_gram}/g</p>
                                </div>
                                <div className="flex-1 bg-secondary/5 border border-secondary/20 rounded-2xl p-4 text-center">
                                    <p className="text-[9px] font-black uppercase text-secondary/60 mb-1 tracking-widest">Est. Grams</p>
                                    <p className="text-lg font-black text-secondary">{getComputedGrams(amount, enrollment.scheme_id.metal_type)}g</p>
                                </div>
                            </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase tracking-widest ml-1 opacity-60">Amount (₹)</Label>
                                <Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min={schemeMinAmount || 0} disabled={!isAnytime && !enrollment.scheme_id.scheme_type?.toLowerCase().includes('fd')} className="h-12 rounded-xl font-extrabold text-lg border-2 focus:ring-primary shadow-sm" />
                                {schemeMinAmount > 0 && (
                                  <p className="text-[11px] text-muted-foreground mt-1">Minimum payment for this scheme is ₹{schemeMinAmount}</p>
                                )}
                            </div>
                            {!isAnytime && <div className="space-y-2"><Label className="text-[10px] font-black uppercase tracking-widest ml-1 opacity-60">Target Month</Label><Input value={`Month ${nextDueMonth}`} disabled className="h-12 rounded-xl bg-muted/50 font-extrabold text-primary border-none shadow-none" /></div>}
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest ml-1 opacity-60 text-muted-foreground">Payment Method</Label>
                            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                                <SelectTrigger className="h-12 rounded-xl border-2 font-bold"><SelectValue placeholder="Select Payment Gateway" /></SelectTrigger>
                                <SelectContent className="rounded-xl"><SelectItem value="Online Payment" className="font-bold py-3"><div className="flex items-center gap-2">Instamojo / Razorpay</div></SelectItem><SelectItem value="Cash" className="font-bold py-3">Cash Collection</SelectItem></SelectContent>
                            </Select>
                        </div>

                        {!workingStatus.isWorking && (
                            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3">
                                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                                <p className="text-xs font-bold text-amber-800">
                                    Payments Locked: {workingStatus.reason}
                                </p>
                            </div>
                        )}

                        <Button className="w-full h-14 rounded-2xl font-black text-lg shadow-xl shadow-primary/20 mt-4" disabled={payMutation.isPending || !workingStatus.isWorking} onClick={() => {
                            const numericAmount = Number(amount);
                            if (!paymentMethod || !amount || numericAmount <= 0) return toast.error("Complete all fields");
                            if (schemeMinAmount > 0 && numericAmount < schemeMinAmount) return toast.error(`Minimum payment for this scheme is ₹${schemeMinAmount}`);
                            const formData = new FormData();
                            formData.append("enrollment_scheme_id", enrollment._id);
                            formData.append("amount", amount);
                            formData.append("payment_method", paymentMethod);
                            payMutation.mutate(formData);
                        }}>
                            {payMutation.isPending ? <Loader2 className="h-6 w-6 animate-spin mr-3" /> : <CreditCard className="h-6 w-6 mr-3" />}
                            CONTINUE TO SECURE PAYMENT
                        </Button>
                    </div>
                    );
                })()}
            </div>
        </DialogContent>
      </Dialog>

      {/* Excuse Modal */}
      <Dialog open={isExcuseModalOpen} onOpenChange={setIsExcuseModalOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader><DialogTitle className="flex items-center gap-3 text-xl font-black uppercase tracking-tight"><MessageSquare className="h-6 w-6 text-primary" /> Submission: Late Fee Excuse</DialogTitle></DialogHeader>
          <div className="space-y-4 py-6">
            <Label className="text-[10px] font-black uppercase tracking-widest ml-1 opacity-70">Reason for Delayed Payment</Label>
            <Input placeholder="Enter your detailed reason here..." value={excuseMessage} onChange={(e) => setExcuseMessage(e.target.value)} className="h-14 rounded-2xl border-2 italic" />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsExcuseModalOpen(false)} className="rounded-xl font-bold">DISCARD</Button>
            <Button onClick={() => {
                 if (!excuseMessage) return toast.error("Message required");
                 const today = new Date();
                 excuseMutation.mutate({ enrollment_scheme_id: id, message: excuseMessage, month: today.getMonth() + 1, year: today.getFullYear() });
            }} disabled={excuseMutation.isPending} className="rounded-xl px-8 font-black">SUBMIT REQUEST</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt View */}
      <Dialog open={isReceiptViewOpen} onOpenChange={setIsReceiptViewOpen}>
        <DialogContent className="max-w-[850px] w-[95vw] max-h-[90vh] overflow-y-auto p-0 rounded-3xl border-none shadow-2xl">
          <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-md p-4 border-b flex justify-between items-center px-8">
             <DialogHeader><DialogTitle className="font-black uppercase tracking-widest text-sm text-muted-foreground">Document Viewer: Scheme Receipt</DialogTitle></DialogHeader>
             <div className="flex gap-2">
                <Button variant="default" className="rounded-full shadow-lg h-9 font-bold px-6" onClick={handleDownloadPDF} disabled={isDownloading}>
                    {isDownloading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
                    DOWNLOAD PDF
                </Button>
                <Button variant="ghost" size="icon" className="rounded-full h-9 w-9" onClick={() => setIsReceiptViewOpen(false)}>×</Button>
             </div>
          </div>
          <div className="p-4 sm:p-12 bg-muted/40">
            <div ref={receiptRef} className="bg-white text-black p-12 shadow-2xl mx-auto rounded-sm border-t-8 border-primary" style={{ width: "100%", maxWidth: "800px", minHeight: "800px", fontFamily: "'Inter', sans-serif" }}>
                <div className="border-[1.5px] border-black p-10 space-y-10 relative">
                   {/* Watermark/Logo element could go here */}
                  <div className="text-center space-y-3">
                      <h1 className="text-5xl font-black uppercase tracking-tighter text-black">{appSettings?.app_name || 'NAS Jewellery'}</h1>
                      <div className="flex items-center justify-center gap-4 text-xs font-bold uppercase tracking-widest opacity-60">
                        <span>{appSettings?.address}</span>
                        <div className="w-1 h-1 rounded-full bg-black"></div>
                        <span>Contact {appSettings?.phone || '7548814113'}</span>
                      </div>
                  </div>

                  <div className="grid grid-cols-2 gap-10 border-y py-8 border-black/10">
                    <div className="space-y-2">
                        <h3 className="font-black text-[9px] uppercase tracking-[0.2em] opacity-40 mb-3">Member Information</h3>
                        <p className="text-sm font-extrabold uppercase">{userInfo?.name}</p>
                        <p className="text-xs font-medium opacity-70">{userInfo?.email}</p>
                        <p className="text-xs font-medium opacity-70">{userInfo?.phone || '+91'}</p>
                    </div>
                    <div className="text-right space-y-2">
                        <h3 className="font-black text-[9px] uppercase tracking-[0.2em] opacity-40 mb-3">Scheme Verification</h3>
                        <p className="text-sm font-extrabold uppercase">{enrollment?.scheme_id?.scheme_name}</p>
                        <p className="text-xs font-medium opacity-70">Enrolled: {format(new Date(enrollment.createdAt), 'dd MMMM yyyy HH:mm')}</p>
                        <p className="text-xs font-bold text-primary">Enrollment ID: {enrollment?._id.toUpperCase()}</p>
                        {selectedReceiptData?.logs.length === 1 && selectedReceiptData.logs[0].invoice_id && (
                           <p className="text-sm font-black text-primary mt-2">Invoice: {selectedReceiptData.logs[0].invoice_id}</p>
                        )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-center bg-black text-white py-2 text-[10px] font-black tracking-[0.3em] uppercase">Transaction Statement</h3>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b-2 border-black">
                            <th className="p-3 text-left text-[9px] uppercase font-black">Ref</th>
                            <th className="p-3 text-left text-[9px] uppercase font-black">Date</th>
                            <th className="p-3 text-left text-[9px] uppercase font-black">Description</th>
                            <th className="p-3 text-right text-[9px] uppercase font-black">Grams</th>
                            <th className="p-3 text-right text-[9px] uppercase font-black">Rate</th>
                            <th className="p-3 text-right text-[9px] uppercase font-black">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedReceiptData?.logs.map((log: any, i: number) => (
                            <tr key={log._id} className="border-b border-black/5 last:border-black/20">
                                <td className="p-3 text-[11px] font-mono opacity-60">#{log._id.slice(-6).toUpperCase()}</td>
                                <td className="p-3 text-[11px] font-bold">{format(new Date(log.createdAt), 'dd/MM/yy HH:mm')}</td>
                                <td className="p-3 text-[11px] uppercase font-bold text-primary">{enrollment?.scheme_id?.scheme_type} - {['Anytime', 'FD'].some(type => enrollment.scheme_id?.scheme_type?.includes(type)) ? i + 1 : `Month ${log.month}`}</td>
                                <td className="p-3 text-right text-[11px] font-black">{log.gram_value}g</td>
                                <td className="p-3 text-right text-[11px] font-bold opacity-60">₹{log.live_rate}/g</td>
                                <td className="p-3 text-right text-sm font-black italic">₹{log.amount}</td>
                            </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-black/5">
                            <td colSpan={3} className="p-4 text-right text-[10px] uppercase font-black">Accumulated Totals:</td>
                            <td className="p-4 text-right text-xs font-black text-primary">{selectedReceiptData?.logs.reduce((sum: any, l: any) => sum + (l.gram_value || 0), 0).toFixed(4)}g</td>
                            <td className="p-4"></td>
                            <td className="p-4 text-right text-lg font-black italic">₹{selectedReceiptData?.logs.reduce((sum: any, l: any) => sum + l.amount, 0)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EnrolledSchemeDetail;
