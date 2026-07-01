import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Gem, Edit, Eye, CreditCard, FileText, User as UserIcon, Loader2, Users, ArrowLeft, Receipt, Search, UserPlus, CheckSquare, AlertTriangle, Phone, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import api from "@/services/api";
import { toast } from "sonner";
import { format } from "date-fns";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useQuery, useQueryClient } from "@tanstack/react-query";

const SchemeDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  // User View Dialog States
  const [isUserDrillDownOpen, setIsUserDrillDownOpen] = useState(false);
  const [selectedUserForDrillDown, setSelectedUserForDrillDown] = useState<any>(null);
  const [drillDownExpandedEnrollmentId, setDrillDownExpandedEnrollmentId] = useState<string | null>(null);
  
  // Receipt States
  const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState(false);
  const [previewReceiptData, setPreviewReceiptData] = useState<any>(null);
  const [previewReceiptType, setPreviewReceiptType] = useState<'consolidated' | 'single'>('consolidated');

  // Enroll User States
  const [isUserSelectOpen, setIsUserSelectOpen] = useState(false);
  const [isEnrollFormOpen, setIsEnrollFormOpen] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [selectedEnrollUser, setSelectedEnrollUser] = useState<any>(null);
  const [enrollAccepted, setEnrollAccepted] = useState(false);
  const [enrollPaymentMethod, setEnrollPaymentMethod] = useState("Cash");
  const [enrollAmount, setEnrollAmount] = useState("");
  const [enrollSubmitting, setEnrollSubmitting] = useState(false);
  const [showEnrollSuccess, setShowEnrollSuccess] = useState(false);
  const [enrollSuccessData, setEnrollSuccessData] = useState<any>(null);

  // Queries
  const { data: mainData, isLoading: loading } = useQuery({
    queryKey: ['scheme-detail-admin', id],
    queryFn: async () => {
      const [schemeRes, enrollmentsRes, settingsRes, allEnrollmentsRes] = await Promise.all([
        api.get(`/schemes/${id}`),
        api.get("/enrollments/all"),
        api.get("/settings"),
        api.get("/enrollments/all") // Repeated but I might want to just use one
      ]);
      
      const allEnrollments = enrollmentsRes.data;
      const schemeEnrollments = allEnrollments.filter((e: any) => e.scheme_id?._id === id);

      return {
        scheme: schemeRes.data,
        enrollments: schemeEnrollments,
        allEnrollments: allEnrollments,
        settings: settingsRes.data
      };
    }
  });

  // Enroll User - Fetch users, KYC data, rates and terms
  const { data: enrollData } = useQuery({
    queryKey: ['enroll-user-data'],
    queryFn: async () => {
      const [usersRes, kycRes, ratesRes, termsRes] = await Promise.all([
        api.get("/users"),
        api.get("/kyc"),
        api.get("/live-rates"),
        api.get("/terms")
      ]);
      return {
        users: usersRes.data.filter((u: any) => u.role === 'user'),
        kycRecords: kycRes.data,
        liveRates: Array.isArray(ratesRes.data) ? ratesRes.data[0] : ratesRes.data,
        terms: termsRes.data?.content || ""
      };
    },
    enabled: isUserSelectOpen || isEnrollFormOpen
  });

  const { data: drillDownPaymentLogs = [], isLoading: loadingDrillDownPayments } = useQuery({
    queryKey: ['enrollment-payments-drilldown', drillDownExpandedEnrollmentId],
    queryFn: async () => {
      if (!drillDownExpandedEnrollmentId) return [];
      const { data } = await api.get(`/payments/enrollment/${drillDownExpandedEnrollmentId}`);
      return data;
    },
    enabled: !!drillDownExpandedEnrollmentId
  });

  const { data: paymentLogs = [], isLoading: loadingPayments } = useQuery({
    queryKey: ['enrollment-payments-admin', expandedEnrollmentId],
    queryFn: async () => {
      if (!expandedEnrollmentId) return [];
      const { data } = await api.get(`/payments/enrollment/${expandedEnrollmentId}`);
      return data;
    },
    enabled: !!expandedEnrollmentId
  });

  const scheme = mainData?.scheme;
  const enrollments = mainData?.enrollments || [];
  const allEnrollments = mainData?.allEnrollments || [];
  const settings = mainData?.settings;

  const filteredEnrollments = enrollments.filter((en: any) => {
    const s = search.toLowerCase();
    return (
      en.user_id?.name?.toLowerCase().includes(s) ||
      en.user_id?.phone?.includes(s) ||
      en._id?.toLowerCase().includes(s)
    );
  });

  // Group enrollments by user
  const groupedEnrollments = filteredEnrollments.reduce((acc: any[], en: any) => {
    const userId = en.user_id?._id;
    const existing = acc.find(item => item.user._id === userId);
    if (existing) {
      existing.enrollments.push(en);
    } else {
      acc.push({
        user: en.user_id,
        enrollments: [en]
      });
    }
    return acc;
  }, []);

  const handleOpenUserDrillDown = (user: any) => {
    setSelectedUserForDrillDown(user);
    setIsUserDrillDownOpen(true);
    setDrillDownExpandedEnrollmentId(null);
  };

  const handleViewReceipt = async (enrollment: any) => {
    let logs = [];
    try {
      const { data } = await api.get(`/payments/enrollment/${enrollment._id}`);
      logs = data.filter((l: any) => l.status === 'approved');
      if (logs.length === 0) return toast.error("No approved payments to generate receipt");
      setPreviewReceiptData({ enrollment, logs, user: enrollment.user_id });
      setPreviewReceiptType('consolidated');
      setIsReceiptPreviewOpen(true);
    } catch (error) {
       toast.error("Failed to fetch logs");
    }
  };

  const handleViewSingleLogReceipt = (enrollment: any, log: any) => {
    setPreviewReceiptData({ enrollment, log, user: enrollment.user_id });
    setPreviewReceiptType('single');
    setIsReceiptPreviewOpen(true);
  };

  const downloadReceipt = async () => {
    if (!previewReceiptData) return;
    const { enrollment, logs, log } = previewReceiptData;
    const isSingle = previewReceiptType === 'single';
    const element = document.getElementById("receipt-preview-container");
    if (!element) return;
    try {
      const canvas = await html2canvas(element, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Receipt_${isSingle ? `Log_${log._id}` : `Enrollment_${enrollment._id}`}.pdf`);
      toast.success("Receipt downloaded successfully");
    } catch (err) {
      toast.error("Failed to generate PDF");
    }
  };

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  if (!scheme) return <div className="text-center py-20">Scheme not found.</div>;

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full h-10 w-10">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-2xl font-bold tracking-tight">Scheme Details</h1>
        </div>
        <Button 
          onClick={() => { setIsUserSelectOpen(true); setUserSearch(""); }}
          className="h-12 px-6 rounded-2xl font-black text-[11px] uppercase tracking-widest shadow-xl shadow-primary/20 transition-all hover:translate-y-[-2px] active:translate-y-0"
        >
          <UserPlus className="h-4 w-4 mr-2" /> Enroll New User
        </Button>
      </div>

      <div className="bg-card border-2 rounded-[2.5rem] p-8 shadow-xl shadow-black/5 relative overflow-hidden group">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-center gap-6">
                <div className={`p-5 rounded-3xl ${scheme.metal_type === 'gold' ? 'bg-yellow-500/10 text-yellow-600' : 'bg-slate-500/10 text-slate-600'} border-2 border-transparent group-hover:border-current transition-all`}>
                    <Gem className="h-10 w-10" />
                </div>
                <div>
                    <h3 className="text-3xl font-black tracking-tight uppercase">{scheme.scheme_name}</h3>
                    <div className="flex items-center gap-3 mt-2">
                        <Badge variant="outline" className={`capitalize rounded-full px-4 py-1 text-[11px] font-black tracking-[0.2em] ${scheme.metal_type === 'gold' ? 'border-yellow-500/50 text-yellow-600 bg-yellow-500/5' : 'border-slate-400/50 text-slate-600 bg-slate-500/5'}`}>{scheme.metal_type}</Badge>
                        <span className="text-sm font-bold text-muted-foreground uppercase opacity-70">{scheme.scheme_type}</span>
                    </div>
                </div>
            </div>
            <div className="bg-primary/5 px-8 py-4 rounded-[1.5rem] border-2 border-primary/10 flex flex-col items-center justify-center">
                <span className="text-[10px] uppercase font-black tracking-widest text-primary/60 mb-1">Active Members</span>
                <span className="text-3xl font-black text-primary flex items-center gap-2"><Users className="h-6 w-6" /> {enrollments.length}</span>
            </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-center border-b pb-4 gap-4">
            <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-primary" />
                <h2 className="text-xl font-extrabold uppercase tracking-tight">Enrolled Members</h2>
            </div>
            <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                    placeholder="Search name, mobile, ID..." 
                    className="pl-9 h-10 rounded-xl"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
            </div>
        </div>

        {groupedEnrollments.length === 0 ? (
            <div className="text-center py-20 bg-muted/20 rounded-[2.5rem] border-2 border-dashed font-black text-muted-foreground/30 uppercase tracking-widest italic">
                {search ? "No matching members found." : "No members found for this scheme."}
            </div>
        ) : (
            <div className="space-y-8">
                {groupedEnrollments.map((group: any) => {
                  const isExpanded = expandedUserId === group.user._id;
                  const totalGrams = group.enrollments.reduce((sum: number, en: any) => sum + (en.totalAccumulatedGrams || 0), 0);
                  const totalPaid = group.enrollments.reduce((sum: number, en: any) => sum + (en.totalPaidAmount || 0), 0);
                  
                  return (
                    <div key={group.user._id} className="space-y-4">
                        {/* User Summary Card */}
                        <div 
                          onClick={() => setExpandedUserId(isExpanded ? null : group.user._id)}
                          className={`bg-card border-2 rounded-[2rem] p-6 shadow-md transition-all cursor-pointer flex flex-col md:flex-row justify-between items-center gap-6 hover:border-primary/40 ${isExpanded ? 'border-primary ring-4 ring-primary/5' : ''}`}
                        >
                            <div className="flex items-center gap-5">
                                <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center border-2 border-primary/20 shadow-inner">
                                    <UserIcon className="h-8 w-8 text-primary" />
                                </div>
                                <div className="space-y-1">
                                    <h4 className="text-xl font-black uppercase tracking-tight">{group.user?.name || "Unknown"}</h4>
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-x-4 text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-60">
                                        <span>{group.user?.phone}</span>
                                        <span className="hidden sm:inline">·</span>
                                        <span>{group.user?.email}</span>
                                    </div>
                                    <div className="pt-1">
                                       <Badge variant="outline" className="rounded-full px-3 text-[9px] font-black tracking-widest uppercase">
                                          {group.enrollments.length} Enrollment{group.enrollments.length > 1 ? 's' : ''}
                                       </Badge>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-4">
                                <div className="text-right hidden sm:block">
                                    <p className="text-[9px] font-black uppercase text-muted-foreground opacity-50">Total Combined</p>
                                    <p className="text-lg font-black text-primary">{totalGrams.toFixed(3)}g · ₹{totalPaid.toLocaleString()}</p>
                                </div>
                                <div className={`h-10 w-10 rounded-full border-2 flex items-center justify-center transition-transform duration-300 ${isExpanded ? 'rotate-180 border-primary text-primary bg-primary/5' : 'border-muted-foreground/20 text-muted-foreground'}`}>
                                    <ArrowLeft className="h-5 w-5 -rotate-90" />
                                </div>
                            </div>
                        </div>

                        {/* Expandable Enrollments List */}
                        {isExpanded && (
                          <div className="pl-4 sm:pl-10 space-y-6 animate-in slide-in-from-top-4 duration-300">
                             {group.enrollments.map((en: any) => (
                                <div key={en._id} className="bg-card border-2 rounded-[2rem] p-8 shadow-sm hover:border-primary/30 transition-all flex flex-col gap-8 relative overflow-hidden group/en">
                                    <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -z-10 transition-transform group-hover/en:scale-110"></div>
                                    
                                    <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8">
                                        <div className="flex items-center gap-5">
                                            <div className="h-16 w-16 rounded-2xl bg-primary/5 flex items-center justify-center border-2 border-primary/10">
                                                <Badge className="h-8 w-8 rounded-full p-0 flex items-center justify-center font-black text-[10px]">{en.status === 'completed' ? '✓' : '●'}</Badge>
                                            </div>
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-3">
                                                   <h5 className="text-lg font-black uppercase tracking-tight">Enrollment Details</h5>
                                                   <Badge variant={en.status === 'completed' ? 'default' : 'secondary'} className="rounded-full px-3 text-[8px] font-black tracking-widest">{en.status.toUpperCase()}</Badge>
                                                </div>
                                                <p className="text-[10px] text-muted-foreground font-mono opacity-60">ID: {en._id.toUpperCase()}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4 w-full lg:w-auto">
                                            <div className="flex-1 lg:flex-none p-4 rounded-xl bg-muted/40 border border-muted flex flex-col items-center justify-center min-w-[120px] shadow-sm transform transition-transform group-hover/en:-translate-y-1">
                                                <span className="text-[9px] font-black block text-muted-foreground mb-1 uppercase tracking-tighter opacity-70">Grams</span>
                                                <span className="text-2xl font-black text-primary">{en.totalAccumulatedGrams || 0}g</span>
                                            </div>
                                            <div className="flex-1 lg:flex-none p-4 rounded-xl bg-muted/40 border border-muted flex flex-col items-center justify-center min-w-[120px] shadow-sm transform transition-transform group-hover/en:-translate-y-1">
                                                <span className="text-[9px] font-black block text-muted-foreground mb-1 uppercase tracking-tighter opacity-70">Paid</span>
                                                <span className="text-2xl font-black text-primary">₹{(en.totalPaidAmount || 0).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t flex flex-col sm:flex-row justify-between items-center gap-6">
                                        <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                            <CreditCard className="h-3 w-3" />
                                            Joined: {format(new Date(en.createdAt), 'dd/MM/yyyy HH:mm')}
                                        </div>
                                        <div className="flex gap-3 w-full sm:w-auto">
                                            <Button 
                                                onClick={() => setExpandedEnrollmentId(expandedEnrollmentId === en._id ? null : en._id)} 
                                                className="flex-1 sm:flex-none h-10 px-6 rounded-xl font-black text-[10px] uppercase tracking-tighter shadow-xl shadow-primary/20 transition-all active:scale-95" 
                                                variant={expandedEnrollmentId === en._id ? "default" : "secondary"}
                                            >
                                                <Receipt className="h-4 w-4 mr-2" /> 
                                                {expandedEnrollmentId === en._id ? "Hide Logs" : "View Logs"}
                                            </Button>
                                            <Button 
                                                onClick={() => handleViewReceipt(en)} 
                                                className="flex-1 sm:flex-none h-10 px-6 rounded-xl font-black text-[10px] uppercase tracking-tighter border-2 shadow-sm transition-all active:scale-95" 
                                                variant="outline"
                                            >
                                                <FileText className="h-4 w-4 mr-2 text-primary" /> Reciept
                                            </Button>
                                        </div>
                                    </div>

                                    {expandedEnrollmentId === en._id && (
                                      <div className="mt-8 border-2 border-primary/10 rounded-[2rem] overflow-hidden bg-background shadow-inner">
                                         <div className="bg-primary/5 px-6 py-4 font-black text-[9px] uppercase text-primary grid grid-cols-6 gap-4 border-b border-primary/10">
                                             <div>Installment</div><div>Invoice #</div><div>Date</div><div>Amount</div><div>Value</div><div className="text-right">PDF</div>
                                         </div>
                                         <div className="divide-y-2 divide-primary/5 max-h-60 overflow-y-auto custom-scrollbar">
                                            {loadingPayments ? (
                                                <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                                            ) : paymentLogs.length === 0 ? (
                                                <div className="p-8 text-center font-bold text-muted-foreground italic text-xs">No logs found.</div>
                                            ) : (
                                                paymentLogs.map((log: any) => (
                                                    <div key={log._id} className="grid grid-cols-6 gap-4 px-6 py-4 text-xs font-bold items-center hover:bg-primary/5 transition-colors">
                                                        <div className="font-black text-primary">M-{log.month}</div>
                                                        <div className="text-[10px] opacity-60 font-mono">{log.invoice_id || '---'}</div>
                                                        <div className="text-[10px] opacity-60 font-mono">{format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}</div>
                                                        <div className="font-extrabold">₹{log.amount?.toLocaleString()}</div>
                                                        <div className="text-primary font-black">{log.gram_value}g</div>
                                                        <div className="text-right">
                                                            <Button size="icon" variant="ghost" className="h-8 w-8 text-primary rounded-lg" onClick={() => handleViewSingleLogReceipt(en, log)} disabled={log.status !== 'approved'}>
                                                                <Receipt className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                         </div>
                                      </div>
                                    )}
                                </div>
                             ))}
                          </div>
                        )}
                    </div>
                  );
                })}
            </div>
        )}
      </div>

      {/* Audit Preview */}
      <Dialog open={isReceiptPreviewOpen} onOpenChange={setIsReceiptPreviewOpen}>
        <DialogContent className="max-w-[850px] w-[95vw] max-h-[95vh] overflow-y-auto rounded-[3rem] p-0 flex flex-col shadow-2xl border-none">
           <DialogHeader className="p-10 bg-background/90 backdrop-blur-xl sticky top-0 z-10 border-b flex flex-row items-center justify-between"><DialogTitle className="font-black text-3xl uppercase tracking-tighter flex items-center gap-4 text-slate-900 group"><Receipt className="h-8 w-8 text-primary group-hover:rotate-12 transition-transform" /> DOCUMENT ARCHIVE</DialogTitle><Button onClick={downloadReceipt} className="h-12 px-10 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-primary/20">DOWNLOAD OFFICIAL PDF</Button></DialogHeader>
           <div className="p-12 bg-muted/40 flex justify-center overflow-x-auto">
              {previewReceiptData && (
                <div id="receipt-preview-container" className="bg-white text-black p-12 shadow-2xl rounded-sm border-t-[12px] border-slate-900" style={{ width: '800px', minHeight: '1100px', fontFamily: '"Inter", sans-serif' }}>
                   <div className="border-[1.5px] border-slate-900 p-10 space-y-12">
                      <div className="text-center space-y-2">
                        <h1 className="text-6xl font-black m-0 tracking-tighter leading-none">{settings?.app_name || 'NAS JEWELLERS'}</h1>
                        <p className="text-[11px] uppercase tracking-[0.5em] font-black text-slate-400">{settings?.address || 'MAIN HEADQUARTERS ADDRESS'}</p>
                      </div>

                      <div className="flex justify-between border-y-2 py-8 border-slate-900 font-bold text-xs uppercase tracking-widest">
                        <div className="space-y-3">
                            <p className="text-slate-400 font-black">Member Credentials</p>
                            <p className="text-xl font-black">{previewReceiptData?.user?.name}</p>
                            <p className="lowercase font-bold tracking-tight text-sm">{previewReceiptData?.user?.email}</p>
                            <p className="tracking-tighter opacity-60">PH: {previewReceiptData?.user?.phone}</p>
                        </div>
                        <div className="text-right space-y-3">
                            <p className="text-slate-400 font-black">Scheme Verification</p>
                            <p className="text-xl font-black text-primary">{previewReceiptData?.enrollment?.scheme_id?.scheme_name}</p>
                            <p className="text-sm font-black mb-1 italic">{previewReceiptData?.enrollment?.scheme_id?.scheme_type}</p>
                            <p className="tracking-tighter opacity-60">Status: {previewReceiptData?.enrollment?.status?.toUpperCase()}</p>
                            {previewReceiptType === 'single' && previewReceiptData?.log?.invoice_id && (
                               <p className="text-sm font-black mt-2 text-primary">Invoice: {previewReceiptData.log.invoice_id}</p>
                             )}
                        </div>
                      </div>

                      <div className="space-y-6">
                        <h3 className="text-center bg-slate-900 text-white py-4 font-black text-[11px] tracking-[0.4em] uppercase">{previewReceiptType === 'single' ? 'OFFICIAL PAYMENT RECEIPT' : 'CONSOLIDATED SCHEME STATEMENT'}</h3>
                        <table className="w-full border-collapse">
                            <thead>
                                <tr className="border-b-[3px] border-slate-900 font-black text-[10px] uppercase tracking-widest">
                                    <th className="p-4 text-left">Installment</th>
                                    <th className="p-4 text-left">Timestamp</th>
                                    <th className="p-4 text-left">Method</th>
                                    <th className="p-4 text-right">Gram Value</th>
                                    <th className="p-4 text-right">Paid Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y-2 divide-slate-100 font-bold text-sm">
                                {(previewReceiptType === 'single' ? [previewReceiptData?.log] : previewReceiptData?.logs || []).map((l: any) => (
                                    <tr key={l?._id}>
                                        <td className="p-5 font-black uppercase text-[11px]">Installment {l?.month}</td>
                                        <td className="p-5 opacity-50 font-mono text-[11px]">{l?.createdAt ? format(new Date(l.createdAt), 'dd/MM/yyyy HH:mm') : 'NOT RECORDED'}</td>
                                        <td className="p-5 text-[10px] font-black uppercase opacity-70 italic">{l?.payment_method || 'DIGITAL AUTH'}</td>
                                        <td className="p-5 text-right font-black text-primary italic">{l?.gram_value || 0}g</td>
                                        <td className="p-5 text-right font-black text-lg italic">₹{l?.amount?.toLocaleString() || 0}</td>
                                    </tr>
                                ))}
                            </tbody>
                            <tfoot>
                                <tr className="bg-slate-50 border-t-2 border-slate-900 font-black">
                                    <td colSpan={3} className="p-6 text-right uppercase text-[11px] tracking-widest opacity-60 font-black">Final Accumulated Valuation:</td>
                                    <td className="p-6 text-right text-2xl font-black border-l border-slate-200 text-primary italic">{previewReceiptType === 'single' ? previewReceiptData?.log?.gram_value || 0 : (previewReceiptData?.logs || []).reduce((s: number, l: any) => s + (l?.gram_value || 0), 0).toFixed(4)}g</td>
                                    <td className="p-6 text-right text-3xl font-black italic">₹{(previewReceiptType === 'single' ? previewReceiptData?.log?.amount || 0 : (previewReceiptData?.logs || []).reduce((s: number, l: any) => s + (l?.amount || 0), 0)).toLocaleString()}</td>
                                </tr>
                            </tfoot>
                        </table>
                      </div>

                  </div>
                </div>
              )}
            </div>
        </DialogContent>
      </Dialog>

      {/* User Drill-down Dialog */}
      <Dialog open={isUserDrillDownOpen} onOpenChange={setIsUserDrillDownOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-0 shadow-2xl border-0">
          <DialogHeader className="p-6 sticky top-0 bg-background z-10 border-b">
            <div className="flex items-center gap-4">
               <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary border border-primary/20 shadow-inner">
                  <UserIcon className="h-6 w-6" />
               </div>
               <div>
                  <DialogTitle className="text-2xl font-black uppercase tracking-tight">{selectedUserForDrillDown?.name}</DialogTitle>
                  <p className="text-xs text-muted-foreground font-bold tracking-widest uppercase opacity-60">{selectedUserForDrillDown?.phone} · {selectedUserForDrillDown?.email}</p>
               </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-6">
            <h3 className="text-sm font-black uppercase tracking-[0.2em] text-muted-foreground/50 mb-4 px-2">Active & Enrolled Schemes</h3>
            {allEnrollments.filter((e: any) => e.user_id?._id === selectedUserForDrillDown?._id).length === 0 ? (
              <p className="text-center text-muted-foreground bg-muted/20 p-8 rounded-2xl border-dashed border">No enrollments found for this user.</p>
            ) : (
              <div className="grid gap-6">
                {allEnrollments
                  .filter((e: any) => e.user_id?._id === selectedUserForDrillDown?._id)
                  .map((en: any) => (
                    <div key={en._id} className="border-2 rounded-[2rem] p-6 bg-card transition-all relative overflow-hidden group hover:border-primary/40 shadow-sm">
                      <div className="flex flex-col sm:flex-row justify-between items-start md:items-center gap-4 mb-4">
                        <div>
                          <h3 className="font-black text-xl flex items-center gap-3 uppercase tracking-tight">
                            {en.scheme_id?.scheme_name}
                            <Badge variant={en.status === 'active' ? 'default' : 'secondary'} className="rounded-full px-3 text-[9px] font-black uppercase tracking-widest">{en.status}</Badge>
                          </h3>
                          <p className="text-[10px] text-muted-foreground font-bold italic mt-1 uppercase tracking-widest opacity-60">{en.scheme_id?.scheme_type}</p>
                        </div>
                        <div className="flex gap-3">
                          <div className="bg-primary/5 px-4 py-2 rounded-xl text-center border border-primary/10">
                            <span className="text-[9px] block uppercase text-muted-foreground font-black opacity-60">Grams</span>
                            <span className="text-lg font-black text-primary">{en.totalAccumulatedGrams || 0}g</span>
                          </div>
                          <div className="bg-primary/5 px-4 py-2 rounded-xl text-center border border-primary/10">
                            <span className="text-[9px] block uppercase text-muted-foreground font-black opacity-60">Paid</span>
                            <span className="text-lg font-black text-primary">₹{(en.totalPaidAmount || 0).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row justify-between items-center bg-muted/20 p-3 rounded-2xl border gap-3">
                        <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 px-2">Joined: {format(new Date(en.createdAt), 'dd/MM/yyyy HH:mm')}</div>
                        <div className="flex gap-2 w-full sm:w-auto">
                          <Button 
                            onClick={() => setDrillDownExpandedEnrollmentId(drillDownExpandedEnrollmentId === en._id ? null : en._id)} 
                            className="h-9 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest transition-all" 
                            variant={drillDownExpandedEnrollmentId === en._id ? "default" : "secondary"}
                          >
                             {drillDownExpandedEnrollmentId === en._id ? "Close Logs" : "View Logs"}
                          </Button>
                          <Button 
                            onClick={() => {
                               setIsUserDrillDownOpen(false); // Close drilldown
                               handleViewReceipt(en); // Open receipt
                            }} 
                            className="h-9 px-6 rounded-xl font-black text-[10px] uppercase tracking-widest border-2" 
                            variant="outline"
                          >
                             Statement
                          </Button>
                          {en.scheme_id?._id !== id && (
                             <Button 
                               onClick={() => navigate(`/admin/schemes/${en.scheme_id?._id}`)} 
                               className="h-9 w-9 rounded-xl p-0" 
                               variant="outline"
                             >
                                <ArrowLeft className="h-4 w-4 rotate-180" />
                             </Button>
                          )}
                        </div>
                      </div>
                      {drillDownExpandedEnrollmentId === en._id && (
                        <div className="mt-4 border-2 border-primary/10 rounded-2xl overflow-hidden bg-background">
                           <div className="bg-primary/5 px-4 py-3 font-black text-[9px] uppercase text-primary grid grid-cols-6 gap-2 border-b"><div>Month</div><div>Invoice</div><div>Amount</div><div>Grams</div><div>Method</div><div className="text-right">PDF</div></div>
                           <div className="divide-y max-h-40 overflow-y-auto">
                              {loadingDrillDownPayments ? (
                                  <div className="flex justify-center p-6"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                              ) : drillDownPaymentLogs.map((log: any) => (
                                <div key={log._id} className="grid grid-cols-6 gap-2 px-4 py-2 text-xs items-center hover:bg-muted/10 transition-colors">
                                   <div className="font-bold">M-{log.month}</div>
                                   <div className="text-[9px] font-mono opacity-60">{log.invoice_id || '---'}</div>
                                   <div className="font-black">₹{log.amount}</div>
                                   <div className="text-primary font-bold">{log.gram_value}g</div>
                                   <div className="text-[9px] opacity-70 uppercase font-black">{log.payment_method}</div>
                                   <div className="text-right pr-2"><FileText className="h-3 w-3 inline text-primary cursor-pointer" onClick={() => handleViewSingleLogReceipt(en, log)} /></div>
                                </div>
                              ))}
                           </div>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ==== ADMIN ENROLL USER - User Selection Dialog ==== */}
      <Dialog open={isUserSelectOpen} onOpenChange={setIsUserSelectOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-hidden rounded-3xl p-0 shadow-2xl border-0 flex flex-col">
          <DialogHeader className="p-6 border-b bg-muted/10 flex-shrink-0">
            <DialogTitle className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                <UserPlus className="h-5 w-5" />
              </div>
              Select User to Enroll
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-1">Choose a KYC-approved user to enroll in <span className="font-bold text-foreground">{scheme?.scheme_name}</span></DialogDescription>
          </DialogHeader>
          <div className="px-6 pt-4 flex-shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, email..."
                className="pl-10 h-12 rounded-xl border-2"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-6 pb-6 pt-3 space-y-2 min-h-0">
            {(() => {
              const users = enrollData?.users || [];
              const kycRecords = enrollData?.kycRecords || [];
              const filtered = users.filter((u: any) => {
                const s = userSearch.toLowerCase();
                return u.name?.toLowerCase().includes(s) || u.phone?.includes(s) || u.email?.toLowerCase().includes(s);
              });
              if (filtered.length === 0) return (
                <div className="text-center py-16 text-muted-foreground">
                  <Users className="h-10 w-10 mx-auto mb-3 opacity-20" />
                  <p className="font-bold text-sm uppercase tracking-widest opacity-40">No users found</p>
                </div>
              );
              return filtered.map((user: any) => {
                const kycRecord = kycRecords.find((k: any) => k.user_id?._id === user._id || k.user_id === user._id);
                const kycStatus = kycRecord?.status || 'none';
                const isApproved = kycStatus === 'approved';
                return (
                  <div
                    key={user._id}
                    onClick={() => {
                      if (!isApproved) {
                        toast.error(`${user.name}'s KYC is not approved. Status: ${kycStatus}`);
                        return;
                      }
                      setSelectedEnrollUser(user);
                      setIsUserSelectOpen(false);
                      setIsEnrollFormOpen(true);
                      setEnrollAccepted(false);
                      setEnrollAmount("");
                      setEnrollPaymentMethod("Cash");
                    }}
                    className={`flex items-center justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer group ${
                      isApproved
                        ? 'hover:border-primary/40 hover:bg-primary/5 hover:shadow-md'
                        : 'opacity-60 cursor-not-allowed border-dashed'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className={`h-12 w-12 rounded-2xl flex items-center justify-center font-black text-lg border-2 ${
                        isApproved ? 'bg-primary/10 text-primary border-primary/20' : 'bg-muted text-muted-foreground border-muted'
                      }`}>
                        {user.name?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-bold text-base leading-tight">{user.name}</h4>
                        <div className="flex items-center gap-3 mt-1 text-[11px] text-muted-foreground">
                          <span className="flex items-center gap-1"><Phone className="h-3 w-3" /> {user.phone}</span>
                          <span className="flex items-center gap-1"><Mail className="h-3 w-3" /> {user.email}</span>
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={`rounded-full px-3 text-[9px] font-black uppercase tracking-widest ${
                        isApproved
                          ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                          : kycStatus === 'pending'
                          ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                          : 'bg-destructive/10 text-destructive border-destructive/20'
                      }`}
                    >
                      KYC: {isApproved ? 'Verified' : kycStatus}
                    </Badge>
                  </div>
                );
              });
            })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* ==== ADMIN ENROLL USER - Enrollment Form Dialog ==== */}
      <Dialog open={isEnrollFormOpen} onOpenChange={(open) => { setIsEnrollFormOpen(open); if (!open) setSelectedEnrollUser(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl p-0 shadow-2xl border-0">
          <DialogHeader className="p-6 border-b bg-muted/10">
            <DialogTitle className="text-xl font-black uppercase tracking-tight flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                <CheckSquare className="h-5 w-5" />
              </div>
              Enroll User in Scheme
            </DialogTitle>
            {selectedEnrollUser && (
              <div className="flex items-center gap-3 mt-3 p-3 bg-primary/5 rounded-xl border border-primary/10">
                <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-black text-sm">
                  {selectedEnrollUser.name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-sm">{selectedEnrollUser.name}</p>
                  <p className="text-[10px] text-muted-foreground">{selectedEnrollUser.phone} · {selectedEnrollUser.email}</p>
                </div>
                <Badge className="ml-auto rounded-full px-3 text-[9px] font-black bg-emerald-500/10 text-emerald-600 border-emerald-500/20" variant="outline">KYC Verified</Badge>
              </div>
            )}
          </DialogHeader>

          <div className="p-6 space-y-6">
            {/* Terms */}
            <div className="bg-card border rounded-2xl p-5 space-y-4 shadow-sm">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-primary" /> Terms & Conditions
              </h3>
              <div className="bg-muted/30 rounded-xl p-4 h-32 overflow-y-auto text-xs text-muted-foreground border whitespace-pre-wrap">
                {enrollData?.terms || (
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
              <div className="flex items-center gap-3 pt-1">
                <Checkbox id="admin-terms" checked={enrollAccepted} onCheckedChange={(v) => setEnrollAccepted(!!v)} className="h-5 w-5" />
                <Label htmlFor="admin-terms" className="text-xs font-medium cursor-pointer">I confirm the terms have been communicated to the user</Label>
              </div>
            </div>

            {/* Scheme Info */}
            {scheme && (
              <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4">
                <p className="text-xs font-semibold text-primary mb-1">Scheme: {scheme.scheme_name}</p>
                <p className="text-xs text-muted-foreground">
                  {scheme.scheme_type?.toLowerCase().includes('11+1') && !scheme.scheme_type?.toLowerCase().includes('anytime') && !scheme.scheme_type?.toLowerCase().includes('fd') && "Fixed monthly scheme — same amount for 11 months."}
                  {scheme.scheme_type?.toLowerCase().includes('anytime') && "Flexible scheme — any amount can be paid monthly."}
                  {scheme.scheme_type?.toLowerCase().includes('fd') && "Fixed deposit — one-time full payment at enrollment."}
                </p>
              </div>
            )}

            {/* Enrollment Form */}
            <div className="bg-card border rounded-2xl p-5 space-y-5 shadow-sm">
              <h3 className="text-sm font-bold">Enrollment Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-4">
                  {scheme && enrollData?.liveRates && (
                    <div className="space-y-1">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-primary">
                        {scheme.metal_type.includes('gold') ? 'Gold Rate' : 'Silver Rate'}:
                      </Label>
                      <div className="text-2xl font-black text-foreground">
                        ₹{scheme.metal_type.includes('gold') ? enrollData.liveRates.gold_per_gram : enrollData.liveRates.silver_per_gram}/g
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      {scheme?.scheme_type?.toLowerCase().includes('fd') ? "Full Deposit Amount (₹)" : "Initial Monthly Deposit (₹)"}
                    </Label>
                    <Input
                      type="number"
                      placeholder={scheme?.scheme_type?.toLowerCase().includes('fd') ? "e.g. 50000" : "e.g. 5000"}
                      className="h-12 rounded-xl text-lg font-bold"
                      value={enrollAmount}
                      onChange={(e) => setEnrollAmount(e.target.value)}
                    />
                    {enrollAmount && !isNaN(Number(enrollAmount)) && enrollData?.liveRates && scheme && (
                      <div className="p-3 bg-primary/10 rounded-xl border border-primary/20 animate-in zoom-in-95 duration-200">
                        <p className="text-[10px] font-black uppercase tracking-widest text-primary/70">Estimated Accumulation</p>
                        <p className="text-lg font-black text-primary">
                          {(() => {
                            const rate = scheme.metal_type.includes('gold') ? enrollData.liveRates.gold_per_gram : enrollData.liveRates.silver_per_gram;
                            return rate > 0 ? (Number(enrollAmount) / rate).toFixed(4) : 0;
                          })()} Grams
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2 pt-1">
                    <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Payment Method</Label>
                    <Select value={enrollPaymentMethod} onValueChange={setEnrollPaymentMethod}>
                      <SelectTrigger className="h-12 rounded-xl font-semibold">
                        <SelectValue placeholder="Select method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Cash">Cash</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <Button
                className="w-full h-14 rounded-xl text-lg font-bold shadow-xl shadow-primary/20"
                disabled={!enrollAccepted || !enrollAmount || enrollSubmitting}
                onClick={async () => {
                  if (!enrollAccepted) return toast.error("Please accept the terms");
                  if (!enrollAmount || isNaN(Number(enrollAmount)) || Number(enrollAmount) <= 0) return toast.error("Please enter a valid amount");
                  setEnrollSubmitting(true);
                  try {
                    const res = await api.post("/enrollments/admin-enroll", {
                      user_id: selectedEnrollUser._id,
                      scheme_id: id,
                      payment_method: enrollPaymentMethod,
                      initial_deposit_amount: enrollAmount,
                    });
                    if (res.data.success) {
                      const liveRates = enrollData?.liveRates;
                      const rate = scheme.metal_type.includes('gold') ? liveRates?.gold_per_gram : liveRates?.silver_per_gram;
                      const grams = rate > 0 ? (Number(enrollAmount) / rate).toFixed(4) : 0;
                      setEnrollSuccessData({
                        grams,
                        metal: scheme.metal_type.includes('gold') ? 'Gold' : 'Silver',
                        rate,
                        userName: selectedEnrollUser.name,
                      });
                      setIsEnrollFormOpen(false);
                      setShowEnrollSuccess(true);
                      queryClient.invalidateQueries({ queryKey: ['scheme-detail-admin', id] });
                    }
                  } catch (error: any) {
                    toast.error(error.response?.data?.message || "Enrollment failed");
                  } finally {
                    setEnrollSubmitting(false);
                  }
                }}
              >
                {enrollSubmitting ? (
                  <><Loader2 className="h-5 w-5 mr-2 animate-spin" /> Enrolling...</>
                ) : (
                  <><CheckSquare className="h-5 w-5 mr-2" /> Confirm & Complete Enrollment</>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ==== ADMIN ENROLL - Success Dialog ==== */}
      <Dialog open={showEnrollSuccess} onOpenChange={() => { setShowEnrollSuccess(false); setSelectedEnrollUser(null); }}>
        <DialogContent className="sm:max-w-md bg-card border-2 rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-black text-center text-primary">Enrollment Success!</DialogTitle>
            <DialogDescription className="text-center font-medium">
              {enrollSuccessData?.userName} has been enrolled successfully.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-primary/5 border rounded-2xl p-8 my-4 text-center space-y-2">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-70">Estimated Metal To Be Obtained</p>
            <div className="flex flex-col items-center justify-center">
              <span className="text-5xl font-black text-primary leading-tight">{enrollSuccessData?.grams}</span>
              <span className="text-sm font-bold uppercase text-primary/80">Grams {enrollSuccessData?.metal}</span>
            </div>
            <p className="text-[10px] font-medium text-muted-foreground opacity-80 pt-2 italic">
              Calculation based on live rate: ₹{enrollSuccessData?.rate}/g
            </p>
          </div>
          <Button onClick={() => { setShowEnrollSuccess(false); setSelectedEnrollUser(null); }} className="w-full h-12 rounded-xl font-bold text-base shadow-lg shadow-primary/20">
            Done
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SchemeDetail;
