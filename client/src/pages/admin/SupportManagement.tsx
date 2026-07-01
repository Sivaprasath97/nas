import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { LifeBuoy, Save, Loader2, Mail, Phone, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import api from "@/services/api";
import { toast } from "sonner";

const SupportManagement = () => {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [content, setContent] = useState("");

  const { data: support, isLoading } = useQuery({
    queryKey: ['support-info'],
    queryFn: async () => {
      const { data } = await api.get("/support");
      if (data) {
        setEmail(data.email || "");
        setPhone(data.phone || "");
        setAddress(data.address || "");
        setContent(data.content || "");
      }
      return data;
    }
  });

  const saveMutation = useMutation({
    mutationFn: async (newData: any) => {
      return await api.post("/support", newData);
    },
    onSuccess: () => {
      toast.success("Support information updated successfully");
      queryClient.invalidateQueries({ queryKey: ['support-info'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update support info");
    }
  });

  const handleSave = () => {
    if (!email || !phone || !address || !content.trim()) {
      return toast.error("Please fill all fields");
    }
    saveMutation.mutate({ email, phone, address, content });
  };

  if (isLoading) return <div className="flex justify-center py-20 text-muted-foreground"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10">
            <LifeBuoy className="h-7 w-7 text-primary" />
          </div>
          Support Management
        </h1>
        <p className="text-muted-foreground font-medium">Manage support contact details and support page content.</p>
      </div>

      <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
              <Mail className="h-3 w-3" /> Support Email
            </Label>
            <Input 
              placeholder="e.g. support@example.com"
              className="h-14 rounded-2xl border-2 bg-muted/20 font-bold"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
              <Phone className="h-3 w-3" /> Support Phone
            </Label>
            <Input 
              placeholder="e.g. +91 9876543210"
              className="h-14 rounded-2xl border-2 bg-muted/20 font-bold"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <MapPin className="h-3 w-3" /> Address
          </Label>
          <Input 
            placeholder="e.g. 123 Main St, City, State"
            className="h-14 rounded-2xl border-2 bg-muted/20 font-bold"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Support Page Content</Label>
          <Textarea 
            placeholder="Enter support details, FAQs, or contact instructions here..." 
            className="min-h-[300px] rounded-2xl border-2 bg-muted/20 p-6 font-medium leading-relaxed resize-none focus-visible:ring-primary/20"
            value={content} 
            onChange={(e) => setContent(e.target.value)} 
          />
        </div>

        <div className="flex justify-end">
          <Button 
            size="lg" 
            className="h-14 px-10 rounded-2xl text-lg font-black shadow-xl shadow-primary/20"
            onClick={handleSave}
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-5 w-5 animate-spin mr-2" />
            ) : (
              <Save className="h-5 w-5 mr-3" />
            )}
            {saveMutation.isPending ? "Saving..." : "Save Support Info"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default SupportManagement;
