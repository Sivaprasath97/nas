import { useState, useEffect, useRef } from "react";
import { FileText, Search, Download, Eye, Loader2, CreditCard } from "lucide-react";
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

const UserReceiptsPage = () => {
  const { userInfo } = useAuth();
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [settings, setSettings] = useState<any>(null);

  // States for payment logs
  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<string | null>(null);
  const [paymentLogs, setPaymentLogs] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);

  // States for receipt viewing
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedReceiptData, setSelectedReceiptData] = useState<any>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [enrollRes, settingsRes] = await Promise.all([
        api.get("/enrollments/my"),
        api.get("/settings")
      ]);
      setEnrollments(enrollRes.data);
      setSettings(settingsRes.data);
    } catch (error) {
      toast.error("Failed to fetch data");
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
      setIsViewModalOpen(true);
      return;
    }

    try {
      const { data } = await api.get(`/payments/enrollment/${enrollment._id}`);
      const approvedLogs = data.filter((l: any) => l.status === 'approved');
      if (approvedLogs.length === 0) {
        toast.error("No approved payments to show");
        return;
      }
      setSelectedReceiptData({ enrollment, logs: approvedLogs });
      setIsViewModalOpen(true);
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
      pdf.save(`Receipt_${selectedReceiptData?.enrollment?._id}.pdf`);
      toast.success("Receipt downloaded successfully");
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF");
    } finally {
      setIsDownloading(false);
    }
  };

  const filteredEnrollments = enrollments.filter(e => 
    e.scheme_id?.scheme_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <FileText className="h-6 w-6 text-secondary" /> My Receipts
        </h1>
        <Badge variant="outline" className="w-fit h-7 border-primary/20 bg-primary/5 text-primary">
          {enrollments.length} Active Schemes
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
      ) : filteredEnrollments.length === 0 ? (
        <div className="text-center py-20 bg-card border rounded-2xl border-dashed">
          <p className="text-muted-foreground italic">No enrolled schemes found.</p>
        </div>
      ) : (
        <div className="grid gap-6">
          {filteredEnrollments.map((enrollment) => (
            <div key={enrollment._id} className="border rounded-2xl p-5 shadow-sm bg-card transition-all relative overflow-hidden group hover:border-primary/40">
              <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full -z-10 group-hover:bg-primary/10 transition-colors"></div>
              
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                <div>
                  <h3 className="font-bold text-lg sm:text-xl flex flex-wrap items-center gap-2">
                    {enrollment.scheme_id?.scheme_name || 'Unknown Scheme'}
                    <Badge variant={enrollment.status === 'completed' ? 'default' : 'secondary'} className="rounded-full px-3">{enrollment.status}</Badge>
                  </h3>
                  <p className="text-sm text-muted-foreground font-mono mt-1">Enrollment ID: {enrollment._id}</p>
                </div>
                
                <div className="flex gap-4">
                  <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 flex flex-col items-center justify-center min-w-[120px]">
                    <span className="text-[10px] uppercase text-muted-foreground font-bold">Accumulated Grams</span>
                    <span className="text-xl font-black text-primary">{enrollment.totalAccumulatedGrams || 0}g</span>
                  </div>
                  <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 flex flex-col items-center justify-center min-w-[120px]">
                    <span className="text-[10px] uppercase text-muted-foreground font-bold">Total Paid</span>
                    <span className="text-xl font-black text-primary">₹{enrollment.totalPaidAmount || 0}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between items-center bg-muted/20 p-4 rounded-xl border border-border/50 gap-3">
                <div className="text-sm text-muted-foreground font-medium">
                  Enrolled on: {format(new Date(enrollment.createdAt), 'dd MMMM yyyy HH:mm')}
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <Button 
                    onClick={() => handleViewPayments(enrollment._id)} 
                    className="flex-1 sm:flex-none rounded-lg shadow-sm" 
                    variant={expandedEnrollmentId === enrollment._id ? "default" : "secondary"}
                  >
                    <CreditCard className="h-4 w-4 mr-2" /> 
                    {expandedEnrollmentId === enrollment._id ? "Hide Logs" : "View Logs"}
                  </Button>
                  <Button 
                    onClick={() => handleViewReceipt(enrollment)} 
                    className="flex-1 sm:flex-none rounded-lg" 
                    variant="outline"
                  >
                    <Eye className="h-4 w-4 mr-2" /> View Receipt
                  </Button>
                </div>
              </div>

              {/* Expandable Payments Log Area */}
              {expandedEnrollmentId === enrollment._id && (
                <div className="mt-4 animate-in slide-in-from-top-4 fade-in duration-300">
                  {loadingPayments ? (
                    <div className="flex justify-center p-6"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                  ) : paymentLogs.length === 0 ? (
                    <p className="text-center text-sm p-6 text-muted-foreground bg-muted/20 rounded-xl border border-dashed">No payments found for this scheme.</p>
                  ) : (
                    <div className="border border-primary/20 rounded-xl overflow-x-auto mt-4 bg-background shadow-sm">
                      <div className="min-w-[800px]">
                        <div className="bg-primary/5 px-4 py-3 font-bold text-[10px] uppercase text-primary grid grid-cols-9 gap-2 border-b border-primary/10">
                          <div>{['Anytime', 'FD'].some(type => enrollment.scheme_id?.scheme_type?.includes(type)) ? 'Synopsis' : 'Month'}</div>
                          <div className="col-span-1">Invoice</div>
                          <div>Date</div>
                          <div>Amount</div>
                          <div>Grams</div>
                          <div>Live Rate</div>
                          <div>Method</div>
                          <div className="col-span-2 text-right mr-4">Actions</div>
                        </div>
                      <div className="divide-y divide-primary/5 max-h-60 overflow-y-auto">
                        {paymentLogs.map((log: any, index: number) => (
                          <div key={log._id} className="grid grid-cols-9 gap-2 px-4 py-3 text-[11px] items-center hover:bg-muted/30 transition-colors">
                            <div className="font-bold text-primary">
                              {['Anytime', 'FD'].some(type => enrollment.scheme_id?.scheme_type?.includes(type)) ? index + 1 : `Month ${log.month}`}
                            </div>
                            <div className="text-[9px] font-mono opacity-60 truncate">{log.invoice_id || '---'}</div>
                            <div className="text-muted-foreground whitespace-nowrap">{format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}</div>
                            <div className="font-bold">₹{log.amount}</div>
                            <div className="text-primary font-bold">{log.gram_value || 0}g</div>
                            <div className="text-secondary font-bold text-[9px]">₹{log.live_rate || '---'}/g</div>
                            <div className="text-muted-foreground whitespace-nowrap text-[10px]">{log.payment_method}</div>
                            <div className="col-span-2 flex items-center justify-end gap-2">
                              <Badge variant={log.status === 'approved' ? 'default' : log.status === 'pending' ? 'secondary' : 'destructive'} className="text-[9px] rounded-full px-1.5 h-4 font-bold">
                                {log.status === 'approved' ? 'SUCCESS' : log.status.toUpperCase()}
                              </Badge>
                              {log.status === 'approved' && (
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="icon" className="h-6 w-6 text-primary hover:bg-primary/10" onClick={() => handleViewReceipt(enrollment, [log])} title="View Receipt">
                                    <Eye className="h-3 w-3" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-6 w-6 text-primary hover:bg-primary/10" onClick={() => {
                                    setSelectedReceiptData({ enrollment: enrollment, logs: [log] });
                                    setTimeout(handleDownloadPDF, 100);
                                  }} title="Download Receipt">
                                    <Download className="h-3 w-3" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="bg-muted/30 p-3 border-t flex justify-end px-6">
                          <Button size="sm" variant="outline" className="h-8 text-[10px] font-black uppercase tracking-widest border-primary text-primary hover:bg-primary hover:text-white transition-all shadow-sm" onClick={() => handleViewReceipt(enrollment)}>
                              <FileText className="h-3.5 w-3.5 mr-1.5" /> Full Scheme Receipt
                          </Button>
                        </div>
                      </div>
                    </div>
                  )
                }
              </div>
            )}
          </div>
          ))}
        </div>
      )}
      {/* Receipt View Modal */}
      <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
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
                    {selectedReceiptData?.logs.length === 1 && selectedReceiptData.logs[0].invoice_id && (
                      <p className="text-sm font-bold text-primary mt-2"><strong>Invoice:</strong> {selectedReceiptData.logs[0].invoice_id}</p>
                    )}
                  </div>
                </div>

                {/* Summary Section */}
                <div>
                  <h3 className="text-center bg-muted p-2 font-bold text-sm mb-4">CONSOLIDATED PAYMENT SUMMARY</h3>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="border-y">
                        <th className="p-3 text-left text-xs uppercase font-bold border-x">
                           {['Anytime', 'FD'].some(type => selectedReceiptData?.enrollment?.scheme_id?.scheme_type?.includes(type)) ? 'Synopsis' : 'Month'}
                        </th>
                        <th className="p-3 text-left text-xs uppercase font-bold border-x">Date</th>
                        <th className="p-3 text-left text-xs uppercase font-bold border-x">Method</th>
                        <th className="p-3 text-right text-xs uppercase font-bold border-x">Live Rate</th>
                        <th className="p-3 text-right text-xs uppercase font-bold border-x">Grams</th>
                        <th className="p-3 text-right text-xs uppercase font-bold border-x">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedReceiptData?.logs.map((log: any, index: number) => (
                        <tr key={log._id} className="border-b">
                          <td className="p-3 text-sm border-x">
                             {['Anytime', 'FD'].some(type => selectedReceiptData?.enrollment?.scheme_id?.scheme_type?.includes(type)) ? index + 1 : `Month ${log.month}`}
                          </td>
                          <td className="p-3 text-sm border-x">{format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}</td>
                          <td className="p-3 text-sm border-x">{log.payment_method}</td>
                          <td className="p-3 text-sm text-right border-x whitespace-nowrap">
                             ₹{log.live_rate || '---'}/g 
                             <span className="text-[10px] ml-1 opacity-60 uppercase">{selectedReceiptData?.enrollment?.scheme_id?.metal_type?.includes('gold') ? 'Gold' : 'Silver'}</span>
                          </td>
                          <td className="p-3 text-sm text-right border-x">{log.gram_value || 0}g</td>
                          <td className="p-3 text-sm text-right border-x">₹{log.amount}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="font-bold bg-muted/10">
                        <td colSpan={4} className="p-3 text-right text-xs uppercase border-x">Total Accumulated</td>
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

export default UserReceiptsPage;
