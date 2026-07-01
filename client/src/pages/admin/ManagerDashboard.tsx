import { LayoutDashboard } from "lucide-react";

const ManagerDashboard = () => (
  <div className="space-y-6">
    <h1 className="text-2xl font-bold flex items-center gap-2">
      <LayoutDashboard className="h-6 w-6 text-secondary" /> Manager Dashboard
    </h1>
    <div className="bg-card border rounded-lg p-12 text-center">
      <p className="text-muted-foreground text-lg">Manager Dashboard — Coming Soon</p>
      <p className="text-sm text-muted-foreground mt-2">This page is a placeholder for future manager-specific features.</p>
    </div>
  </div>
);

export default ManagerDashboard;
