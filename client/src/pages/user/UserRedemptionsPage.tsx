import { useState, useEffect, useRef } from "react";
import { HandCoins, Search, Download, Eye, Loader2, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import api from "@/services/api";
import { format } from "date-fns";
import { toast } from "sonner";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useAuth } from "@/context/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const UserRedemptionsPage = () => {
  const { userInfo } = useAuth();
  const [redemptions, setRedemptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [settings, setSettings] = useState<any>(null);

  // States for payment logs
  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<string | null>(null);
  const [paymentLogs, setPaymentLogs] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  // States for receipt viewing
  const [isReceiptViewOpen, setIsReceiptViewOpen] = useState(false);
  const [selectedReceiptData, setSelectedReceiptData] = useState<any>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [redRes, settingsRes] = await Promise.all([
        api.get("/redemptions/my"),
        api.get("/settings")
      ]);
      setRedemptions(redRes.data);
      setSettings(settingsRes.data);
    } catch (error) {
      toast.error("Failed to fetch redemptions");
    } finally {
      setLoading(false);
    }
  };

  const handleViewPayments = async (enrollmentId: string) => {
    if (expandedEnrollmentId === enrollmentId) {
      setExpandedEnrollmentId(null);
      return;
    }
    setExpandedEnrollmentId(enrollmentId);
    setLoadingPayments(true);
    try {
      const { data } = await api.get(`/payments/enrollment/${enrollmentId}`);
      setPaymentLogs(data);
    } catch (error) {
      toast.error("Failed to fetch payment logs");
    } finally {
      setLoadingPayments(false);
    }
  };

  const handleViewReceipt = async (enrollment: any, logs?: any[]) => {
    if (logs) {
      setSelectedReceiptData({ enrollment, logs });
      setIsReceiptViewOpen(true);
      return;
    }

    // Fetch logs if not provided (consolidated)
    try {
      const { data } = await api.get(`/payments/enrollment/${enrollment._id}`);
      const approvedLogs = data.filter((l: any) => l.status === 'approved');
      if (approvedLogs.length === 0) {
        toast.error("No approved payments to show");
        return;
      }
      setSelectedReceiptData({ enrollment, logs: approvedLogs });
      setIsReceiptViewOpen(true);
    } catch (error) {
      toast.error("Failed to fetch payments");
    }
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
      pdf.save(`Redemption_Receipt_${selectedReceiptData?.enrollment?._id}.pdf`);
      toast.success("Receipt downloaded successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF");
    } finally {
      setIsDownloading(false);
    }
  };

  const filteredRedemptions = redemptions.filter(r => 
    (r.enrollment_scheme_id?.scheme_id?.scheme_name || "Scheme").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <HandCoins className="h-6 w-6 text-secondary" /> Redemptions
        </h1>
        <Badge variant="outline" className="w-fit h-7 border-primary/20 bg-primary/5 text-primary">
          {redemptions.length} Redemption Requests
        </Badge>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input 
          placeholder="Search by scheme name..." 
          className="pl-10 h-11 rounded-xl" 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : filteredRedemptions.length === 0 ? (
        <div className="text-center py-20 bg-card border rounded-2xl border-dashed">
          <p className="text-muted-foreground italic">No redemptions found.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          {filteredRedemptions.map((redemption) => {
            const enrollment = redemption.enrollment_scheme_id;
            return (
              <div key={redemption._id} className="border rounded-2xl p-5 shadow-sm bg-card transition-all relative overflow-hidden group hover:border-primary/40">
                <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full -z-10 group-hover:bg-primary/10 transition-colors"></div>
                
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                  <div>
                    <h3 className="font-bold text-lg sm:text-xl flex flex-wrap items-center gap-2">
                      {enrollment?.scheme_id?.scheme_name || 'Redeemed Scheme'}
                      <Badge variant={redemption.status?.toLowerCase() === 'processed' ? 'default' : redemption.status?.toLowerCase() === 'rejected' ? 'destructive' : 'secondary'} className="rounded-full px-3 capitalize">
                        {redemption.status?.toLowerCase() === 'processed' ? 'Completed' : redemption.status?.toLowerCase() === 'rejected' ? 'Cancelled' : redemption.status}
                      </Badge>
                    </h3>
                    <p className="text-sm text-muted-foreground font-mono mt-1">Enrollment ID: {enrollment?._id || redemption._id}</p>
                  </div>
                  
                  <div className="flex gap-4">
                    <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 flex flex-col items-center justify-center min-w-[120px]">
                      <span className="text-[10px] uppercase text-muted-foreground font-bold">Accumulated Grams</span>
                      <span className="text-xl font-black text-primary">{enrollment?.totalAccumulatedGrams || 0}g</span>
                    </div>
                    <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 flex flex-col items-center justify-center min-w-[120px]">
                      <span className="text-[10px] uppercase text-muted-foreground font-bold">Total Paid</span>
                      <span className="text-xl font-black text-primary">₹{enrollment?.totalPaidAmount || 0}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-center bg-muted/20 p-4 rounded-xl border border-border/50 gap-3">
                  <div className="text-sm text-muted-foreground font-medium">
                    Requested on: {format(new Date(redemption.createdAt), 'dd MMMM yyyy HH:mm')}
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    <Button 
                      onClick={() => handleViewPayments(enrollment?._id)} 
                      className="flex-1 sm:flex-none rounded-lg shadow-sm" 
                      variant={expandedEnrollmentId === enrollment?._id ? "default" : "secondary"}
                      disabled={!enrollment}
                    >
                      <CreditCard className="h-4 w-4 mr-2" /> 
                      {expandedEnrollmentId === enrollment?._id ? "Hide Logs" : "View Logs"}
                    </Button>
                    <Button 
                      onClick={() => handleViewReceipt(enrollment)} 
                      className="flex-1 sm:flex-none rounded-lg" 
                      variant="outline"
                      disabled={!enrollment}
                    >
                      <Eye className="h-4 w-4 mr-2" /> View Receipt
                    </Button>
                  </div>
                </div>

                {/* Expandable Payments Log Area */}
                {expandedEnrollmentId === enrollment?._id && (
                  <div className="mt-4 animate-in slide-in-from-top-4 fade-in duration-300">
                    {loadingPayments ? (
                      <div className="flex justify-center p-6"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                    ) : paymentLogs.length === 0 ? (
                      <p className="text-center text-sm p-6 text-muted-foreground bg-muted/20 rounded-xl border border-dashed">No payments found for this scheme.</p>
                    ) : (
                      <div className="border border-primary/20 rounded-xl overflow-hidden flex flex-col mt-4 bg-background">
                        <div className="bg-primary/5 px-4 py-3 font-bold text-xs uppercase text-primary grid grid-cols-6 gap-2 border-b border-primary/10">
                          <div>Month</div>
                          <div>Amount</div>
                          <div>Grams</div>
                          <div>Method</div>
                          <div>Status</div>
                          <div className="text-right">Action</div>
                        </div>
                        <div className="divide-y divide-primary/5 max-h-60 overflow-y-auto">
                          {paymentLogs.map((log: any) => (
                            <div key={log._id} className="grid grid-cols-6 gap-2 px-4 py-3 text-sm items-center hover:bg-muted/30 transition-colors">
                              <div className="font-medium">Month {log.month}</div>
                              <div className="font-bold">₹{log.amount}</div>
                              <div className="text-primary font-bold text-xs">{log.gram_value || 0}g</div>
                              <div className="text-muted-foreground">{log.payment_method}</div>
                              <div>
                                <Badge variant={log.status === 'approved' ? 'default' : log.status === 'pending' ? 'secondary' : 'destructive'} className="text-[10px] rounded-full">
                                  {log.status}
                                </Badge>
                              </div>
                              <div className="text-right">
                                {log.status === 'approved' && (
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="h-8 px-2 text-primary"
                                    onClick={() => handleViewReceipt(enrollment, [log])}
                                  >
                                    <Eye className="h-4 w-4 mr-1" /> View
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Receipt View Modal copied from invoices page */}
      <Dialog open={isReceiptViewOpen} onOpenChange={setIsReceiptViewOpen}>
        <DialogContent className="max-w-[850px] w-[95vw] max-h-[90vh] overflow-y-auto p-0">
          <div className="sticky top-0 z-10 bg-background p-4 border-b flex justify-between items-center">
             <DialogHeader>
                <DialogTitle>Receipt View</DialogTitle>
             </DialogHeader>
             <Button onClick={handleDownloadPDF} disabled={isDownloading}>
                {isDownloading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                Download PDF
             </Button>
          </div>
          
          <div className="p-4 sm:p-8 bg-muted/30">
            <div 
              ref={receiptRef} 
              className="bg-white text-black p-4 sm:p-10 shadow-lg mx-auto"
              style={{ width: "100%", maxWidth: "800px", minHeight: "800px", fontFamily: "'Inter', sans-serif" }}
            >
              <div className="border border-black p-4 sm:p-8 space-y-8">
                {/* Header */}
                <div className="text-center space-y-2">
                  <h1 className="text-2xl sm:text-4xl font-bold uppercase">{settings?.app_name || 'NAS Jewellery'}</h1>
                  <p className="text-sm sm:text-lg">{settings?.address || 'Coimbatore'}</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Contact {settings?.phone || '7548814113'} | Email: {settings?.email || 'nas@gmail.com'}
                  </p>
                </div>

                {/* Details Section */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 border-y border-muted-foreground/20 py-6">
                  <div className="space-y-2">
                    <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">User Details</h3>
                    <p className="text-sm"><strong>Name:</strong> {userInfo?.name}</p>
                    <p className="text-sm"><strong>Email:</strong> {userInfo?.email}</p>
                    <p className="text-sm"><strong>Phone:</strong> {userInfo?.phone || '+91'}</p>
                  </div>
                  <div className="sm:text-right space-y-2">
                    <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">Scheme Details</h3>
                    <p className="text-sm"><strong>Scheme:</strong> {selectedReceiptData?.enrollment?.scheme_id?.scheme_name}</p>
                    <p className="text-sm"><strong>Type:</strong> {selectedReceiptData?.enrollment?.scheme_id?.scheme_type}</p>
                    <p className="text-sm"><strong>Date:</strong> {format(new Date(), 'dd/MM/yyyy HH:mm')}</p>
                  </div>
                </div>

                {/* Summary Section */}
                <div>
                  <h3 className="text-center bg-muted p-2 font-bold text-sm mb-4">CONSOLIDATED PAYMENT SUMMARY</h3>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-y">
                        <th className="p-3 text-left text-xs uppercase font-bold border-x">Month</th>
                        <th className="p-3 text-left text-xs uppercase font-bold border-x">Date</th>
                        <th className="p-3 text-left text-xs uppercase font-bold border-x">Method</th>
                        <th className="p-3 text-right text-xs uppercase font-bold border-x">Grams</th>
                        <th className="p-3 text-right text-xs uppercase font-bold border-x">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedReceiptData?.logs.map((log: any) => (
                        <tr key={log._id} className="border-b">
                          <td className="p-3 text-sm border-x">Month {log.month}</td>
                          <td className="p-3 text-sm border-x">{format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}</td>
                          <td className="p-3 text-sm border-x">{log.payment_method}</td>
                          <td className="p-3 text-sm text-right border-x">{log.gram_value || 0}g</td>
                          <td className="p-3 text-sm text-right border-x">₹{log.amount}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold bg-muted/10">
                        <td colSpan={3} className="p-3 text-right text-xs uppercase border-x">Total Accumulated</td>
                        <td className="p-3 text-right text-sm border-x">
                          {(selectedReceiptData?.logs.reduce((sum: number, l: any) => sum + (l.gram_value || 0), 0) || 0).toFixed(4)}g
                        </td>
                        <td className="p-3 text-right text-sm border-x">
                          ₹{selectedReceiptData?.logs.reduce((sum: number, l: any) => sum + l.amount, 0) || 0}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Terms */}
                <div className="pt-8 border-t space-y-2">
                  <h4 className="font-bold text-sm">Terms & Conditions</h4>
                  <ul className="text-[10px] text-muted-foreground list-disc pl-4 space-y-1">
                    <li>This is a computer-generated summary of your investment scheme.</li>
                    <li>{settings?.app_name || 'NAS Jewellery'} reserves the right to verify all transaction details.</li>
                    <li>Redemption is subject to scheme rules and completion of all installments.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserRedemptionsPage;
