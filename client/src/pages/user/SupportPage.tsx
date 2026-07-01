import { useQuery } from "@tanstack/react-query";
import { LifeBuoy, Mail, Phone, MapPin, Loader2, ArrowLeft } from "lucide-react";
import api from "@/services/api";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

const SupportPage = () => {
  const navigate = useNavigate();
  const { data: support, isLoading } = useQuery({
    queryKey: ['support-info-page'],
    queryFn: async () => {
      const { data } = await api.get("/support");
      return data;
    }
  });

  if (isLoading) return <div className="flex justify-center py-20 text-muted-foreground"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-500 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-4xl font-black tracking-tight flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-primary/10">
              <LifeBuoy className="h-8 w-8 text-primary" />
            </div>
            Support Center
          </h1>
          <p className="text-muted-foreground font-medium text-lg italic">We're here to help you with any questions or concerns.</p>
        </div>
        <Button variant="outline" className="rounded-xl h-12 shadow-sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Go Back
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-card border-2 rounded-[2rem] p-8 space-y-8 shadow-xl shadow-primary/5">
            <h2 className="text-xl font-black uppercase tracking-tighter border-b pb-4">Contact Info</h2>
            
            <div className="space-y-6">
              <div className="flex items-start gap-4 group">
                <div className="h-12 w-12 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Mail className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <p className="text-[10px] uppercase font-black tracking-widest text-muted-foreground mb-1">Email Us</p>
                  <p className="font-bold text-lg">{support?.email || 'nas@gmail.com'}</p>
                </div>
              </div>

              <div className="flex items-start gap-4 group">
                <div className="h-12 w-12 rounded-2xl bg-green-500/10 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Phone className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-[10px] uppercase font-black tracking-widest text-muted-foreground mb-1">Call Us</p>
                  <p className="font-bold text-lg">{support?.phone || '7548814113'}</p>
                </div>
              </div>

              <div className="flex items-start gap-4 group">
                <div className="h-12 w-12 rounded-2xl bg-blue-500/10 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <MapPin className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-[10px] uppercase font-black tracking-widest text-muted-foreground mb-1">Visit Us</p>
                  <p className="font-bold text-lg leading-relaxed">{support?.address || 'Coimbatore'}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-primary p-8 rounded-[2rem] text-primary-foreground shadow-2xl shadow-primary/20 relative overflow-hidden">
             <div className="relative z-10 space-y-2">
                <h3 className="text-2xl font-black tracking-tight">Need urgent help?</h3>
                <p className="text-primary-foreground/80 font-medium">Our team is available 24/7 to assist you through phone support.</p>
             </div>
             <div className="absolute -bottom-6 -right-6 opacity-20">
                <LifeBuoy className="h-32 w-32" />
             </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-card border-2 rounded-[2rem] p-8 sm:p-12 shadow-xl shadow-primary/5 min-h-[600px]">
            <h2 className="text-2xl font-black uppercase tracking-tighter mb-8 flex items-center gap-3">
               Help & Support Documentation
            </h2>
            <div className="prose prose-slate max-w-none">
              <div className="text-muted-foreground font-medium leading-[2] whitespace-pre-wrap text-lg">
                {support?.content || 'Loading support documentation...'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SupportPage;
