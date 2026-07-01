import { useState, useEffect } from "react";
import { Settings, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import api from "@/services/api";
import { toast } from "sonner";
import { useSettings } from "@/context/SettingsContext";

const AppSettings = () => {
  const { settings: globalSettings, refreshSettings } = useSettings();
  const [appName, setAppName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [excuseLimit, setExcuseLimit] = useState<number>(3);
  const [workingTimeFrom, setWorkingTimeFrom] = useState("09:00");
  const [workingTimeTo, setWorkingTimeTo] = useState("18:00");
  const [day, setDay] = useState<number>(1);
  const [lastUpdated, setLastUpdated] = useState<any>(null);
  const [schemes, setSchemes] = useState<any[]>([]);
  const [minAmounts, setMinAmounts] = useState<{[key: string]: number}>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchSettings = async () => {
    try {
      const { data } = await api.get("/settings");
      if (data) {
        setAppName(data.app_name || "");
        setEmail(data.email || "");
        setPhone(data.phone || "");
        setAddress(data.address || "");
        setExcuseLimit(data.excuse_limit || 3);
        setWorkingTimeFrom(data.working_time_from || "09:00");
        setWorkingTimeTo(data.working_time_to || "18:00");
        setDay(data.day || 1);
        setLastUpdated(data);
        
        const amounts: {[key: string]: number} = {};
        if (data.scheme_min_amounts) {
          data.scheme_min_amounts.forEach((item: any) => {
            amounts[item.scheme_id] = item.min_amount;
          });
        }
        setMinAmounts(amounts);
      }
    } catch (error) {
      console.error("Failed to fetch settings", error);
    }
  };

  const fetchSchemes = async () => {
    try {
      const { data } = await api.get("/schemes");
      setSchemes(data);
    } catch (error) {
      console.error("Failed to fetch schemes", error);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchSettings(), fetchSchemes()]);
      setLoading(false);
    };
    init();
  }, []);

  const handleSave = async () => {
    if (!appName || !email || !phone) {
      return toast.error("App Name, Email, and Phone are required");
    }
    setSaving(true);
    try {
      const scheme_min_amounts = Object.keys(minAmounts).map(id => ({
        scheme_id: id,
        min_amount: minAmounts[id]
      }));

      await api.post("/settings", { 
        app_name: appName, 
        email, 
        phone, 
        address, 
        due_date: null, 
        excuse_limit: excuseLimit,
        scheme_min_amounts,
        working_time_from: workingTimeFrom,
        working_time_to: workingTimeTo,
        day
      });
      toast.success("Settings saved successfully");
      refreshSettings(); // Update global context (sidebar + title)
      await fetchSettings();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const updateMinAmount = (schemeId: string, amount: string) => {
    setMinAmounts(prev => ({
      ...prev,
      [schemeId]: Number(amount)
    }));
  };

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  return (
    <div className="space-y-8 max-w-4xl animate-in fade-in duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10">
            <Settings className="h-7 w-7 text-primary" />
          </div>
          Application Settings
        </h1>
        <p className="text-muted-foreground font-medium">Configure the core application details. The App Name will be used in the sidebar and browser title.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* General Settings */}
        <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
          <h2 className="text-xl font-extrabold flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-primary"></span>
            General Settings
          </h2>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Application Name</Label>
              <Input
                placeholder="e.g. JewelSave"
                className="h-14 rounded-2xl border-2 bg-muted/20 font-bold text-lg"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Support Email</Label>
              <Input
                type="email"
                placeholder="e.g. support@jewelsave.com"
                className="h-14 rounded-2xl border-2 bg-muted/20 font-bold"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Support Phone</Label>
              <Input
                placeholder="e.g. +91 1234567890"
                className="h-14 rounded-2xl border-2 bg-muted/20 font-bold"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Address</Label>
              <Textarea
                placeholder="Enter business address..."
                className="rounded-2xl border-2 bg-muted/20 font-medium min-h-[100px]"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
            <div className="space-y-2 p-4 bg-primary/5 rounded-2xl border border-primary/10">
              <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Excuse Limit</Label>
              <Input
                type="number"
                min="0"
                placeholder="e.g. 3"
                className="h-14 rounded-2xl border-2 bg-background font-bold"
                value={excuseLimit}
                onChange={(e) => setExcuseLimit(Number(e.target.value))}
              />
            </div>

            {/* Working Timings */}
            <div className="space-y-4 p-6 bg-amber-50/50 rounded-[2rem] border-2 border-amber-200/50">
              <h3 className="text-sm font-black uppercase tracking-widest text-amber-700 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse"></span>
                Working Timings
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase text-muted-foreground">Time From</Label>
                  <Input
                    type="time"
                    className="h-12 rounded-xl border-2 bg-background font-bold"
                    value={workingTimeFrom}
                    onChange={(e) => setWorkingTimeFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase text-muted-foreground">Time To</Label>
                  <Input
                    type="time"
                    className="h-12 rounded-xl border-2 bg-background font-bold"
                    value={workingTimeTo}
                    onChange={(e) => setWorkingTimeTo(e.target.value)}
                  />
                </div>
              </div>
              <p className="text-[10px] text-amber-600/80 font-medium italic">* This will be used to schedule operation working hours.</p>
            </div>

            {/* Day Setting */}
            <div className="space-y-2 p-4 bg-blue-50/50 rounded-2xl border-2 border-blue-200/50">
              <Label className="text-xs font-black uppercase tracking-widest text-blue-700 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-blue-500"></span>
                Billing Day / Cycle
              </Label>
              <Input
                type="number"
                min="1"
                placeholder="e.g. 1"
                className="h-14 rounded-2xl border-2 bg-background font-bold text-lg"
                value={day}
                onChange={(e) => setDay(Number(e.target.value))}
              />
              <p className="text-[10px] text-blue-600/80 font-medium italic">* Set the specific day number for calculations or billing.</p>
            </div>
          </div>
        </div>

        {/* Scheme Minimum Amounts */}
        <div className="space-y-8">
          <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
            <h2 className="text-xl font-extrabold flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-emerald-500"></span>
              Scheme Minimum Amounts
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {schemes.map((scheme) => (
                <div key={scheme._id} className="space-y-2 p-4 bg-muted/20 rounded-2xl border-2 group hover:border-emerald-500/30 transition-colors">
                  <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground line-clamp-1 group-hover:text-emerald-600 transition-colors">{scheme.scheme_name}</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground font-bold">₹</span>
                    <Input 
                      type="number" 
                      placeholder="Min Amount"
                      className="h-10 rounded-xl bg-background font-bold focus-visible:ring-emerald-500/20"
                      value={minAmounts[scheme._id] || ""}
                      onChange={(e) => updateMinAmount(scheme._id, e.target.value)}
                    />
                  </div>
                </div>
              ))}
              {schemes.length === 0 && (
                <p className="text-sm text-muted-foreground italic text-center py-4">No schemes found to configure.</p>
              )}
            </div>
          </div>

          {/* Last Updated */}
          {lastUpdated && (
            <div className="p-5 bg-muted/30 border-2 rounded-2xl flex flex-col gap-3 text-sm">
              <span className="text-muted-foreground font-bold">Last Updated:</span>
              <span className="font-extrabold">{new Date(lastUpdated.updatedAt).toLocaleString('en-IN')}</span>
              {lastUpdated.user_id?.name && (
                <span className="text-muted-foreground font-bold">By: <span className="text-foreground font-extrabold">{lastUpdated.user_id.name}</span></span>
              )}
            </div>
          )}
        </div>
      </div>

      <Button
        size="lg"
        className="h-16 px-12 rounded-2xl text-lg font-black shadow-2xl shadow-primary/20"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? <Loader2 className="h-5 w-5 animate-spin mr-3" /> : <Save className="h-5 w-5 mr-3" />}
        {saving ? "Saving..." : "Save Settings"}
      </Button>
    </div>
  );
};

export default AppSettings;
