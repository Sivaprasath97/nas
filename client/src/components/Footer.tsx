import { useQuery } from "@tanstack/react-query";
import { Mail, Phone, MapPin, LifeBuoy } from "lucide-react";
import api from "@/services/api";
import { Link } from "react-router-dom";

const Footer = () => {
  const { data: support } = useQuery({
    queryKey: ['support-info-footer'],
    queryFn: async () => {
      const { data } = await api.get("/support");
      return data;
    }
  });

  const year = new Date().getFullYear();

  return (
    <footer className="w-full bg-sidebar border-t border-sidebar-border text-sidebar-foreground/70 py-3 mt-auto relative overflow-hidden group">
      <div className="max-w-7xl mx-auto px-6 flex flex-col lg:flex-row justify-between items-center gap-4">
        <div className="flex flex-col md:flex-row items-center gap-x-8 gap-y-2 w-full lg:w-auto">
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-sidebar-primary" />
            <h3 className="font-bold text-xs uppercase text-sidebar-foreground whitespace-nowrap">Support:</h3>
          </div>
          <div className="flex flex-wrap justify-center md:justify-start gap-x-6 gap-y-2">
            <div className="flex items-center gap-2 text-[11px] font-medium hover:text-sidebar-foreground transition-colors group/item">
              <Mail className="h-3.5 w-3.5 opacity-50" />
              <span>{support?.email || 'nas@gmail.com'}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium hover:text-sidebar-foreground transition-colors group/item">
              <Phone className="h-3.5 w-3.5 opacity-50" />
              <span>{support?.phone || '7548814113'}</span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium hover:text-sidebar-foreground transition-colors group/item">
              <MapPin className="h-3.5 w-3.5 opacity-50" />
              <span className="truncate max-w-[150px]">{support?.address || 'Coimbatore'}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-4 text-[10px] font-black uppercase tracking-widest text-sidebar-foreground/50">
            <Link to="/user/support" className="hover:text-sidebar-primary transition-colors">Support</Link>
            <Link to="/admin/terms" className="hover:text-sidebar-primary transition-colors">Terms</Link>
          </div>
          <p className="text-[10px] font-bold text-sidebar-foreground/30 border-l border-sidebar-border/30 pl-6 hidden md:block">
            &copy; {year} NAS JEWELLERS
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
