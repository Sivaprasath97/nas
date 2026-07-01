import { useState, useEffect } from "react";
import { Settings, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import api from "@/services/api";
import { toast } from "sonner";

const ChargesConfig = () => {
  const [goldMakingCharge, setGoldMakingCharge] = useState("");
  const [goldWastagePercent, setGoldWastagePercent] = useState("");
  const [goldGstPercent, setGoldGstPercent] = useState("");
  const [goldAdditionalCharges, setGoldAdditionalCharges] = useState("");
  const [goldRateLock, setGoldRateLock] = useState(false);

  const [silverMakingCharge, setSilverMakingCharge] = useState("");
  const [silverWastagePercent, setSilverWastagePercent] = useState("");
  const [silverGstPercent, setSilverGstPercent] = useState("");
  const [silverAdditionalCharges, setSilverAdditionalCharges] = useState("");
  const [silverRateLock, setSilverRateLock] = useState(false);

  const [lastUpdated, setLastUpdated] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchCharges = async () => {
    try {
      const { data } = await api.get("/charges");
      if (data) {
        setGoldMakingCharge(data.gold_making_charge?.toString() || "");
        setGoldWastagePercent(data.gold_wastage_percent?.toString() || "");
        setGoldGstPercent(data.gold_gst_percent?.toString() || "");
        setGoldAdditionalCharges(data.gold_additional_charges?.toString() || "");
        setGoldRateLock(data.gold_rate_lock || false);
        setSilverMakingCharge(data.silver_making_charge?.toString() || "");
        setSilverWastagePercent(data.silver_wastage_percent?.toString() || "");
        setSilverGstPercent(data.silver_gst_percent?.toString() || "");
        setSilverAdditionalCharges(data.silver_additional_charges?.toString() || "");
        setSilverRateLock(data.silver_rate_lock || false);
        setLastUpdated(data);
      }
    } catch (error) {
      console.error("Failed to fetch charges", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCharges();
  }, []);

  const handleSave = async () => {
    if (!goldMakingCharge || !goldWastagePercent || !goldGstPercent || !silverMakingCharge || !silverWastagePercent || !silverGstPercent) {
      return toast.error("Please fill all required charge fields");
    }
    setSaving(true);
    try {
      await api.post("/charges", {
        gold_making_charge: Number(goldMakingCharge),
        gold_wastage_percent: Number(goldWastagePercent),
        gold_gst_percent: Number(goldGstPercent),
        gold_additional_charges: Number(goldAdditionalCharges || 0),
        gold_rate_lock: goldRateLock,
        silver_making_charge: Number(silverMakingCharge),
        silver_wastage_percent: Number(silverWastagePercent),
        silver_gst_percent: Number(silverGstPercent),
        silver_additional_charges: Number(silverAdditionalCharges || 0),
        silver_rate_lock: silverRateLock,
      });
      toast.success("Charges configuration saved successfully");
      fetchCharges();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to save charges");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground">Loading charges...</div>;

  return (
    <div className="space-y-8 max-w-4xl animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10">
            <Settings className="h-7 w-7 text-primary" />
          </div>
          Gold & Silver Charges Configuration
        </h1>
        <p className="text-muted-foreground font-medium">Configure making charges, wastage, GST, and other fees for gold and silver.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Gold Charges */}
        <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-yellow-500"></span>
            Gold Charges
          </h2>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Making Charge (%)</Label>
              <Input type="number" placeholder="e.g. 8" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={goldMakingCharge} onChange={(e) => setGoldMakingCharge(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Wastage Percentage (%)</Label>
              <Input type="number" placeholder="e.g. 3" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={goldWastagePercent} onChange={(e) => setGoldWastagePercent(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">GST Percentage (%)</Label>
              <Input type="number" placeholder="e.g. 3" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={goldGstPercent} onChange={(e) => setGoldGstPercent(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Additional Charges (₹)</Label>
              <Input type="number" placeholder="e.g. 500" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={goldAdditionalCharges} onChange={(e) => setGoldAdditionalCharges(e.target.value)} />
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-2xl border-2">
              <Label className="text-sm font-bold">Rate Lock</Label>
              <Switch checked={goldRateLock} onCheckedChange={setGoldRateLock} />
            </div>
          </div>
        </div>

        {/* Silver Charges */}
        <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-gray-400"></span>
            Silver Charges
          </h2>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Making Charge (%)</Label>
              <Input type="number" placeholder="e.g. 10" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={silverMakingCharge} onChange={(e) => setSilverMakingCharge(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Wastage Percentage (%)</Label>
              <Input type="number" placeholder="e.g. 5" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={silverWastagePercent} onChange={(e) => setSilverWastagePercent(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">GST Percentage (%)</Label>
              <Input type="number" placeholder="e.g. 3" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={silverGstPercent} onChange={(e) => setSilverGstPercent(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Additional Charges (₹)</Label>
              <Input type="number" placeholder="e.g. 200" className="h-14 rounded-2xl border-2 bg-muted/20 font-bold" value={silverAdditionalCharges} onChange={(e) => setSilverAdditionalCharges(e.target.value)} />
            </div>
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-2xl border-2">
              <Label className="text-sm font-bold">Rate Lock</Label>
              <Switch checked={silverRateLock} onCheckedChange={setSilverRateLock} />
            </div>
          </div>
        </div>
      </div>

      {/* Last Updated Info */}
      {lastUpdated && (
        <div className="p-5 bg-muted/30 border-2 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-3 text-sm">
          <span className="text-muted-foreground font-bold">Last Updated:</span>
          <span className="font-extrabold">{new Date(lastUpdated.updatedAt).toLocaleString('en-IN')}</span>
          {lastUpdated.user_id?.name && (
            <>
              <span className="text-muted-foreground hidden sm:inline">·</span>
              <span className="text-muted-foreground font-bold">By: <span className="text-foreground font-extrabold">{lastUpdated.user_id.name}</span></span>
            </>
          )}
        </div>
      )}

      <Button 
        size="lg" 
        className="h-16 px-12 rounded-2xl text-lg font-black shadow-2xl shadow-primary/20"
        onClick={handleSave}
        disabled={saving}
      >
        <Save className="h-5 w-5 mr-3" /> {saving ? "Saving..." : "Save Configuration"}
      </Button>
    </div>
  );
};

export default ChargesConfig;
