import { useState } from "react";
import { ShieldCheck, CheckCircle, XCircle, Eye, Search, Loader2, Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import api from "@/services/api";
import { toast } from "sonner";
import { getImageUrl } from "@/utils/imageUtils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { jsPDF } from "jspdf";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

interface KYCRequest {
  _id: string;
  user_id: {
    _id: string;
    name: string;
    email: string;
    phone: string;
  };
  id_type: string;
  value: string;
  upload_proof: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

const KYCVerification = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [selectedRequest, setSelectedRequest] = useState<KYCRequest | null>(null);

  const { data: requests = [], isLoading: loading } = useQuery({
    queryKey: ['kyc-requests'],
    queryFn: async () => {
      const { data } = await api.get("/kyc");
      return data as KYCRequest[];
    }
  });

  const handleStatusUpdate = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await api.put(`/kyc/${id}/status`, { status });
      toast.success(`KYC request ${status}`);
      queryClient.invalidateQueries({ queryKey: ['kyc-requests'] });
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Action failed");
    }
  };

  const filteredRequests = requests.filter((r) => {
    const userName = r.user_id?.name || 'Unknown User';
    const userEmail = r.user_id?.email || '';
    const matchesSearch = 
      userName.toLowerCase().includes(search.toLowerCase()) ||
      userEmail.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === 'all' || r.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const counts = {
    all: requests.length,
    pending: requests.filter(r => r.status === 'pending').length,
    approved: requests.filter(r => r.status === 'approved').length,
    rejected: requests.filter(r => r.status === 'rejected').length,
  };

  const handleDownloadPDF = async (proofUrl: string, userName: string) => {
    const doc = new jsPDF();
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = getImageUrl(proofUrl);
    
    toast.loading("Generating PDF...", { id: "pdf-download" });

    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(img, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg");
      
      const imgWidth = 190;
      const imgHeight = (img.height * imgWidth) / img.width;
      
      doc.setFontSize(18);
      doc.text(`KYC Proof Verification`, 10, 20);
      doc.setFontSize(12);
      doc.text(`User: ${userName}`, 10, 30);
      doc.text(`Date: ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 10, 38);
      doc.addImage(dataUrl, 'JPEG', 10, 50, imgWidth, Math.min(imgHeight, 200));
      
      doc.save(`KYC_Proof_${userName.trim().replace(/\s+/g, '_')}.pdf`);
      toast.success("PDF Downloaded", { id: "pdf-download" });
    };

    img.onerror = () => {
      toast.error("Failed to load image for PDF", { id: "pdf-download" });
    };
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-6 px-4 py-8 max-w-[1600px] mx-auto animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">KYC Verification</h1>
          <p className="text-muted-foreground text-sm font-medium">Verify credentials and manage compliance logs.</p>
        </div>
        
        <div className="flex bg-muted/30 p-1 rounded-xl border">
          {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
            <Button
              key={status}
              variant={filterStatus === status ? "default" : "ghost"}
              size="sm"
              onClick={() => setFilterStatus(status)}
              className={`rounded-lg px-4 font-bold text-[10px] uppercase tracking-wider h-8 ${
                filterStatus === status ? "shadow-sm" : "text-muted-foreground"
              }`}
            >
              {status}
              <Badge variant={filterStatus === status ? "secondary" : "outline"} className="ml-2 px-1.5 py-0 text-[10px] h-4">
                {counts[status]}
              </Badge>
            </Button>
          ))}
        </div>
      </div>

      <div className="relative w-full sm:max-w-md group">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
        <Input
          placeholder="Search by user or email..."
          className="pl-10 h-11 rounded-xl border border-muted-foreground/20 bg-card shadow-sm focus:ring-2 focus:ring-primary/10"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="bg-card border rounded-2xl overflow-x-auto shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30">
              <TableHead className="font-bold py-4">User Details</TableHead>
              <TableHead className="font-bold">ID Credentials</TableHead>
              <TableHead className="font-bold text-center">Identity Proof</TableHead>
              <TableHead className="font-bold">Submission Date</TableHead>
              <TableHead className="font-bold">Status</TableHead>
              <TableHead className="font-bold text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRequests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-64 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <ShieldCheck className="h-10 w-10 opacity-20" />
                    <p className="font-bold uppercase tracking-widest text-xs">No records found</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredRequests.map((r) => (
                <TableRow key={r._id} className="hover:bg-muted/10 transition-colors">
                  <TableCell className="py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold">
                        {(r.user_id?.name || 'U').substring(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-black text-sm">{r.user_id?.name || 'Unknown User'}</p>
                        <p className="text-[11px] text-muted-foreground">{r.user_id?.email || 'N/A'}</p>
                        <p className="text-[11px] text-muted-foreground">{r.user_id?.phone || 'N/A'}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <p className="text-[10px] font-black uppercase text-muted-foreground">{r.id_type}</p>
                      <p className="text-xs font-bold tracking-widest">{r.value}</p>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex items-center justify-center gap-2">
                       <Button variant="outline" size="sm" onClick={() => setSelectedRequest(r)} className="h-8 rounded-lg border-primary/20 text-primary bg-primary/5 hover:bg-primary/10">
                          <Eye className="h-3.5 w-3.5 mr-2" /> View
                       </Button>
                       <Button variant="ghost" size="icon" onClick={() => handleDownloadPDF(r.upload_proof, r.user_id?.name || 'Unknown User')} className="h-8 w-8 text-muted-foreground">
                          <Download className="h-3.5 w-3.5" />
                       </Button>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs font-medium text-muted-foreground">
                    {format(new Date(r.createdAt), 'dd/MM/yyyy HH:mm')}
                  </TableCell>
                  <TableCell>
                    <Badge 
                      className={`rounded-full px-3 py-0.5 text-[9px] font-black uppercase tracking-widest ${
                        r.status === 'approved' ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : 
                        r.status === 'pending' ? 'bg-amber-500/10 text-amber-600 border-amber-500/20' : 
                        'bg-destructive/10 text-destructive border-destructive/20'
                      }`}
                      variant="outline"
                    >
                      {r.status === 'approved' ? 'Verified' : r.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {r.status === 'pending' && (
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          onClick={() => handleStatusUpdate(r._id, 'rejected')}
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="default"
                          size="sm"
                          className="h-8 bg-emerald-600 hover:bg-emerald-700 font-bold text-[10px] tracking-wider rounded-lg"
                          onClick={() => handleStatusUpdate(r._id, 'approved')}
                        >
                          <CheckCircle className="h-3.5 w-3.5 mr-1.5" /> Approve
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={!!selectedRequest} onOpenChange={() => setSelectedRequest(null)}>
        <DialogContent className="max-w-xl p-0 overflow-hidden rounded-3xl border-2 shadow-2xl">
          <DialogHeader className="p-6 border-b bg-muted/10">
            <DialogTitle className="flex items-center gap-2">
               <ShieldCheck className="h-5 w-5 text-primary" /> Identity Proof Verification
            </DialogTitle>
          </DialogHeader>
          <div className="p-8 flex items-center justify-center bg-gray-50 border-b">
             <div className="w-[300px] h-[300px] rounded-2xl overflow-hidden border-2 border-white shadow-xl bg-white flex items-center justify-center relative group">
                {selectedRequest && (
                  <>
                    <img
                      src={getImageUrl(selectedRequest.upload_proof)}
                      alt="KYC Proof"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                       <Button variant="secondary" size="sm" className="rounded-full font-bold h-9 bg-white text-black" asChild>
                          <a href={getImageUrl(selectedRequest.upload_proof)} target="_blank" rel="noreferrer">
                             Full Size
                          </a>
                       </Button>
                    </div>
                  </>
                )}
             </div>
          </div>
          <div className="p-6 bg-card flex items-center justify-between gap-4">
             <div className="flex items-center gap-3">
               <div>
                 <h3 className="text-lg font-bold tracking-tight">{selectedRequest?.user_id?.name || 'Unknown User'}</h3>
                 <p className="text-[10px] text-muted-foreground font-black uppercase tracking-widest">{selectedRequest?.id_type}: {selectedRequest?.value}</p>
               </div>
             </div>
             <div className="flex gap-2">
               <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl h-10 px-4 font-bold uppercase tracking-widest text-[10px]"
                  onClick={() => selectedRequest && handleDownloadPDF(selectedRequest.upload_proof, selectedRequest.user_id?.name || 'Unknown User')}
               >
                  <Download className="h-3.5 w-3.5 mr-2" /> PDF
               </Button>
               <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl h-10 px-4 font-bold uppercase tracking-widest text-[10px]"
                  onClick={() => setSelectedRequest(null)}
               >
                  Close
               </Button>
             </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default KYCVerification;
