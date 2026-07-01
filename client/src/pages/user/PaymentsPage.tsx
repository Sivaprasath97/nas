import { useState } from "react";
import { CreditCard, CheckCircle, Clock, Download, Eye, Image as ImageIcon, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import api from "@/services/api";
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import { format } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import { getImageUrl } from "@/utils/imageUtils";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ReceiptTemplate = ({ payment, id, settings }: { payment: any; id: string; settings: any }) => (
  <div id={id} className="receipt-template" style={{ position: 'absolute', top: '-10000px', left: '-10000px', width: '800px', padding: '40px', backgroundColor: 'white', color: 'black', fontFamily: 'sans-serif' }}>
    <div style={{ textAlign: 'center', marginBottom: '30px' }}>
      <h1 style={{ margin: 0, fontSize: '28px', color: '#1a365d' }}>{settings?.app_name || 'NAS Jewellers'}</h1>
      <p style={{ margin: '2px 0', fontSize: '12px', color: '#718096' }}>{settings?.address || 'Market Street, Main Road, India'}</p>
      <p style={{ margin: '2px 0', fontSize: '11px', color: '#718096' }}>Contact: {settings?.phone || '+91 1234567890'} | Email: {settings?.email || 'nas@gmail.com'}</p>
      <div style={{ marginTop: '10px', height: '2px', background: '#f0f0f0' }}></div>
      <p style={{ margin: '5px 0', color: '#718096', fontWeight: 'bold', fontSize: '14px', letterSpacing: '2px' }}>PAYMENT RECEIPT</p>
    </div>

    <div style={{ display: 'flex', justifyItems: 'space-between', marginBottom: '30px', borderBottom: '2px solid #e2e8f0', paddingBottom: '20px' }}>
      <div style={{ flex: 1 }}>
        <h3 style={{ margin: '0 0 10px 0', color: '#2d3748' }}>Receipt Details</h3>
        <p style={{ margin: '5px 0' }}><strong>Date:</strong> {payment.createdAt ? format(new Date(payment.createdAt), 'dd MMM yyyy') : 'N/A'}</p>
      </div>
      <div style={{ flex: 1, textAlign: 'right' }}>
        <h3 style={{ margin: '0 0 10px 0', color: '#2d3748' }}>Status</h3>
        {payment.invoice_id && <p style={{ margin: '0 0 5px 0', fontSize: '13px', color: '#1a365d' }}><strong>Invoice #:</strong> {payment.invoice_id}</p>}
        <p style={{ margin: '5px 0', color: payment.status === 'approved' || payment.status === 'paid' ? 'green' : (payment.status === 'pending' ? 'orange' : 'red'), fontWeight: 'bold', textTransform: 'uppercase' }}>{payment.status}</p>
      </div>
    </div>

    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '30px' }}>
      <thead>
        <tr style={{ backgroundColor: '#f7fafc', textAlign: 'left' }}>
          <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Description</th>
          <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Details</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Scheme Name</strong></td>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>
            {payment.enrollment_scheme_id?.scheme_id?.scheme_name || 'N/A'}
            {!payment.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && ` (Month ${payment.month})`}
          </td>
        </tr>
        <tr>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Enrollment ID</strong></td>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>{payment.enrollment_scheme_id?._id?.toUpperCase()}</td>
        </tr>
        <tr>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Grams Obtained</strong></td>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>{payment.gram_value || 0}g</td>
        </tr>
        {['Anytime', 'FD'].some(t => payment.enrollment_scheme_id?.scheme_id?.scheme_type?.includes(t)) ? (
           <tr>
            <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Synopsis</strong></td>
            <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>#{payment.month}</td>
          </tr>
        ) : (
          <tr>
            <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Installment Month</strong></td>
            <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Month {payment.month}</td>
          </tr>
        )}
        <tr>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Enrollment Rate</strong></td>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>₹{payment.enrollment_scheme_id?.live_rate || '---'}/g</td>
        </tr>
        <tr>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Payment Rate (Due)</strong></td>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>₹{payment.live_rate || '---'}/g</td>
        </tr>
        <tr>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Payment Method</strong></td>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>{payment.payment_method}</td>
        </tr>
        {payment.transaction_id && (
          <tr>
            <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Transaction ID</strong></td>
            <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>{payment.transaction_id}</td>
          </tr>
        )}
        <tr>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', fontSize: '18px' }}><strong>Amount Paid</strong></td>
          <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', fontSize: '18px', fontWeight: 'bold' }}>₹{payment.amount}</td>
        </tr>
      </tbody>
    </table>

    <div style={{ marginTop: '50px', paddingTop: '20px', borderTop: '1px solid #e2e8f0', fontSize: '12px', color: '#718096' }}>
      <p style={{ margin: '0 0 5px 0' }}><strong>Disclaimer:</strong> This is a computer-generated receipt and does not require a physical signature.</p>
      <p style={{ margin: 0 }}>Subject to terms and conditions of the scheme enrollment. Thank you for choosing {settings?.app_name || 'NAS Jewellers'}.</p>
    </div>
  </div>
);

const PaymentsPage = () => {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [selectedScheme, setSelectedScheme] = useState<string>("all");
  const [selectedReceipt, setSelectedReceipt] = useState<any>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const { toast } = useToast();

  const { data: appSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: async () => {
      const { data } = await api.get("/settings");
      return data;
    }
  });

  const { data: payments = [], isLoading: loading } = useQuery({
    queryKey: ['my-payments'],
    queryFn: async () => {
      const res = await api.get("/payments/my");
      return res.data;
    }
  });

  const downloadReceipt = async (payment: any) => {
    const elementId = `receipt-${payment._id}`;
    const element = document.getElementById(elementId);
    if (!element) {
        return toast({ title: "Error", description: "Receipt element not found", variant: "destructive" });
    }

    setDownloading(payment._id);
    try {
      const canvas = await html2canvas(element, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;

      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Receipt_${payment.enrollment_scheme_id?.scheme_id?.scheme_name || 'Payment'}_${payment._id.slice(-6)}.pdf`);

      toast({
        title: "Success",
        description: "Receipt downloaded successfully"
      });
    } catch (err) {
      console.error(err);
      toast({
        title: "Download Failed",
        description: "Could not generate receipt PDF",
        variant: "destructive"
      });
    } finally {
      setDownloading(null);
    }
  };

  const handleViewReceipt = (payment: any) => {
    setSelectedReceipt(payment);
    setIsViewModalOpen(true);
  };

  const openImage = (url: string) => {
    if (url) {
      window.open(getImageUrl(url), '_blank');
    }
  };

  const schemeOptions = Array.from(
    new Set(payments.map((p: any) => p.enrollment_scheme_id?.scheme_id?.scheme_name).filter(Boolean))
  );

  const filteredPayments = selectedScheme === "all"
    ? payments
    : payments.filter((p: any) => p.enrollment_scheme_id?.scheme_id?.scheme_name === selectedScheme);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <CreditCard className="h-6 w-6 text-primary" /> Payment Logs
        </h1>

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground font-medium whitespace-nowrap">Filter by Scheme:</span>
          <Select value={selectedScheme} onValueChange={setSelectedScheme}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All Schemes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Schemes</SelectItem>
              {schemeOptions.map((schemeName: any) => (
                <SelectItem key={schemeName} value={schemeName}>{schemeName}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10">Loading payments...</div>
      ) : payments.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground bg-card border rounded-lg">
          No payment logs found.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-card border rounded-lg overflow-x-auto p-1">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50 text-left">
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground whitespace-nowrap">Synopsis</th>
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground">Invoice #</th>
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground">Scheme Detail & ID</th>
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground">Amount</th>
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground">Gram/Rates</th>
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground whitespace-nowrap">Date & Method</th>
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground text-center">Status</th>
                  <th className="p-4 font-black text-[10px] uppercase tracking-widest text-muted-foreground text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.map((p: any) => {
                   const isAnytime = p.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('anytime');
                   return (
                    <tr key={p._id} className="border-b table-hover-row table-alt-row">
                      <td className="p-4">
                        <div className="flex flex-col">
                           <span className="font-black text-primary">#{p.month}</span>
                           <span className="text-[9px] uppercase opacity-50 tracking-tighter">{isAnytime ? 'SYNOPSIS' : 'MONTH'}</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="text-[10px] font-mono opacity-60 bg-muted px-1 rounded">{p.invoice_id || '---'}</span>
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col">
                           <span className="font-bold">
                             {p.enrollment_scheme_id?.scheme_id?.scheme_name || 'Unknown'}
                             {!isAnytime && <span className="ml-1 opacity-50 font-medium">({p.month})</span>}
                           </span>
                           <span className="text-[10px] font-mono opacity-60">ENROLL-ID: {p.enrollment_scheme_id?._id?.slice(-8).toUpperCase()}</span>
                        </div>
                      </td>
                      <td className="p-4 font-black text-base">₹{p.amount.toLocaleString('en-IN')}</td>
                      <td className="p-4">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-1.5">
                             <span className="font-black text-primary text-sm">{p.gram_value || 0}g</span>
                             <span className="text-[9px] uppercase font-bold px-1 bg-primary/10 rounded">{p.enrollment_scheme_id?.scheme_id?.metal_type}</span>
                          </div>
                          <div className="flex flex-col text-[10px] leading-tight">
                             <span className="text-secondary font-bold">Enroll Rate: ₹{p.enrollment_scheme_id?.live_rate || '---'}</span>
                             <span className="text-muted-foreground font-medium">Pay Rate (Due): ₹{p.live_rate || '---'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-xs font-medium">
                        <div className="flex flex-col gap-1">
                           <div className="flex items-center gap-1">
                             {format(new Date(p.createdAt), 'dd MMM yyyy')}
                           </div>
                           <div className="flex items-center gap-1 opacity-60">
                             <CreditCard className="h-3 w-3" /> {p.payment_method}
                           </div>
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <Badge variant={p.status === "approved" || p.status === "paid" ? "default" : p.status === "pending" ? "secondary" : "destructive"} className="gap-1 mx-auto">
                          {p.status === "approved" || p.status === "paid" ? <CheckCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {p.status}
                        </Badge>
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                           {p.image && (
                              <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary/5 text-primary" onClick={() => openImage(p.image)} title="View Proof">
                                <ImageIcon className="h-4 w-4" />
                              </Button>
                           )}
                           {p.status === 'approved' && (
                              <>
                                <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-primary/5 text-primary" onClick={() => handleViewReceipt(p)} title="Preview Receipt">
                                  <Eye className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 hover:bg-primary/5 text-primary"
                                  onClick={() => downloadReceipt(p)}
                                  disabled={downloading === p._id}
                                >
                                  {downloading === p._id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                                </Button>
                              </>
                           )}
                        </div>
                      </td>
                    </tr>
                  )})}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-4">
            {filteredPayments.map((p: any) => {
              const isAnytime = p.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('anytime');
              return (
                <div key={p._id} className="bg-card border rounded-2xl p-5 space-y-4 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-black text-primary text-xs tracking-tighter">#{p.month}</span>
                        <Badge variant="outline" className="text-[9px] uppercase h-4 px-1 opacity-60">{isAnytime ? 'Synopsis' : 'Month'}</Badge>
                      </div>
                      <h4 className="font-bold text-sm leading-tight text-foreground">
                        {p.enrollment_scheme_id?.scheme_id?.scheme_name || 'Unknown Scheme'}
                        {!isAnytime && <span className="ml-1 opacity-50 font-medium">({p.month})</span>}
                      </h4>
                      <p className="text-[9px] font-mono text-muted-foreground uppercase opacity-70">ID: {p.enrollment_scheme_id?._id?.slice(-8).toUpperCase()}</p>
                    </div>
                    <Badge variant={p.status === "approved" || p.status === "paid" ? "default" : p.status === "pending" ? "secondary" : "destructive"} className="shrink-0 h-6 px-2 text-[10px] uppercase font-bold">
                      {p.status}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-3 border-y border-muted/50">
                    <div>
                      <p className="text-[9px] font-bold text-muted-foreground uppercase">Amount Paid</p>
                      <p className="text-lg font-black text-foreground">₹{p.amount.toLocaleString('en-IN')}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-bold text-muted-foreground uppercase">{p.enrollment_scheme_id?.scheme_id?.metal_type} Weight</p>
                      <p className="text-lg font-black text-primary">{p.gram_value || 0}g</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-muted-foreground font-medium uppercase">Enrollment Rate</span>
                      <span className="font-bold text-secondary">₹{p.enrollment_scheme_id?.live_rate || '---'}/g</span>
                    </div>
                    <div className="flex justify-between items-center text-[10px]">
                      <span className="text-muted-foreground font-medium uppercase">Payment Rate (Due)</span>
                      <span className="font-bold">₹{p.live_rate || '---'}/g</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-medium">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {format(new Date(p.createdAt), 'dd/MM/yyyy')}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1"><CreditCard className="h-3 w-3" /> {p.payment_method}</span>
                    </div>
                    {p.image && (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-primary bg-primary/5 rounded-full" onClick={() => openImage(p.image)}>
                        <ImageIcon className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>

                  {p.status === 'approved' && (
                    <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-dashed">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-9 font-bold text-[10px] uppercase tracking-widest rounded-xl"
                        onClick={() => handleViewReceipt(p)}
                      >
                        <Eye className="h-3.5 w-3.5 mr-2" /> Preview
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 font-bold text-[10px] uppercase tracking-widest rounded-xl border-primary text-primary hover:bg-primary/5"
                        onClick={() => downloadReceipt(p)}
                        disabled={downloading === p._id}
                      >
                        {downloading === p._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5 mr-2" />}
                        Download
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Hidden Receipts for PDF Generation */}
          <div style={{ position: 'absolute', top: '-10000px', left: '-10000px', opacity: 0, pointerEvents: 'none' }}>
            {payments.map((p: any) => (
              <ReceiptTemplate key={`receipt-tpl-${p._id}`} payment={p} id={`receipt-${p._id}`} settings={appSettings} />
            ))}
          </div>

          <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
            <DialogContent className="max-w-4xl p-0 overflow-hidden rounded-3xl">
              <div className="bg-background flex flex-col h-[90vh]">
                <div className="p-4 border-b flex justify-between items-center px-8">
                   <h2 className="text-xl font-bold">Receipt Preview</h2>
                   <div className="flex gap-2">
                     <Button variant="outline" onClick={() => downloadReceipt(selectedReceipt)} disabled={downloading === selectedReceipt?._id}>
                        {downloading === selectedReceipt?._id ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
                        Download PDF
                     </Button>
                     <Button variant="ghost" onClick={() => setIsViewModalOpen(false)}>Close</Button>
                   </div>
                </div>
                <div className="flex-1 overflow-y-auto bg-muted/30 p-8 flex justify-center">
                   <div className="bg-white shadow-2xl rounded-lg overflow-hidden w-full max-w-[800px] h-fit">
                      {selectedReceipt && (
                        <div id={`preview-receipt-${selectedReceipt._id}`} style={{ padding: '40px', backgroundColor: 'white', color: 'black', fontFamily: 'sans-serif' }}>
                           <div style={{ textAlign: 'center', marginBottom: '30px' }}>
                            <h1 style={{ margin: 0, fontSize: '28px', color: '#1a365d' }}>{appSettings?.app_name || 'NAS Jewellers'}</h1>
                            <p style={{ margin: '2px 0', fontSize: '12px', color: '#718096' }}>{appSettings?.address || 'Market Street, Main Road, India'}</p>
                            <p style={{ margin: '2px 0', fontSize: '11px', color: '#718096' }}>Contact: {appSettings?.phone || '+91 1234567890'} | Email: {appSettings?.email || 'nas@gmail.com'}</p>
                            <div style={{ marginTop: '10px', height: '2px', background: '#f0f0f0' }}></div>
                            <p style={{ margin: '5px 0', color: '#718096', fontWeight: 'bold', fontSize: '14px', letterSpacing: '2px' }}>PAYMENT RECEIPT</p>
                          </div>

                          <div style={{ display: 'flex', justifyItems: 'space-between', marginBottom: '30px', borderBottom: '2px solid #e2e8f0', paddingBottom: '20px' }}>
                            <div style={{ flex: 1 }}>
                              <h3 style={{ margin: '0 0 10px 0', color: '#2d3748' }}>Receipt Details</h3>
                              <p style={{ margin: '5px 0' }}><strong>Date:</strong> {selectedReceipt.createdAt ? format(new Date(selectedReceipt.createdAt), 'dd MMM yyyy') : 'N/A'}</p>
                              <p style={{ margin: '5px 0' }}><strong>Enrollment ID:</strong> {selectedReceipt.enrollment_scheme_id?._id?.toUpperCase()}</p>
                            </div>
                            <div style={{ flex: 1, textAlign: 'right' }}>
                              <h3 style={{ margin: '0 0 10px 0', color: '#2d3748' }}>Status</h3>
                              {selectedReceipt.invoice_id && <p style={{ margin: '0 0 5px 0', fontSize: '13px', color: '#1a365d' }}><strong>Invoice #:</strong> {selectedReceipt.invoice_id}</p>}
                              <p style={{ margin: '5px 0', color: selectedReceipt.status === 'approved' || selectedReceipt.status === 'paid' ? 'green' : (selectedReceipt.status === 'pending' ? 'orange' : 'red'), fontWeight: 'bold', textTransform: 'uppercase' }}>{selectedReceipt.status}</p>
                            </div>
                          </div>

                          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '30px' }}>
                            <thead>
                              <tr style={{ backgroundColor: '#f7fafc', textAlign: 'left' }}>
                                <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Description</th>
                                <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Details</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Scheme Name</strong></td>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>
                                  {selectedReceipt.enrollment_scheme_id?.scheme_id?.scheme_name || 'N/A'}
                                  {!selectedReceipt.enrollment_scheme_id?.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && ` (Month ${selectedReceipt.month})`}
                                </td>
                              </tr>
                              <tr>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Synopsis</strong></td>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>#{selectedReceipt.month}</td>
                              </tr>
                              <tr>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Grams Obtained</strong></td>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>{selectedReceipt.gram_value || 0}g ({selectedReceipt.enrollment_scheme_id?.scheme_id?.metal_type})</td>
                              </tr>
                              <tr>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Enrollment Rate</strong></td>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>₹{selectedReceipt.enrollment_scheme_id?.live_rate || '---'}/g</td>
                              </tr>
                              <tr>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Payment Rate (Due)</strong></td>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>₹{selectedReceipt.live_rate || '---'}/g</td>
                              </tr>
                              <tr>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Payment Method</strong></td>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>{selectedReceipt.payment_method}</td>
                              </tr>
                              {selectedReceipt.transaction_id && (
                                <tr>
                                  <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}><strong>Transaction ID</strong></td>
                                  <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>{selectedReceipt.transaction_id}</td>
                                </tr>
                              )}
                              <tr>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', fontSize: '18px' }}><strong>Amount Paid</strong></td>
                                <td style={{ padding: '12px', borderBottom: '1px solid #e2e8f0', fontSize: '18px', fontWeight: 'bold' }}>₹{selectedReceipt.amount.toLocaleString('en-IN')}</td>
                              </tr>
                            </tbody>
                          </table>

                          <div style={{ marginTop: '50px', paddingTop: '20px', borderTop: '1px solid #e2e8f0', fontSize: '12px', color: '#718096' }}>
                            <p style={{ margin: '0 0 5px 0' }}><strong>Disclaimer:</strong> This is a computer-generated receipt and does not require a physical signature.</p>
                            <p style={{ margin: 0 }}>Subject to terms and conditions of the scheme enrollment. Thank you for choosing {appSettings?.app_name || 'NAS Jewellers'}.</p>
                          </div>
                        </div>
                      )}
                   </div>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
};

export default PaymentsPage;
