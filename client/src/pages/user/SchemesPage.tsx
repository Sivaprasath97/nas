import { useState, useEffect } from "react";
import { Gem, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import api from "@/services/api";

interface Scheme {
  _id: string;
  scheme_name: string;
  scheme_type: string;
  metal_type: string;
}

const SchemesPage = () => {
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSchemes = async () => {
      try {
        const { data } = await api.get("/schemes");
        setSchemes(data);
      } catch (error) {
        console.error("Failed to fetch schemes", error);
      } finally {
        setLoading(false);
      }
    };
    fetchSchemes();
  }, []);

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground">Loading available schemes...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Available Schemes</h1>

      {schemes.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground">No active schemes available at the moment.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schemes.map((s) => (
            <div key={s._id} className="bg-card border rounded-lg p-6 space-y-4 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Gem className={`h-5 w-5 ${s.metal_type.toLowerCase().includes('gold') ? "text-yellow-500" : "text-slate-400"}`} />
                  <Badge variant="outline" className="capitalize">{s.metal_type}</Badge>
                </div>
                <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Active</Badge>
              </div>
              <div>
                <h3 className="font-semibold text-lg">{s.scheme_name}</h3>
                {/* Scheme type and duration removed */}
              </div>
              <Link to={`/user/enroll/${s._id}`}>
                <Button className="w-full">Enroll Now <ArrowRight className="h-4 w-4 ml-2" /></Button>
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SchemesPage;

