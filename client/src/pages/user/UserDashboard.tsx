import { Gem, CreditCard, Clock, Loader2, ArrowRight, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import api from "@/services/api";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";

const UserDashboard = () => {
  const { userInfo } = useAuth();

  const { data: dashboardData, isLoading: loading } = useQuery({
    queryKey: ['user-dashboard', userInfo?._id],
    queryFn: async () => {
      const [enrollRes, schemesRes] = await Promise.all([
        api.get("/enrollments/my"),
        api.get("/schemes")
      ]);
      return {
        enrollments: enrollRes.data,
        schemes: schemesRes.data
      };
    },
    enabled: !!userInfo?._id
  });

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  const enrollments = dashboardData?.enrollments || [];
  const schemes = dashboardData?.schemes || [];

  const activeCount = enrollments.filter((e: any) => e.status === 'active').length;
  const completedCount = enrollments.filter((e: any) => e.status === 'completed').length;

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4 sm:p-6">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Gem className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-muted-foreground">Active Chits</p>
              <p className="text-2xl font-bold">{activeCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4 sm:p-6">
            <div className="h-10 w-10 rounded-lg bg-secondary/10 flex items-center justify-center">
              <CreditCard className="h-5 w-5 text-secondary" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-muted-foreground">Enrolled Chits</p>
              <p className="text-2xl font-bold">{enrollments.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4 sm:p-6">
            <div className="h-10 w-10 rounded-lg bg-destructive/10 flex items-center justify-center">
              <Clock className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <p className="text-xs sm:text-sm text-muted-foreground">Completed</p>
              <p className="text-2xl font-bold">{completedCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Available Schemes */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <LayoutGrid className="h-5 w-5 text-primary" /> Available Schemes
          </h2>
          <Link to="/user/schemes">
            <Button variant="ghost" size="sm" className="text-primary hover:text-primary/80">View All <ArrowRight className="h-4 w-4 ml-1" /></Button>
          </Link>
        </div>

        {schemes.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">No active schemes available.</CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {schemes.slice(0, 3).map((s: any) => (
              <Card key={s._id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <Gem className={`h-5 w-5 ${s.metal_type.toLowerCase().includes('gold') ? "text-yellow-500" : "text-slate-400"}`} />
                      <Badge variant="outline" className="capitalize text-[10px]">{s.metal_type}</Badge>
                    </div>
                    <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px]">ACTIVE</Badge>
                  </div>
                  <div>
                    <h3 className="font-bold text-base line-clamp-1">{s.scheme_name}</h3>
                    {/* Scheme type and duration removed */}
                  </div>
                  <Link to={`/user/enroll/${s._id}`}>
                    <Button className="w-full text-xs h-9 bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20">Enroll Now <ArrowRight className="h-3.5 w-3.5 ml-2" /></Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* My Enrolled Chits */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base sm:text-lg">My Enrolled Chits</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {enrollments.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">No enrollments yet. <Link to="/user/schemes" className="text-primary underline">Browse schemes</Link></div>
          ) : (
            enrollments.map((chit: any) => (
              <div key={chit._id} className="border rounded-lg p-4 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm sm:text-base">{chit.scheme_id?.scheme_name}</h3>
                    <div className="flex items-center gap-2 mt-1">
                      {/* Scheme type removed */}
                      <Badge className={`${chit.status === 'completed' ? 'bg-success' : 'bg-primary'} text-white text-xs uppercase`}>{chit.status}</Badge>
                    </div>
                  </div>
                  <Link to={`/user/chits/${chit._id}`}>
                    <Button size="sm" className="w-full sm:w-auto">View Details</Button>
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Monthly Amount</p>
                    <p className="font-medium">₹{chit.initial_deposit_amount}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Metal Type</p>
                    <p className="font-medium">{chit.scheme_id?.metal_type}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Enrollment Date</p>
                    <p className="font-medium">{new Date(chit.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default UserDashboard;
