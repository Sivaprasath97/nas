import { useState, useEffect, useRef } from "react";
import { FileText, Search, Download, Eye, Loader2, Printer, MapPin, Phone, Mail, Globe, CreditCard, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/services/api";
import { toast } from "sonner";
import { format } from "date-fns";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { getImageUrl } from "@/utils/imageUtils";


const API = import.meta.env.VITE_API_URL;


interface PaymentLog {
  _id: string;
  invoice_id?: string;
  month: number;
  amount: number;
  payment_method: string;
  transaction_id: string;
  image: string;
  status: string;
  createdAt: string;
  enrollment_scheme_id: {
    _id: string;
    user_id: {
      name: string;
      email: string;
      phone: string;
      image?: string;
    };
    scheme_id: {
      scheme_name: string;
      metal_type: string;
      scheme_type: string;
    };
  };
  live_rate?: number;
  gram_value?: number;
  accumulatedGrams?: number;
}

const ReceiptReport = () => {
  const [payments, setPayments] = useState<PaymentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [schemeFilter, setSchemeFilter] = useState("all");
  const [selectedReceipt, setSelectedReceipt] = useState<PaymentLog | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // New states for enrollment view
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedEnrollment, setSelectedEnrollment] = useState<any>(null);
  const [paymentLogs, setPaymentLogs] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [settings, setSettings] = useState<any>(null);

  useEffect(() => {
    fetchPayments();
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data } = await api.get("/settings");
      setSettings(data);
    } catch (error) {
      console.error("Failed to fetch settings", error);
    }
  };

  const fetchPayments = async () => {
    try {
      const { data } = await api.get("/payments/all");
      
      // Data Processing for Accumulated Grams
      const groupedByEnrollment: { [key: string]: PaymentLog[] } = {};
      data.forEach((p: PaymentLog) => {
        const eid = p.enrollment_scheme_id?._id;
        if (!eid) return;
        if (!groupedByEnrollment[eid]) groupedByEnrollment[eid] = [];
        groupedByEnrollment[eid].push(p);
      });

      // Calculate running totals per enrollment
      const processedData: PaymentLog[] = [];
      Object.keys(groupedByEnrollment).forEach(eid => {
        const sortedLogs = groupedByEnrollment[eid].sort((a, b) => 
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        
        let runningGrams = 0;
        sortedLogs.forEach(log => {
          if (log.status === 'approved') {
             runningGrams += (log.gram_value || 0);
          }
          log.accumulatedGrams = Number(runningGrams.toFixed(4));
        });
        
        processedData.push(...sortedLogs);
      });

      // Sort back to most recent first
      setPayments(processedData.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ));
    } catch (error) {
      console.error("Failed to fetch payments", error);
      toast.error("Failed to load receipt data");
    } finally {
      setLoading(false);
    }
  };


  const handlePrint = () => {
    if (printRef.current) {
      const content = printRef.current.innerHTML;
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>Receipt - ${selectedReceipt?._id?.slice(-8).toUpperCase() || 'NA'}</title>
              <style>
                body { font-family: sans-serif; padding: 40px; color: #333; }
                .header { display: flex; justify-content: space-between; border-bottom: 2px solid #ddd; padding-bottom: 20px; margin-bottom: 30px; }
                .logo { font-size: 24px; font-weight: bold; color: #eab308; }
                .invoice-info { text-align: right; }
                .billing-info { display: flex; justify-content: space-between; margin-bottom: 40px; }
                .section-title { font-size: 12px; font-weight: bold; text-transform: uppercase; color: #666; margin-bottom: 8px; }
                table { border-collapse: collapse; margin-top: 20px; width: 100%; }
                th { background: #f9f9f9; text-align: left; padding: 12px; border-bottom: 1px solid #ddd; font-size: 14px; }
                td { padding: 12px; border-bottom: 1px solid #eee; font-size: 14px; }
                .total-section { margin-top: 30px; text-align: right; }
                .total-box { display: inline-block; background: #fefce8; padding: 15px 30px; border-radius: 8px; border: 1px solid #fef08a; }
                .footer { margin-top: 50px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #eee; padding-top: 20px; }
                @media print { .no-print { display: none; } }
              </style>
            </head>
            <body>
              <div class="header">
                <div>
                  <div class="logo">${settings?.app_name || 'NAS JEWELLERS'}</div>
                  <p style="font-size: 10px; margin: 5px 0 0 0; color: #666;">${settings?.address || 'Market Street, Main Road'}</p>
                </div>
                <div class="invoice-info">
                  <div style="font-size: 20px; font-weight: 900; text-transform: uppercase;">Payment Receipt</div>
                  ${selectedReceipt?.invoice_id ? `<p style="font-size: 13px; font-weight: bold; margin: 5px 0 0 0; color: #eab308;">Invoice: ${selectedReceipt.invoice_id}</p>` : ''}
                  <p style="font-size: 11px; margin: 4px 0 0 0; color: #777;">ID: RCP-${selectedReceipt?._id?.slice(-8).toUpperCase() || 'NA'}</p>
                </div>
              </div>

              <div class="billing-info">
                <div>
                  <div class="section-title">Bill To</div>
                  <div style="font-weight: bold; font-size: 14px;">${selectedReceipt?.enrollment_scheme_id?.user_id?.name}</div>
                  <div style="font-size: 11px; color: #666; margin-top: 2px;">${selectedReceipt?.enrollment_scheme_id?.user_id?.phone}</div>
                </div>
                <div style="text-align: right;">
                  <div class="section-title">Scheme Details</div>
                  <div style="font-weight: bold; font-size: 14px;">${selectedReceipt?.enrollment_scheme_id?.scheme_id?.scheme_name}</div>
                  <div style="font-size: 11px; color: #666; margin-top: 2px;">Enrollment ID: ${selectedReceipt?.enrollment_scheme_id?._id?.slice(-8).toUpperCase() || 'NA'}</div>
                </div>
              </div>

              <table>
                <thead>
                  <tr>
                    <th>Synopsis</th>
                    <th>Description</th>
                    <th>Date</th>
                    <th style="text-align: right;">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="font-weight: bold; color: #eab308;">#${selectedReceipt?.month}</td>
                    <td>
                      <div style="font-weight: bold;">
                        ${selectedReceipt?.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('anytime') || 
                          selectedReceipt?.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('fd')
                            ? "Investment Deposit" : `Installment M-${selectedReceipt?.month}`}
                      </div>
                      <div style="font-size: 10px; color: #666; margin-top: 4px;">
                        Live Rate: ₹${selectedReceipt?.live_rate || '---'}/g | Weight: ${selectedReceipt?.gram_value || 0}g
                      </div>
                    </td>
                    <td>${selectedReceipt ? format(new Date(selectedReceipt.createdAt), 'dd/MM/yyyy HH:mm') : ''}</td>
                    <td style="text-align: right; font-weight: bold;">₹${(selectedReceipt?.amount || 0).toLocaleString()}</td>
                  </tr>
                </tbody>
              </table>

              <div style="display: flex; justify-content: flex-end; margin-top: 30px;">
                <div class="total-box">
                  <div style="font-size: 10px; font-weight: bold; color: #666; text-transform: uppercase; margin-bottom: 5px;">Total Accumulated Weight</div>
                  <div style="font-size: 24px; font-weight: 900; color: #eab308;">${selectedReceipt?.accumulatedGrams || 0}g</div>
                </div>
              </div>

              <div class="footer">
                <p style="font-weight: bold; margin-bottom: 5px;">Subject to terms and conditions of ${settings?.app_name || 'NAS Jewellers'}.</p>
                <p>This is a computer-generated receipt and does not require a physical signature.</p>
              </div>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
    }
  };

  const filteredPayments = payments.filter(p => {
    const userInfo = p.enrollment_scheme_id?.user_id;
    const schemeInfo = p.enrollment_scheme_id?.scheme_id;
    const matchesSearch =
      userInfo?.name.toLowerCase().includes(search.toLowerCase()) ||
      p._id.toLowerCase().includes(search.toLowerCase());
    const matchesScheme = schemeFilter === "all" || schemeInfo?.scheme_name === schemeFilter;
    return matchesSearch && matchesScheme;
  });

  const handleViewEnrollment = async (enrollment: any) => {
    setSelectedEnrollment(enrollment);
    setIsViewOpen(true);
    setLoadingPayments(true);
    try {
      const { data } = await api.get(`/payments/enrollment/${enrollment._id}`);
      setPaymentLogs(data);
    } catch (error) {
      toast.error("Failed to fetch payment logs");
    } finally {
      setLoadingPayments(false);
    }
  };

  const downloadConsolidatedReceipt = async (enrollment: any) => {
    let logs = paymentLogs;
    if (!selectedEnrollment || selectedEnrollment._id !== enrollment._id) {
      try {
        const { data } = await api.get(`/payments/enrollment/${enrollment._id}`);
        logs = data;
      } catch (error) {
        toast.error("Failed to fetch logs for receipt");
        return;
      }
    }

    if (!logs || logs.length === 0) return toast.error("No payments to generate receipt");

    const receiptBody = document.createElement('div');
    receiptBody.className = "p-10 bg-white text-black font-sans";
    receiptBody.style.width = "800px";
    receiptBody.style.position = "absolute";
    receiptBody.style.left = "-9999px";

    receiptBody.innerHTML = `
      <div style="border: 2px solid #000; padding: 20px;">
        <div style="text-align: center; margin-bottom: 30px;">
          <h1 style="margin: 0; font-size: 32px; color: #1a1a1a;">${settings?.app_name || 'NAS JEWELLERS'}</h1>
          <p style="margin: 5px 0; font-size: 14px;">${settings?.address || 'Market Street, Main Road, India'}</p>
          <p style="margin: 2px 0; font-size: 12px;">Contact: ${settings?.phone || '+91 1234567890'} | Email: ${settings?.email || 'support@nasjewellers.com'}</p>
        </div>

        <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #eee; padding-bottom: 15px; margin-bottom: 20px;">
          <div>
            <h3 style="margin: 0 0 10px 0;">USER DETAILS</h3>
            <p style="margin: 2px 0;"><strong>Name:</strong> ${enrollment.user_id?.name}</p>
            <p style="margin: 2px 0;"><strong>Email:</strong> ${enrollment.user_id?.email}</p>
            <p style="margin: 2px 0;"><strong>Phone:</strong> ${enrollment.user_id?.phone}</p>
          </div>
          <div style="text-align: right;">
            <h3 style="margin: 0 0 10px 0;">SCHEME DETAILS</h3>
            <p style="margin: 2px 0;"><strong>Scheme:</strong> ${enrollment.scheme_id?.scheme_name}</p>
            <p style="margin: 2px 0;"><strong>Type:</strong> ${enrollment.scheme_id?.scheme_type}</p>
            <p style="margin: 2px 0;"><strong>Date:</strong> ${format(new Date(), 'dd/MM/yyyy HH:mm')}</p>
          </div>
        </div>

        <h3 style="text-align: center; background: #eee; padding: 10px; margin-bottom: 20px;">CONSOLIDATED PAYMENT SUMMARY</h3>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background: #f5f5f5;">
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Synopsis</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Month</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: left;">Date</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: right;">Live Rate</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: right;">Grams</th>
              <th style="border: 1px solid #ddd; padding: 12px; text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${logs.map(log => `
              <tr>
                <td style="border: 1px solid #ddd; padding: 10px; font-weight: bold; color: #eab308;">#${log.month}</td>
    <td style="border: 1px solid #ddd; padding: 10px;">
      ${enrollment.scheme_id?.scheme_type?.toLowerCase().includes('anytime') || 
        enrollment.scheme_id?.scheme_type?.toLowerCase().includes('fd')
          ? "-" : `M-${log.month}`}
    </td>
                <td style="border: 1px solid #ddd; padding: 10px;">${format(new Date(log.createdAt), 'dd/MM/yyyy HH:mm')}</td>
                <td style="border: 1px solid #ddd; padding: 10px; text-align: right; color: #666;">₹${log.live_rate || '---'}/g</td>
                <td style="border: 1px solid #ddd; padding: 10px; text-align: right; font-weight: bold;">${log.gram_value || 0}g</td>
                <td style="border: 1px solid #ddd; padding: 10px; text-align: right; font-weight: bold;">₹${log.amount}</td>
              </tr>
            `).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background: #fafafa;">
              <td colspan="3" style="border: 1px solid #ddd; padding: 12px; text-align: right;">TOTAL ACCUMULATED</td>
              <td style="border: 1px solid #ddd; padding: 12px; text-align: right;">${logs.reduce((sum, l) => sum + (l.gram_value || 0), 0).toFixed(4)}g</td>
              <td style="border: 1px solid #ddd; padding: 12px; text-align: right;">₹${logs.reduce((sum, l) => sum + l.amount, 0)}</td>
            </tr>
          </tfoot>
        </table>

        <div style="margin-top: 50px; border-top: 1px solid #eee; padding-top: 20px;">
          <h4 style="margin: 0 0 10px 0;">Terms & Conditions</h4>
          <ul style="font-size: 10px; color: #666; padding-left: 20px;">
            <li>This is a computer-generated summary of your investment scheme.</li>
            <li>${settings?.app_name || 'NAS Jewellers'} reserves the right to verify all transaction details.</li>
            <li>Redemption is subject to scheme rules and completion of all installments.</li>
          </ul>
        </div>
      </div>
    `;

    document.body.appendChild(receiptBody);

    try {
      const canvas = await html2canvas(receiptBody, { scale: 2 });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Consolidated_Receipt_${enrollment._id}.pdf`);
      toast.success("Consolidated receipt downloaded");
    } catch (err) {
      console.error(err);
      toast.error("Failed to generate PDF");
    } finally {
      document.body.removeChild(receiptBody);
    }
  };

  const uniqueSchemes = Array.from(new Set(payments.map(p => p.enrollment_scheme_id?.scheme_id?.scheme_name).filter(Boolean)));

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
        <FileText className="h-6 w-6 text-secondary" /> Receipt Report
      </h1>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by customer or ID..."
            className="pl-10 h-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={schemeFilter} onValueChange={setSchemeFilter}>
          <SelectTrigger className="w-full sm:w-[200px] h-10">
            <SelectValue placeholder="Scheme Filter" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Schemes</SelectItem>
            {uniqueSchemes.map(s => <SelectItem key={s} value={s!}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="bg-card border rounded-2xl overflow-x-auto shadow-sm">
        <div className="overflow-x-auto min-w-[1000px]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                <th className="p-4 font-bold text-muted-foreground whitespace-nowrap">Synopsis</th>
                <th className="p-4 font-bold text-muted-foreground">Invoice #</th>
                <th className="p-4 font-bold text-muted-foreground">Customer</th>
                <th className="p-4 font-bold text-muted-foreground">Scheme</th>
                <th className="p-4 font-bold text-muted-foreground">Month</th>
                <th className="p-4 font-bold text-muted-foreground">Amount</th>
                <th className="p-4 font-bold text-muted-foreground text-center">Status</th>
                <th className="p-4 font-bold text-muted-foreground">Live Rate</th>
                <th className="p-4 font-bold text-muted-foreground">Total Gms</th>
                <th className="p-4 font-bold text-muted-foreground">Date</th>
                <th className="p-4 font-bold text-muted-foreground text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p) => (
                <tr key={p._id} className="border-b hover:bg-muted/30 transition-colors">
                  <td className="p-4 font-black text-primary">#{p.month}</td>
                  <td className="p-4 text-[11px] font-mono opacity-60">{p.invoice_id || '---'}</td>
                  <td className="p-4">
                    <div className="font-semibold">{p.enrollment_scheme_id?.user_id?.name || "N/A"}</div>
                    <div className="text-[10px] text-muted-foreground">{p.enrollment_scheme_id?.user_id?.phone}</div>
                  </td>
                  <td className="p-4">
                    <Badge variant="outline" className="text-[10px] truncate max-w-[120px]">
                      {p.enrollment_scheme_id?.scheme_id?.scheme_name || "N/A"}
                    </Badge>
                  </td>
                  <td className="p-4 font-bold text-muted-foreground">
                    {p.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('anytime') || 
                     p.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('fd')
                       ? "-" : `M-${p.month}`}
                  </td>
                  <td className="p-4 font-black">₹{(p.amount || 0).toLocaleString()}</td>
                  <td className="p-4 text-center">
                    <Badge 
                      variant={p.status === 'approved' ? 'default' : p.status === 'pending' ? 'secondary' : 'destructive'} 
                      className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 ${
                        p.status === 'approved' ? 'bg-success text-success-foreground' : ''
                      }`}
                    >
                      {p.status}
                    </Badge>
                  </td>
                  <td className="p-4 font-bold text-secondary text-right">₹{p.live_rate || '---'}/g</td>
                  <td className="p-4 font-black text-primary text-right">{p.accumulatedGrams}g</td>
                  <td className="p-4 text-muted-foreground text-[12px]">{format(new Date(p.createdAt), 'dd/MM/yyyy HH:mm')}</td>
                  <td className="p-4">
                    <div className="flex items-center justify-center gap-2">
                      <Button size="icon" variant="ghost" onClick={() => handleViewEnrollment(p.enrollment_scheme_id)} title="View Enrollment History" className="h-8 w-8">
                        <CreditCard className="h-4 w-4 text-primary" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setSelectedReceipt(p)} className="h-8 w-8" title="View Single Installment">
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setSelectedReceipt(p); setTimeout(handlePrint, 100); }} title="Download Single Installment">
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filteredPayments.length === 0 && (
          <div className="text-center py-20">
            <p className="text-muted-foreground italic">No payment records found matching your filters.</p>
          </div>
        )}
      </div>

      {/* Receipt Modal */}
      <Dialog open={!!selectedReceipt} onOpenChange={(open) => !open && setSelectedReceipt(null)}>
        <DialogContent className="max-w-3xl rounded-2xl overflow-hidden p-0 gap-0">
          <div className="p-6 bg-card" ref={printRef}>
            <div className="header border-b-2 border-primary/20 pb-6 mb-8 flex justify-between items-start">
              <div className="flex items-center gap-4">
                {selectedReceipt?.enrollment_scheme_id?.user_id?.image ? (
                  <img src={getImageUrl(selectedReceipt.enrollment_scheme_id.user_id.image)} alt="User" className="h-12 w-12 rounded-full object-cover border-2 border-primary" />
                ) : (
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center border-2 border-primary">
                    <UserIcon className="h-6 w-6 text-primary" />
                  </div>
                )}
                <div>
                  <div className="text-2xl font-black text-primary uppercase tracking-tighter">Investment Receipt</div>
                  <p className="text-[10px] text-muted-foreground font-bold">{settings?.app_name || 'NAS JEWELLERS'}</p>
                </div>
              </div>
              <div className="invoice-info text-right">
                <h1 className="text-xl font-black uppercase tracking-tight text-muted-foreground opacity-50">Receipt</h1>
                {selectedReceipt?.invoice_id && (
                  <p className="text-sm font-black text-primary mb-1">Invoice: {selectedReceipt.invoice_id}</p>
                )}
                <p className="text-[12px] font-bold text-primary">ID: RCP-{selectedReceipt?._id?.slice(-8).toUpperCase() || 'NA'}</p>
                <p className="text-[10px] text-muted-foreground font-medium">Date: {selectedReceipt && format(new Date(selectedReceipt.createdAt), 'dd/MM/yyyy HH:mm')}</p>
              </div>
            </div>

            <div className="billing-info">
              <div>
                <p className="section-title">Bill To</p>
                <p className="font-bold text-sm">{selectedReceipt?.enrollment_scheme_id?.user_id?.name}</p>
                <p className="text-[10px] text-muted-foreground">{selectedReceipt?.enrollment_scheme_id?.user_id?.email}</p>
                <p className="text-[10px] text-muted-foreground">{selectedReceipt?.enrollment_scheme_id?.user_id?.phone}</p>
              </div>
              <div className="text-right">
                <p className="section-title">Scheme Details</p>
                <p className="font-bold text-sm">{selectedReceipt?.enrollment_scheme_id?.scheme_id?.scheme_name}</p>
                <p className="text-[10px] text-muted-foreground">Enrollment ID: {selectedReceipt?.enrollment_scheme_id?._id?.slice(-8).toUpperCase() || 'NA'}</p>
                <p className="text-[10px] text-muted-foreground">Metal Type: {selectedReceipt?.enrollment_scheme_id?.scheme_id?.metal_type}</p>
              </div>
            </div>

            <table>
              <thead>
                <tr className="bg-muted/50">
                  <th style={{ width: "80px" }}>Synopsis</th>
                  <th>Description</th>
                  <th style={{ textAlign: "right" }}>Live Rate</th>
                  <th style={{ textAlign: "right" }}>Gms</th>
                  <th style={{ textAlign: "right", width: "120px" }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b">
                  <td className="font-bold text-primary">#{selectedReceipt?.month}</td>
                  <td>
                    <div className="font-bold text-sm">
                      {selectedReceipt?.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('anytime') || 
                       selectedReceipt?.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('fd')
                          ? "Investment Deposit" : `Installment M-${selectedReceipt?.month}`}
                    </div>
                    <div className="text-[10px] text-muted-foreground">Mode: {selectedReceipt?.payment_method} {selectedReceipt?.transaction_id && `(TXN: ${selectedReceipt.transaction_id})`}</div>
                  </td>
                   <td style={{ textAlign: "right" }} className="font-medium text-secondary">₹{selectedReceipt?.live_rate || '---'}/g</td>
                  <td style={{ textAlign: "right" }} className="font-bold">{selectedReceipt?.gram_value || 0}g</td>
                  <td style={{ textAlign: "right" }} className="font-black">₹{(selectedReceipt?.amount || 0).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-2 gap-4 mt-8">
              <div className="p-4 bg-muted/20 rounded-xl border border-dashed text-center">
                 <p className="text-[10px] text-muted-foreground font-bold uppercase mb-1">Total Accumulated Weight</p>
                  <p className="text-2xl font-black text-secondary">{selectedReceipt?.accumulatedGrams || 0}g</p>
              </div>
              <div className="total-box text-center">
                <p className="text-[10px] text-muted-foreground font-bold uppercase mb-1">Total Amount Paid</p>
                 <p className="text-2xl font-black text-primary">₹{(selectedReceipt?.amount || 0).toLocaleString()}</p>
              </div>
            </div>

            <div className="footer">
              <p className="font-bold">Thank you for your business!</p>
               <p className="mt-2 italic font-serif">Terms: This is a system-generated receipt for your monthly jewelry scheme installment.</p>
            </div>
          </div>
          <div className="p-4 bg-muted/50 border-t flex justify-end gap-3 no-print">
             <Button variant="outline" onClick={() => setSelectedReceipt(null)}>Close</Button>
            <Button onClick={handlePrint} className="flex items-center gap-2">
              <Printer className="h-4 w-4" /> Print / Download
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Enrollment Details Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-0 border-0">
          <DialogHeader className="p-6 pb-2 sticky top-0 bg-background z-10 border-b">
            <DialogTitle className="text-xl sm:text-2xl flex items-center gap-3">
              {selectedEnrollment?.user_id?.image ? (
                <img src={getImageUrl(selectedEnrollment.user_id.image)} alt={selectedEnrollment.user_id.name} className="h-10 w-10 sm:h-12 sm:w-12 rounded-full object-cover border-2 border-primary" />
              ) : (
                <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-primary/10 flex items-center justify-center border-2 border-primary">
                  <UserIcon className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                </div>
              )}
              {selectedEnrollment?.user_id?.name}'s Scheme History
            </DialogTitle>
          </DialogHeader>

          <div className="p-6 space-y-6">
            {selectedEnrollment && (
              <div className="border rounded-2xl p-5 shadow-sm bg-card transition-all relative overflow-hidden group border-primary/40">
                <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-bl-full -z-10 group-hover:bg-primary/10 transition-colors"></div>
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
                  <div>
                    <h3 className="font-bold text-lg sm:text-xl flex flex-wrap items-center gap-2">
                      Customer: {selectedEnrollment.user_id?.name}
                      <Badge variant={selectedEnrollment.status === 'completed' ? 'default' : 'secondary'} className="rounded-full px-3">{selectedEnrollment.status}</Badge>
                    </h3>
                    <p className="text-sm text-muted-foreground font-mono mt-1">Enrollment ID: {selectedEnrollment._id}</p>
                    <p className="text-sm text-muted-foreground mt-1">Phone: {selectedEnrollment.user_id?.phone}</p>
                  </div>
                  <div className="flex gap-4">
                    <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 flex flex-col items-center justify-center min-w-[120px]">
                      <span className="text-[10px] uppercase text-muted-foreground font-bold">Accumulated Grams</span>
                      <span className="text-xl font-black text-primary">{paymentLogs.reduce((sum, l) => sum + (l.gram_value || 0), 0).toFixed(4)}g</span>
                    </div>
                    <div className="bg-primary/5 p-3 rounded-xl border border-primary/10 flex flex-col items-center justify-center min-w-[120px]">
                      <span className="text-[10px] uppercase text-muted-foreground font-bold">Total Paid</span>
                      <span className="text-xl font-black text-primary">₹{paymentLogs.reduce((sum, l) => sum + l.amount, 0)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-center bg-muted/20 p-4 rounded-xl border border-border/50 gap-3">
                  <div className="text-sm text-muted-foreground font-medium">
                    Enrolled on: {format(new Date(selectedEnrollment.createdAt), 'dd/MM/yyyy HH:mm')}
                  </div>
                   <Button onClick={() => downloadConsolidatedReceipt(selectedEnrollment)} className="w-full sm:w-auto rounded-lg" variant="outline">
                    <Download className="h-4 w-4 mr-2" /> Download Consolidated Receipt
                  </Button>
                </div>

                {/* Payments Log Area */}
                <div className="mt-6 animate-in slide-in-from-top-4 fade-in duration-300">
                  <h4 className="font-bold mb-3 text-sm flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" /> Payment History
                  </h4>
                  {loadingPayments ? (
                    <div className="flex justify-center p-6"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
                  ) : paymentLogs.length === 0 ? (
                    <p className="text-center text-sm p-6 text-muted-foreground bg-muted/20 rounded-xl border border-dashed">No payments found for this scheme.</p>
                  ) : (
                    <div className="border border-primary/20 rounded-xl overflow-x-auto bg-background">
                      <div className="min-w-[600px]">
                        <div className="bg-primary/5 px-4 py-3 font-bold text-xs uppercase text-primary grid grid-cols-6 gap-2 border-b border-primary/10">
                          <div>Month</div>
                          <div>Invoice</div>
                          <div>Amount</div>
                          <div>Grams</div>
                          <div>Method</div>
                          <div>Status</div>
                        </div>
                        <div className="divide-y divide-primary/5 max-h-60 overflow-y-auto">
                          {paymentLogs.map((log: any) => (
                            <div key={log._id} className="grid grid-cols-6 gap-2 px-4 py-3 text-sm items-center hover:bg-muted/30 transition-colors">
                              <div className="font-medium">Month {log.month}</div>
                              <div className="text-[11px] font-mono opacity-60 truncate">{log.invoice_id || '---'}</div>
                              <div className="font-bold">₹{log.amount}</div>
                              <div className="text-primary font-bold text-xs">{log.gram_value || 0}g</div>
                              <div className="truncate text-muted-foreground">{log.payment_method}</div>
                              <div>
                                <Badge variant={log.status === 'approved' ? 'default' : log.status === 'pending' ? 'secondary' : 'destructive'} className="text-[10px] rounded-full">
                                  {log.status}
                                </Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ReceiptReport;
