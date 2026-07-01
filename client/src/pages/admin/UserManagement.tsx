import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Edit, Trash2, User as UserIcon, Eye, Loader2, CreditCard, Receipt, FileText, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import api from "@/services/api";
import { toast } from "sonner";
import { format } from "date-fns";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { getImageUrl } from "@/utils/imageUtils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as XLSX from 'xlsx';

interface User {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: 'user' | 'staff' | 'admin';
  image: string;
  createdAt: string;
}

const UserManagement = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [selectedScheme, setSelectedScheme] = useState<string>("all");

  // User View Dialog States
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [expandedEnrollmentId, setExpandedEnrollmentId] = useState<string | null>(null);

  // Add User Dialog
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPhone, setNewUserPhone] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [isAddingUser, setIsAddingUser] = useState(false);
  
  // Receipt states
  const [isReceiptPreviewOpen, setIsReceiptPreviewOpen] = useState(false);
  const [previewReceiptData, setPreviewReceiptData] = useState<any>(null);
  const [previewReceiptType, setPreviewReceiptType] = useState<'consolidated' | 'single'>('consolidated');

  const [isPayDialogOpen, setIsPayDialogOpen] = useState(false);
  const [selectedEnrollmentForPay, setSelectedEnrollmentForPay] = useState<any>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [isPaying, setIsPaying] = useState(false);
  const [latestRates, setLatestRates] = useState<any>(null);

  // Queries
  const { data: usersData, isLoading: loading } = useQuery({
    queryKey: ['users-admin-data'],
    queryFn: async () => {
      const [usersRes, enrollmentsRes, settingsRes, kycsRes] = await Promise.all([
        api.get("/users"),
        api.get("/enrollments/all"),
        api.get("/settings"),
        api.get("/kyc")
      ]);
      return {
        users: usersRes.data as User[],
        enrollments: enrollmentsRes.data,
        settings: settingsRes.data,
        kycs: kycsRes.data
      };
    }
  });

  const kycs = usersData?.kycs || [];

  const getUserEnrollmentData = (userId: string) => {
    // Find active/recent enrollment for this user to display in main list
    const userEns = allEnrollments.filter((e: any) => e.user_id?._id === userId);
    if (userEns.length === 0) return null;
    
    // Prioritize active, then most recent
    const primaryEn = userEns.find((e: any) => e.status === 'active') || userEns[0];
    
    // Calculate maturity date: 11+1 month scheme means 12 months total
    const startDate = new Date(primaryEn.createdAt);
    const maturityDate = new Date(startDate.setMonth(startDate.getMonth() + 12));
    
    return {
      schemeName: primaryEn.scheme_id?.scheme_name || 'N/A',
      enrollmentId: primaryEn._id,
      maturityDate: maturityDate,
      totalGrams: primaryEn.totalAccumulatedGrams || 0
    };
  };

  const getUserKycData = (userId: string) => {
    const kyc = kycs.find((k: any) => k.user_id?._id === userId || k.user_id === userId);
    return kyc ? {
      proof: kyc.upload_proof,
      type: kyc.id_type,
      number: kyc.value
    } : null;
  };

  const { data: paymentLogs = [], isLoading: loadingPayments } = useQuery({
    queryKey: ['enrollment-payments-user-admin', expandedEnrollmentId],
    queryFn: async () => {
      if (!expandedEnrollmentId) return [];
      const { data } = await api.get(`/payments/enrollment/${expandedEnrollmentId}`);
      return data;
    },
    enabled: !!expandedEnrollmentId
  });

  const users = usersData?.users || [];
  const allEnrollments = usersData?.enrollments || [];
  const settings = usersData?.settings;

  // Mutations
  const roleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return api.put(`/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      toast.success("User role updated");
      queryClient.invalidateQueries({ queryKey: ['users-admin-data'] });
    },
    onError: (error: any) => toast.error(error.response?.data?.message || "Failed to update role")
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      return api.delete(`/users/${userId}`);
    },
    onSuccess: () => {
      toast.success("User deleted successfully");
      queryClient.invalidateQueries({ queryKey: ['users-admin-data'] });
    },
    onError: (error: any) => toast.error(error.response?.data?.message || "Failed to delete user")
  });

  const handleRoleChange = (userId: string, newRole: string) => {
    roleMutation.mutate({ userId, role: newRole });
  };

  const handleDeleteUser = (userId: string) => {
    if (!window.confirm("Are you sure? This action is permanent!")) return;
    deleteUserMutation.mutate(userId);
  };

  const handleAddUser = async () => {
    if (!newUserName || !newUserEmail || !newUserPhone || !newUserPassword) {
      return toast.error("Please fill all fields");
    }
    setIsAddingUser(true);
    try {
      await api.post("/users", {
        name: newUserName,
        email: newUserEmail,
        phone: newUserPhone,
        password: newUserPassword,
      });
      toast.success("User added successfully");
      setIsAddUserOpen(false);
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPhone("");
      setNewUserPassword("");
      queryClient.invalidateQueries({ queryKey: ['users-admin-data'] });
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to add user");
    } finally {
      setIsAddingUser(false);
    }
  };

  const handleViewUser = (user: User) => {
    setSelectedUser(user);
    setIsViewOpen(true);
    setExpandedEnrollmentId(null);
  };

  const handleViewReceipt = async (enrollment: any) => {
    let logs = [];
    try {
      const { data } = await api.get(`/payments/enrollment/${enrollment._id}`);
      logs = data.filter((l: any) => l.status === 'approved');
      if (logs.length === 0) return toast.error("No approved payments found");
      setPreviewReceiptData({ enrollment, logs });
      setPreviewReceiptType('consolidated');
      setIsReceiptPreviewOpen(true);
    } catch (error) {
      toast.error("Failed to fetch logs");
    }
  };

  const handleViewSingleLogReceipt = (enrollment: any, log: any) => {
    setPreviewReceiptData({ enrollment, log });
    setPreviewReceiptType('single');
    setIsReceiptPreviewOpen(true);
  };

  const downloadReceipt = async () => {
    if (!previewReceiptData) return;
    const { enrollment, log } = previewReceiptData;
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
      toast.success("Receipt downloaded");
    } catch (err) {
      toast.error("Failed to generate PDF");
    }
  };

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
      queryClient.invalidateQueries({ queryKey: ['users-admin-data'] });
      // If expanded enrollment is the one we paid for, refresh logs
      if (expandedEnrollmentId === selectedEnrollmentForPay._id) {
         queryClient.invalidateQueries({ queryKey: ['enrollment-payments-user-admin', expandedEnrollmentId] });
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Payment failed");
    } finally {
      setIsPaying(false);
    }
  };

  const uniqueSchemes = Array.from(
    new Set(allEnrollments.map((e: any) => e.scheme_id?._id).filter(Boolean))
  ).map(id => allEnrollments.find((e: any) => e.scheme_id?._id === id)?.scheme_id).filter(Boolean);

  const filteredUsers = users.filter((u) => {
    const searchLower = search.toLowerCase();
    const matchesSearch = 
      u.name.toLowerCase().includes(searchLower) || 
      u.email.toLowerCase().includes(searchLower) ||
      u.phone.includes(searchLower);
    
    if (selectedScheme === "all") return matchesSearch;
    const hasScheme = allEnrollments.some((e: any) => e.user_id?._id === u._id && e.scheme_id?._id === selectedScheme);
    return matchesSearch && hasScheme;
  });

  const userEnrollments = selectedUser 
    ? allEnrollments.filter((e: any) => e.user_id?._id === selectedUser._id && (selectedScheme === 'all' || e.scheme_id?._id === selectedScheme)) 
    : [];

  const navigate = useNavigate();

  const handleExportExcel = () => {
    const dataToExport = filteredUsers.map(u => {
      const en = getUserEnrollmentData(u._id);
      const kyc = getUserKycData(u._id);
      const absoluteProofUrl = kyc?.proof ? `${window.location.origin}${getImageUrl(kyc.proof)}` : "No Proof";

      return {
        "Name": u.name,
        "Mobile": u.phone,
        "Email": u.email,
        "KYC ID Type": kyc?.type || "---",
        "ID Number": kyc?.number || "---",
        "Proof Link": absoluteProofUrl,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Users");
    XLSX.writeFile(workbook, `UserManagement_${format(new Date(), 'ddMMyyyy_HHmm')}.xlsx`);
    toast.success("Excel report exported");
  };

  return (
    <div className="space-y-6 px-4 py-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">User Management</h1>
          <Badge variant="outline" className="text-[10px] mt-1 px-4 py-0.5 border-primary/20 bg-primary/5 text-primary">
            Total Displayed: {filteredUsers.length}
          </Badge>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button 
            onClick={() => setIsAddUserOpen(true)}
            className="bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20 rounded-xl h-11 px-6 font-bold flex-1 sm:flex-none"
          >
            <UserPlus className="h-4 w-4 mr-2" />
            Add User
          </Button>
          <Button 
            onClick={() => navigate('/admin/pay-due')}
            className="bg-green-600 hover:bg-green-700 text-white shadow-lg shadow-green-600/20 rounded-xl h-11 px-6 font-bold flex-1 sm:flex-none"
          >
            <CreditCard className="h-4 w-4 mr-2" />
            Pay Due
          </Button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row justify-end items-center gap-4">
        <Button 
          variant="outline" 
          onClick={handleExportExcel}
          className="bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20 rounded-xl h-11 px-6 font-bold"
        >
          <FileText className="h-4 w-4 mr-2" />
          Export Excel
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search users..." className="pl-10 h-11 rounded-xl" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={selectedScheme} onValueChange={setSelectedScheme}>
          <SelectTrigger className="w-full sm:w-[250px] h-11 rounded-xl"><SelectValue placeholder="Scheme Filter" /></SelectTrigger>
          <SelectContent><SelectItem value="all">All Schemes</SelectItem>{uniqueSchemes.map((scheme: any) => (<SelectItem key={scheme._id} value={scheme._id}>{scheme.scheme_name}</SelectItem>))}</SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
      ) : (
        <>
          <div className="hidden lg:block bg-card border rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30 text-left">
                  <th className="p-4">User</th>
                  <th className="p-4">KYC ID</th>
                  <th className="p-4">Proof</th>
                  <th className="p-4">Mobile</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const enData = getUserEnrollmentData(u._id);
                  const kycData = getUserKycData(u._id);
                  return (
                    <tr key={u._id} className="border-b hover:bg-muted/10 transition-colors">
                      <td className="p-4 font-medium">
                        <div className="flex items-center gap-3">
                          {u.image ? (
                            <img src={getImageUrl(u.image)} alt={u.name} className="h-9 w-9 rounded-full object-cover border" />
                          ) : (
                            <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center border">
                              <UserIcon className="h-4 w-4 text-primary" />
                            </div>
                          )}
                          <div className="flex flex-col">
                            <span className="font-bold">{u.name}</span>
                            <span className="text-[10px] text-muted-foreground">{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        {kycData ? (
                          <div className="flex flex-col">
                            <span className="text-[10px] font-black uppercase text-primary/70 tracking-widest leading-none mb-1">{kycData.type}</span>
                            <span className="text-xs font-bold font-mono">{kycData.number}</span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-muted-foreground italic">Pending</span>
                        )}
                      </td>
                      <td className="p-4">
                        {kycData?.proof ? (
                          <div className="relative group cursor-zoom-in" onClick={() => window.open(getImageUrl(kycData.proof), '_blank')}>
                            <img src={getImageUrl(kycData.proof)} className="h-10 w-16 object-cover rounded border shadow-sm group-hover:scale-110 transition-transform" />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded">
                              <Eye className="h-4 w-4 text-white" />
                            </div>
                          </div>
                        ) : (
                          <Badge variant="outline" className="opacity-40">No Proof</Badge>
                        )}
                      </td>
                      <td className="p-4 font-medium">{u.phone}</td>
                      <td className="p-4">
                        <div className="flex gap-2 justify-center">
                          <Button size="sm" variant="outline" onClick={() => handleViewUser(u)} className="rounded-lg h-8">
                            <Eye className="h-3.5 w-3.5 mr-1" /> View
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => handleDeleteUser(u._id)} className="text-destructive rounded-lg h-8 w-8">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="lg:hidden space-y-4">
             {filteredUsers.map((u) => {
               const enData = getUserEnrollmentData(u._id);
               const kycData = getUserKycData(u._id);
               return (
                <div key={u._id} className="bg-card border rounded-2xl p-5 space-y-4 shadow-sm relative overflow-hidden">
                  {enData && (
                    <div className="absolute top-0 right-0">
                      <Badge className="rounded-none rounded-bl-xl bg-primary text-[10px] font-black uppercase">{enData.schemeName}</Badge>
                    </div>
                  )}
                  <div className="flex items-center gap-3">
                    {u.image ? (
                      <img src={getImageUrl(u.image)} alt={u.name} className="h-12 w-12 rounded-full object-cover border" />
                    ) : (
                      <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center border">
                        <UserIcon className="h-6 w-6 text-primary" />
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-lg leading-tight">{u.name}</p>
                      <p className="text-xs text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div className="space-y-1">
                      <p className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">Mobile</p>
                      <p className="text-sm font-medium">{u.phone}</p>
                    </div>
                    {kycData && (
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">{kycData.type}</p>
                        <p className="text-sm font-bold font-mono">{kycData.number}</p>
                      </div>
                    )}
                    {kycData?.proof && (
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase text-muted-foreground font-black tracking-widest">Proof</p>
                        <img src={getImageUrl(kycData.proof)} className="h-8 w-12 object-cover rounded border" />
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 pt-4 border-t">
                    <Button size="sm" onClick={() => handleViewUser(u)} className="flex-1 rounded-xl h-10 shadow-lg shadow-primary/10">
                      <Eye className="h-4 w-4 mr-2" /> View Enrollments
                    </Button>
                    <Button size="icon" variant="outline" onClick={() => handleDeleteUser(u._id)} className="text-destructive rounded-xl h-10 w-10">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
               );
             })}
          </div>
        </>
      )}

      {/* Drill-down */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-0 shadow-2xl border-0">
          <DialogHeader className="p-6 sticky top-0 bg-background z-10 border-b"><DialogTitle className="text-xl sm:text-2xl flex items-center gap-3">{selectedUser?.name}'s Enrollments</DialogTitle></DialogHeader>
          <div className="p-6 space-y-6">
            {userEnrollments.length === 0 ? (<p className="text-center text-muted-foreground bg-muted/20 p-8 rounded-2xl border-dashed border">No enrollments.</p>) : (
              <div className="grid gap-6">
                {userEnrollments.map((en: any) => (
                  <div key={en._id} className="border rounded-2xl p-5 bg-card transition-all relative overflow-hidden group hover:border-primary/40">
                    <div className="flex flex-col sm:flex-row justify-between items-start md:items-center gap-4 mb-4">
                      <div>
                        <h3 className="font-bold text-lg sm:text-xl flex items-center gap-2">
                          {en.scheme_id?.scheme_name}
                          <Badge className="rounded-full px-3">{en.status}</Badge>
                        </h3>
                        <p className="text-xs text-muted-foreground font-mono mt-1">ID: {en._id}</p>
                        
                        {/* Pending Months / Last Payment Info */}
                        <div className="mt-2">
                          {en.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !en.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && en.status !== 'completed' && (
                            <Badge variant="outline" className="bg-orange-500/10 text-orange-600 border-orange-500/20 text-[10px] uppercase font-black uppercase">
                              Pending: {calculatePendingMonths(en.createdAt, en.paidMonths || 0)} Months
                            </Badge>
                          )}
                          {en.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && (
                            <div className="flex flex-col gap-1">
                              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 text-[10px] uppercase font-black">
                                Anytime Scheme (Active)
                              </Badge>
                              {en.paidMonths > 0 && (
                                <p className="text-[10px] text-muted-foreground italic px-1">
                                  Last Payment: {format(new Date(en.updatedAt), 'dd/MM/yyyy HH:mm')}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-4">
                        <div className="bg-primary/5 p-3 rounded-xl text-center min-w-[100px]">
                          <span className="text-[10px] block uppercase text-muted-foreground font-bold">Grams</span>
                          <span className="text-xl font-black text-primary">{en.totalAccumulatedGrams || 0}g</span>
                        </div>
                        <div className="bg-primary/5 p-3 rounded-xl text-center min-w-[100px]">
                          <span className="text-[10px] block uppercase text-muted-foreground font-bold">Paid</span>
                          <span className="text-xl font-black text-primary">₹{en.totalPaidAmount || 0}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row justify-between items-center bg-muted/20 p-4 rounded-xl border gap-3">
                      <div className="text-sm text-muted-foreground">Enrolled: {format(new Date(en.createdAt), 'dd/MM/yyyy HH:mm')}</div>
                      <div className="flex gap-2 w-full sm:w-auto">
                        <Button onClick={() => setExpandedEnrollmentId(expandedEnrollmentId === en._id ? null : en._id)} className="flex-1 shadow-sm rounded-lg" variant={expandedEnrollmentId === en._id ? "default" : "secondary"}>
                          <CreditCard className="h-4 w-4 mr-2" />Logs
                        </Button>
                        <Button onClick={() => handleViewReceipt(en)} className="flex-1 rounded-lg" variant="outline">Receipt</Button>
                        {en.status !== 'completed' && !en.scheme_id?.scheme_type?.toLowerCase().includes('fd') && (
                          <Button 
                            onClick={() => handleOpenPayDialog(en)} 
                            disabled={en.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !en.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && calculatePendingMonths(en.createdAt, en.paidMonths || 0) <= 0}
                            className={`flex-1 rounded-lg shadow-lg ${en.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !en.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && calculatePendingMonths(en.createdAt, en.paidMonths || 0) <= 0 
                              ? 'bg-muted text-muted-foreground' 
                              : 'bg-green-600 hover:bg-green-700 text-white shadow-green-600/20'}`}
                          >
                            {en.scheme_id?.scheme_type?.toLowerCase().includes('11+1 month') && !en.scheme_id?.scheme_type?.toLowerCase().includes('anytime') && calculatePendingMonths(en.createdAt, en.paidMonths || 0) <= 0 
                              ? 'Up to Date' 
                              : 'Pay Due'}
                          </Button>
                        )}
                      </div>
                    </div>
                    {expandedEnrollmentId === en._id && (
                       <div className="mt-4 border border-primary/20 rounded-xl overflow-hidden bg-background">
                          <div className="bg-primary/5 px-4 py-3 font-bold text-xs uppercase grid grid-cols-7 gap-2 border-b"><div>Month</div><div>Invoice</div><div>Amount</div><div>Grams</div><div>Method</div><div>Status</div><div className="text-right">PDF</div></div>
                          <div className="divide-y max-h-60 overflow-y-auto">
                             {paymentLogs.map((log: any) => (
                               <div key={log._id} className="grid grid-cols-7 gap-2 px-4 py-3 text-xs sm:text-sm items-center hover:bg-muted/10 transition-colors">
                                 <div className="font-medium">Month {log.month}</div>
                                 <div className="text-[10px] font-mono opacity-60 truncate">{log.invoice_id || '---'}</div>
                                 <div className="font-bold">₹{log.amount}</div>
                                 <div className="text-primary font-bold">{log.gram_value || 0}g</div>
                                 <div className="text-[10px] opacity-70 truncate">{log.payment_method}</div>
                                 <div><Badge variant="outline" className="text-[9px] uppercase tracking-widest">{log.status}</Badge></div>
                                 <div className="text-right"><Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={() => handleViewSingleLogReceipt(en, log)} disabled={log.status !== 'approved'}><FileText className="h-4 w-4" /></Button></div>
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

      {/* Receipt */}
      <Dialog open={isReceiptPreviewOpen} onOpenChange={setIsReceiptPreviewOpen}>
        <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto rounded-3xl p-0 border-0 flex flex-col shadow-2xl">
          <DialogHeader className="p-6 bg-background sticky top-0 z-10 border-b flex flex-row items-center justify-between"><DialogTitle className="text-2xl font-black flex items-center gap-3">Receipt Preview</DialogTitle><Button onClick={downloadReceipt}>Download PDF</Button></DialogHeader>
          <div className="p-10 bg-muted/30 flex justify-center">
             {previewReceiptData && (
                <div id="receipt-preview-container" className="bg-white text-black p-8 shadow-2xl rounded-sm border-2" style={{ width: '800px', minHeight: '1000px', fontFamily: 'sans-serif' }}>
                   <div className="border-[6px] border-slate-900 h-full p-8 relative">
                      <div className="text-center mb-8"><h1 className="text-4xl font-black m-0">{settings?.app_name || 'NAS JEWELLERS'}</h1><p className="text-sm font-medium mt-1 uppercase tracking-widest">{settings?.address}</p></div>
                      <div className="flex justify-between border-y-2 py-6 mb-8 uppercase font-bold text-xs"><div className="space-y-1"><p className="text-slate-400">Customer</p><p className="text-base">{selectedUser?.name}</p><p className="lowercase font-normal">{selectedUser?.email}</p></div><div className="text-right space-y-1"><p className="text-slate-400">Scheme</p><p className="text-base">{previewReceiptData?.enrollment?.scheme_id?.scheme_name}</p><p>{previewReceiptData?.enrollment?.scheme_id?.scheme_type}</p>{previewReceiptType === 'single' && previewReceiptData?.log?.invoice_id && (<p className="text-[11px] font-black text-primary italic mt-1 pb-1">Invoice: {previewReceiptData.log.invoice_id}</p>)}</div></div>
                      <h3 className="text-center bg-slate-900 text-white py-3 font-black tracking-widest mb-8 uppercase">{previewReceiptType === 'single' ? 'Payment Receipt' : 'Statement'}</h3>
                      <table className="w-full border-collapse mb-10">
                         <thead><tr className="bg-slate-100 border-b-2 border-slate-900 font-bold"><th className="p-4 text-left text-[10px] uppercase">Installment</th><th className="p-4 text-left text-[10px] uppercase">Date</th><th className="p-4 text-right text-[10px] uppercase">Grams</th><th className="p-4 text-right text-[10px] uppercase">Amount</th></tr></thead>
                         <tbody className="divide-y font-bold">{(previewReceiptType === 'single' ? [previewReceiptData?.log] : previewReceiptData?.logs || []).map((l: any) => (<tr key={l?._id}><td className="p-4">Month {l?.month}</td><td className="p-4">{l?.createdAt ? format(new Date(l.createdAt), 'dd/MM/yyyy HH:mm') : 'N/A'}</td><td className="p-4 text-right">{l?.gram_value || 0}g</td><td className="p-4 text-right">₹{l?.amount?.toLocaleString() || 0}</td></tr>))}</tbody>
                         <tfoot><tr className="bg-slate-50 font-black"><td colSpan={2} className="p-4 text-right uppercase text-[10px]">Total</td><td className="p-4 text-right text-lg border-l">{previewReceiptType === 'single' ? previewReceiptData?.log?.gram_value || 0 : (previewReceiptData?.logs || []).reduce((s: number, l: any) => s + (l?.gram_value || 0), 0).toFixed(4)}g</td><td className="p-4 text-right text-lg">₹{(previewReceiptType === 'single' ? previewReceiptData?.log?.amount || 0 : (previewReceiptData?.logs || []).reduce((s: number, l: any) => s + (l?.amount || 0), 0)).toLocaleString()}</td></tr></tfoot>
                      </table>
                   </div>
                </div>
             )}
          </div>
        </DialogContent>
      </Dialog>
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
                <p className="text-xs font-bold uppercase text-muted-foreground mb-1">Enrolled Scheme</p>
                <p className="font-bold text-lg">{selectedEnrollmentForPay.scheme_id?.scheme_name}</p>
                <div className="flex justify-between items-center mt-2 pt-2 border-t text-sm">
                  <span className="text-muted-foreground">Current Status:</span>
                  <Badge variant="outline" className="capitalize">{selectedEnrollmentForPay.status}</Badge>
                </div>
              </div>

              {latestRates && (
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

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                     <Label className="text-xs font-bold uppercase text-muted-foreground px-1">Payment Date</Label>
                     <Input 
                       type="date" 
                       value={paymentDate} 
                       onChange={(e) => setPaymentDate(e.target.value)} 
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
                
                <div className="bg-green-500/5 p-3 rounded-xl border border-green-500/10 text-xs text-green-700 font-medium">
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
      {/* Add User Dialog */}
      <Dialog open={isAddUserOpen} onOpenChange={setIsAddUserOpen}>
        <DialogContent className="sm:max-w-md rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" /> Add New User
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="px-1">Full Name</Label>
              <Input 
                placeholder="John Doe" 
                value={newUserName} 
                onChange={(e) => setNewUserName(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label className="px-1">Email Address</Label>
              <Input 
                type="email" 
                placeholder="john@example.com" 
                value={newUserEmail} 
                onChange={(e) => setNewUserEmail(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label className="px-1">Phone Number</Label>
              <Input 
                placeholder="1234567890" 
                value={newUserPhone} 
                onChange={(e) => setNewUserPhone(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label className="px-1">Password</Label>
              <Input 
                type="password" 
                placeholder="••••••••" 
                value={newUserPassword} 
                onChange={(e) => setNewUserPassword(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <Button variant="outline" className="flex-1 h-11 rounded-xl" onClick={() => setIsAddUserOpen(false)}>Cancel</Button>
              <Button 
                className="flex-1 h-11 rounded-xl bg-primary shadow-lg shadow-primary/20 font-bold" 
                onClick={handleAddUser}
                disabled={isAddingUser}
              >
                {isAddingUser ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : "Create User"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserManagement;
