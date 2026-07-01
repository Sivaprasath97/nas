import { useState, useRef, useEffect } from "react";
import { User, MapPin, Save, Upload, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import api from "@/services/api";
import { toast } from "sonner";
import { getImageUrl } from "@/utils/imageUtils";

const API = import.meta.env.VITE_API_URL;


const ProfilePage = () => {
  const { userInfo, login } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(userInfo?.name || "");
  const [phone, setPhone] = useState(userInfo?.phone || "");
  const [email, setEmail] = useState(userInfo?.email || "");
  const [image, setImage] = useState<File | null>(null);

  const [idType, setIdType] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [kycProof, setKycProof] = useState<File | null>(null);
  const [existingKYC, setExistingKYC] = useState<any>(null);

  const [loading, setLoading] = useState(false);
  const [kycLoading, setKycLoading] = useState(false);

  const fetchKYC = async () => {
    try {
      const { data } = await api.get("/kyc/me");
      setExistingKYC(data);
      if (data) {
        setIdType(data.id_type);
        setIdNumber(data.value);
      }
    } catch (error) {
      console.error("Failed to fetch KYC", error);
    }
  };

  useEffect(() => {
    if (userInfo) {
      setName(userInfo.name);
      setPhone(userInfo.phone);
      setEmail(userInfo.email);
    }
    fetchKYC();
  }, [userInfo]);

  const validateKYC = () => {
    if (idType === "aadhar") {
      if (!/^\d{12}$/.test(idNumber)) {
        toast.error("Aadhaar Card must be 12 digits (numeric only)");
        return false;
      }
    } else if (idType === "pan") {
      if (!/^[A-Z]{5}\d{4}[A-Z]{1}$/.test(idNumber.toUpperCase())) {
        toast.error("PAN Card must be 5 letters + 4 numbers + 1 letter (e.g., ABCDE1234F)");
        return false;
      }
    }
    return true;
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData();
    formData.append("name", name);
    formData.append("phone", phone);
    formData.append("email", email);
    if (image) {
      formData.append("image", image);
    }

    try {
      const { data } = await api.put("/users/profile", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      login({ ...userInfo, ...data, token: userInfo?.token });
      toast.success("Profile updated successfully");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const handleKYCSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idType || !idNumber || (!kycProof && !existingKYC)) {
      return toast.error("Please fill all KYC fields and upload proof");
    }

    if (!validateKYC()) return;

    setKycLoading(true);
    const formData = new FormData();
    formData.append("id_type", idType);
    formData.append("value", idNumber);
    if (kycProof) {
      formData.append("upload_proof", kycProof);
    } else if (existingKYC) {
      formData.append("existing_proof", "true");
    }

    try {
      await api.post("/kyc", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success("KYC updated successfully");
      fetchKYC();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to submit KYC");
    } finally {
      setKycLoading(false);
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'approved': return 'bg-success text-success-foreground';
      case 'rejected': return 'bg-destructive text-destructive-foreground';
      default: return 'bg-warning text-warning-foreground';
    }
  };

  const isKYCApproved = existingKYC?.status === 'approved';

  return (
    <div className="max-w-2xl mx-auto space-y-6 px-4 py-8">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <User className="h-6 w-6 text-primary" /> Profile
      </h1>

      {/* Personal Info */}
      <div className="bg-card border rounded-lg p-6 space-y-4 shadow-sm">
        <div className="flex items-center gap-4 mb-2">
          {userInfo?.image ? (
            <img
              src={getImageUrl(userInfo.image)}
              alt={userInfo.name}
              className="h-20 w-20 rounded-full object-cover border-2 border-primary/20"
            />
          ) : (
            <div className="h-20 w-20 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-2xl shadow-inner">
              {userInfo?.name?.substring(0, 2).toUpperCase()}
            </div>
          )}
          <div className="flex-1">
            <h2 className="font-semibold text-xl">{userInfo?.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              {existingKYC && (
                <Badge className={`${getStatusBadgeClass(existingKYC.status)} capitalize`}>
                  {existingKYC.status}
                </Badge>
              )}
              <Badge variant="outline" className="capitalize">{userInfo?.role}</Badge>
            </div>
          </div>
        </div>

        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Full Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Phone Number</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required />
            </div>
            <div className="space-y-2">
              <Label>Update Profile Image</Label>
              <Input type="file" onChange={(e) => setImage(e.target.files?.[0] || null)} accept="image/*" />
            </div>
          </div>
          <Button type="submit" size="lg" disabled={loading} className="w-full sm:w-auto">
            <Save className="h-4 w-4 mr-2" /> {loading ? "Updating..." : "Save Changes"}
          </Button>
        </form>
      </div>

      {/* KYC Verification */}
      <div className="bg-card border rounded-lg p-6 space-y-4 shadow-sm">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" /> KYC Verification
        </h2>

        <form onSubmit={handleKYCSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>ID Type</Label>
              <Select onValueChange={setIdType} value={idType} disabled={isKYCApproved}>
                <SelectTrigger>
                  <SelectValue placeholder="Select ID type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aadhar">Aadhaar Card (12 digits)</SelectItem>
                  <SelectItem value="pan">PAN Card (ABCDE1234F)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>ID Number</Label>
              <Input
                placeholder="Enter ID number"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                required
                disabled={isKYCApproved}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>ID Proof {isKYCApproved && "(Verified)"}</Label>
            <div
              className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${isKYCApproved ? 'bg-muted/30 border-muted-foreground/30 cursor-default' : 'cursor-pointer hover:border-primary/50'} ${kycProof ? 'border-primary bg-primary/5' : ''}`}
              onClick={() => !isKYCApproved && fileInputRef.current?.click()}
            >
              {!isKYCApproved && <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />}
              <p className="text-sm text-muted-foreground">
                {kycProof ? kycProof.name : "Click to upload ID proof"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Images only (JPG, PNG)</p>
              {existingKYC && !kycProof && (
                <>
                  <p className="text-xs text-primary mt-2 flex items-center justify-center gap-1">
                    <ShieldCheck className="h-3 w-3" /> Proof already uploaded
                  </p>
                  <img
                    src={getImageUrl(existingKYC.upload_proof)}
                    alt="KYC Proof"
                    className="w-full h-full object-contain"
                  />
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setKycProof(e.target.files?.[0] || null)}
              />
            </div>
          </div>

          {!isKYCApproved && (
            <Button type="submit" size="lg" disabled={kycLoading} className="w-full sm:w-auto">
              <ShieldCheck className="h-4 w-4 mr-2" /> {kycLoading ? "Submitting..." : (existingKYC ? "Update KYC" : "Submit KYC")}
            </Button>
          )}
        </form>
      </div>

      {/* KYC Display Section */}
      {existingKYC && (
        <div className="bg-muted/50 border rounded-lg p-6 space-y-4">
          <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Current KYC Details</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">ID Type</p>
              <p className="font-medium capitalize">{existingKYC.id_type}</p>
            </div>
            <div>
              <p className="text-muted-foreground">ID Number</p>
              <p className="font-medium">{existingKYC.value}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Status</p>
              <p className={`font-bold capitalize ${existingKYC.status === 'approved' ? 'text-success' : existingKYC.status === 'rejected' ? 'text-destructive' : 'text-warning'}`}>
                {existingKYC.status}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Submitted On</p>
              <p className="font-medium">{new Date(existingKYC.createdAt).toLocaleDateString()}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfilePage;
