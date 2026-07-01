import { Users, ShieldCheck, AlertCircle, HandCoins, TrendingUp, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const stats = [
  { label: "Total Members", value: "1,248", icon: Users, color: "text-primary" },
  { label: "Pending KYC", value: "23", icon: ShieldCheck, color: "text-warning" },
  { label: "Pending Payments", value: "56", icon: AlertCircle, color: "text-destructive" },
  { label: "Claims", value: "12", icon: HandCoins, color: "text-success" },
];

const StaffDashboard = () => (
  <div className="space-y-6">
    <h1 className="text-xl sm:text-2xl font-bold">Staff Dashboard</h1>

    {/* Stats */}
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {stats.map((s) => (
        <Card key={s.label}>
          <CardContent className="flex items-center gap-3 p-4 sm:p-6">
            <div className={`h-10 w-10 sm:h-12 sm:w-12 rounded-lg bg-muted flex items-center justify-center ${s.color}`}>
              <s.icon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-muted-foreground">{s.label}</p>
              <p className="text-lg sm:text-2xl font-bold">{s.value}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>

    {/* Live Rate Update */}
    <Card>
      <CardHeader>
        <CardTitle className="text-base sm:text-lg flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-secondary" /> Live Rate Update
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Gold Rate (per gram)</Label>
            <Input type="number" placeholder="9500" />
          </div>
          <div className="space-y-2">
            <Label>Silver Rate (per gram)</Label>
            <Input type="number" placeholder="300" />
          </div>
        </div>
        <Button className="mt-4 w-full sm:w-auto">
          <Save className="h-4 w-4 mr-2" /> Save Rates
        </Button>
      </CardContent>
    </Card>
  </div>
);

export default StaffDashboard;
