import { useState, useEffect, useRef } from "react";
import { Upload, FileText, ShieldCheck, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import api from "@/services/api";
import { toast } from "sonner";

const KYCUploadPage = () => {
  const [kycData, setKycData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  const [idType, setIdType] = useState("");
  const [idValue, setIdValue] = useState("");
  const [proof, setProof] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchKYC = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/kyc/me");
      setKycData(data);
      if (data) {
        setIdType(data.id_type);
        setIdValue(data.value);
      }
    } catch (error) {
      console.error("Failed to fetch KYC", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKYC();
  }, []);

  const validateKYC = () => {
    if (!idType) {
      toast.error("Please select an ID type");
      return false;
    }
    if (!idValue) {
      toast.error("Please enter the ID number");
      return false;
    }
    if (!proof && !kycData) {
      toast.error("Please upload a proof document");
      return false;
    }

    if (idType === "aadhaar" || idType === "aadhar") {
      if (!/^\d{12}$/.test(idValue)) {
        toast.error("Aadhaar Card must be 12 digits (numeric only)");
        return false;
      }
    } else if (idType === "pan") {
      if (!/^[A-Z]{5}\d{4}[A-Z]{1}$/.test(idValue.toUpperCase())) {
        toast.error("PAN Card must be 5 letters + 4 numbers + 1 letter (e.g., ABCDE1234F)");
        return false;
      }
    } else if (idType === "voter" || idType === "voterid") {
      if (!/^[A-Z]{3}\d{7}$/.test(idValue.toUpperCase())) {
        toast.error("Voter ID must be 3 letters + 7 numbers (e.g., ABC1234567)");
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateKYC()) return;

    setSubmitting(true);
    const formData = new FormData();
    formData.append("id_type", idType);
    formData.append("value", idValue);
    
    if (proof) {
      formData.append("upload_proof", proof);
    } else if (kycData) {
      formData.append("existing_proof", "true");
    }

    try {
      await api.post("/kyc", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("KYC details submitted successfully");
      fetchKYC();
    } catch (error: any) {
      console.error("KYC Submission Error:", error);
      toast.error(error.response?.data?.message || "Failed to submit KYC");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'approved': return { icon: CheckCircle2, class: 'text-success bg-success/10 border-success/20', label: 'Verified' };
      case 'rejected': return { icon: AlertCircle, class: 'text-destructive bg-destructive/10 border-destructive/20', label: 'Rejected' };
      default: return { icon: Clock, class: 'text-warning bg-warning/10 border-warning/20', label: 'Pending Verification' };
    }
  };

  if (loading) return <div className="flex justify-center items-center h-[50vh] text-muted-foreground animate-pulse font-medium">Loading KYC details...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 px-4 py-8 lg:py-12">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight text-foreground">KYC Verification</h1>
        <p className="text-muted-foreground text-lg max-w-2xl">Secure your account by verifying your identity with our quick and automated process.</p>
      </div>

      {/* Status Banner */}
      {kycData && (
        <div className={`flex items-center gap-5 p-6 rounded-[2rem] border-2 shadow-sm ${getStatusConfig(kycData.status).class}`}>
          <div className="p-3.5 rounded-2xl bg-white/60 backdrop-blur-md shadow-inner">
            {(() => {
              const Icon = getStatusConfig(kycData.status).icon;
              return <Icon className="h-8 w-8" />;
            })()}
          </div>
          <div>
            <h3 className="font-extrabold text-xl leading-tight">{getStatusConfig(kycData.status).label}</h3>
            <p className="text-sm mt-1 font-medium opacity-90">
              {kycData.status === 'pending' 
                ? "Our verification specialists are currently reviewing your documents. This usually takes 2-4 hours." 
                : kycData.status === 'approved' 
                ? "Congratulations! Your identity is fully verified. You can now access all premium features." 
                : "Your verification request could not be processed. Please review the requirements and re-submit."}
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-8">
        {/* Upload Form */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-card border rounded-[2rem] p-8 lg:p-10 shadow-xl shadow-primary/5 space-y-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -mr-16 -mt-16 blur-3xl"></div>
            
            <h2 className="text-2xl font-bold flex items-center gap-3 relative z-10">
              <div className="p-2 rounded-lg bg-primary/10">
                <FileText className="h-6 w-6 text-primary" /> 
              </div>
              {kycData ? "Update Your Details" : "Start Verification"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-8 relative z-10">
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <Label className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/80 ml-1">ID Card Type</Label>
                  <Select onValueChange={setIdType} value={idType}>
                    <SelectTrigger className="h-14 rounded-2xl border-2 bg-muted/20 focus:ring-primary/20 hover:border-primary/30 transition-all font-medium">
                      <SelectValue placeholder="Select ID type" />
                    </SelectTrigger>
                    <SelectContent className="rounded-2xl border-2 shadow-2xl">
                      <SelectItem value="aadhaar" className="py-3 rounded-xl focus:bg-primary/5">Aadhaar Card</SelectItem>
                      <SelectItem value="pan" className="py-3 rounded-xl focus:bg-primary/5">PAN Card</SelectItem>
                      <SelectItem value="voterid" className="py-3 rounded-xl focus:bg-primary/5">Voter ID (EPIC)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3">
                  <Label className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/80 ml-1">ID Number / Value</Label>
                  <Input 
                    placeholder="Enter ID number" 
                    className="h-14 rounded-2xl border-2 bg-muted/20 focus:ring-primary/20 hover:border-primary/30 transition-all font-bold tracking-wider"
                    value={idValue} 
                    onChange={(e) => setIdValue(e.target.value)} 
                    required
                  />
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-xs font-black uppercase tracking-[0.2em] text-muted-foreground/80 ml-1">Proof Attachment</Label>
                <div
                  className={`group relative border-2 border-dashed rounded-3xl p-10 text-center cursor-pointer transition-all duration-300 ${
                    proof 
                      ? "border-primary bg-primary/5 shadow-[0_0_50px_-12px_rgba(var(--primary),0.3)]" 
                      : "border-muted-foreground/20 hover:border-primary/50 hover:bg-muted/30"
                  }`}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className={`mx-auto mb-4 w-16 h-16 rounded-2xl flex items-center justify-center transition-all duration-300 ${proof ? "bg-primary text-primary-foreground scale-110 rotate-3" : "bg-muted text-muted-foreground group-hover:scale-110"}`}>
                    <Upload className="h-8 w-8" />
                  </div>
                  
                  <p className="text-lg font-extrabold group-hover:text-primary transition-colors">
                    {proof ? proof.name : "Select ID Proof Document"}
                  </p>
                  
                  <p className="text-sm text-muted-foreground mt-2 max-w-[280px] mx-auto">
                    Supported formats: <span className="text-foreground font-semibold">JPG, JPEG, PNG</span>. Maximum file size: <span className="text-foreground font-semibold">5MB</span>.
                  </p>
                  
                  {kycData && !proof && (
                    <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm">
                      <ShieldCheck className="h-4 w-4" /> Current Proof Saved
                    </div>
                  )}
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setProof(e.target.files?.[0] || null)}
                  />
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full h-16 rounded-3xl text-lg font-black shadow-2xl shadow-primary/30 hover:shadow-primary/40 active:scale-[0.98] transition-all" 
                disabled={submitting}
              >
                {submitting ? (
                  <div className="flex items-center gap-3">
                    <div className="h-5 w-5 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                    <span>Uploading...</span>
                  </div>
                ) : kycData ? "Update Documents" : "Verify My Identity"}
              </Button>
            </form>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="lg:col-span-2 space-y-8">
          {kycData && (
            <div className="bg-card border-2 border-primary/10 rounded-[2rem] p-8 space-y-6 shadow-lg relative overflow-hidden group">
               <div className="absolute -bottom-8 -left-8 w-32 h-32 bg-primary/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
              
              <h3 className="font-black text-xs uppercase tracking-[0.3em] text-primary">Stored Information</h3>
              <div className="space-y-5">
                <div className="flex flex-col gap-1 py-1 border-b-2 border-dashed border-primary/5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">ID Type</span>
                  <span className="text-md font-extrabold capitalize text-foreground">{kycData.id_type}</span>
                </div>
                <div className="flex flex-col gap-1 py-1 border-b-2 border-dashed border-primary/5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">ID Number</span>
                  <span className="text-md font-extrabold text-foreground tracking-widest">{kycData.value}</span>
                </div>
                <div className="flex flex-col gap-1 py-1 border-b-2 border-dashed border-primary/5">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Submitted On</span>
                  <span className="text-md font-extrabold text-foreground">{new Date(kycData.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </div>
              </div>
            </div>
          )}

          <div className="bg-primary/5 border-2 border-primary/10 rounded-[2rem] p-8 space-y-6">
            <h3 className="font-black text-xs uppercase tracking-[0.3em] text-primary">Verification Checklist</h3>
            <div className="space-y-4">
              {[
                "Information matches your identity document exactly",
                "Proof document is original and not a photocopy",
                "The image is well-lit and all four edges are visible",
                "Your document is valid and not expired"
              ].map((text, i) => (
                <div key={i} className="flex gap-4">
                  <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-black shrink-0 shadow-sm border border-primary/20">{i+1}</div>
                  <span className="text-sm font-bold text-muted-foreground leading-tight">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default KYCUploadPage;
