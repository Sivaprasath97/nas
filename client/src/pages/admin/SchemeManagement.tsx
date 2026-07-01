import { useState } from "react";
import { Gem, Plus, Edit, Trash2, Settings2, Loader2, ChevronRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import api from "@/services/api";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

interface Scheme {
  _id: string;
  scheme_name: string;
  scheme_type: string;
  metal_type: string;
  createdAt: string;
}

interface SchemeType {
  _id: string;
  name: string;
}

const SchemeManagement = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [typeDialogOpen, setTypeDialogOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState<Scheme | null>(null);
  const [editingType, setEditingType] = useState<SchemeType | null>(null);

  // Form states for Scheme
  const [schemeName, setSchemeName] = useState("");
  const [selectedSchemeType, setSelectedSchemeType] = useState("");
  const [metalType, setMetalType] = useState("");

  // Form state for Scheme Type
  const [typeName, setTypeName] = useState("");

  // Queries
  const { data: mainData, isLoading: loading } = useQuery({
    queryKey: ['schemes-data'],
    queryFn: async () => {
      const [schemesRes, typesRes, enrollmentsRes] = await Promise.all([
        api.get("/schemes"),
        api.get("/scheme-types"),
        api.get("/enrollments/all")
      ]);
      return {
        schemes: schemesRes.data as Scheme[],
        schemeTypes: typesRes.data as SchemeType[],
        allEnrollments: enrollmentsRes.data
      };
    }
  });

  const schemes = mainData?.schemes || [];
  const schemeTypes = mainData?.schemeTypes || [];
  const allEnrollments = mainData?.allEnrollments || [];

  // Mutations
  const schemeMutation = useMutation({
    mutationFn: async (payload: any) => {
      if (editingScheme) return api.put(`/schemes/${editingScheme._id}`, payload);
      return api.post("/schemes", payload);
    },
    onSuccess: () => {
      toast.success(editingScheme ? "Scheme updated" : "Scheme created");
      setOpen(false);
      resetSchemeForm();
      queryClient.invalidateQueries({ queryKey: ['schemes-data'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Operation failed")
  });

  const deleteSchemeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/schemes/${id}`),
    onSuccess: () => {
      toast.success("Scheme deleted");
      queryClient.invalidateQueries({ queryKey: ['schemes-data'] });
    },
    onError: () => toast.error("Failed to delete scheme")
  });

  const typeMutation = useMutation({
    mutationFn: async (payload: any) => {
      if (editingType) return api.put(`/scheme-types/${editingType._id}`, payload);
      return api.post("/scheme-types", payload);
    },
    onSuccess: () => {
      toast.success(editingType ? "Type updated" : "Type created");
      setTypeName("");
      setEditingType(null);
      queryClient.invalidateQueries({ queryKey: ['schemes-data'] });
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Operation failed")
  });

  const deleteTypeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/scheme-types/${id}`),
    onSuccess: () => {
      toast.success("Type deleted");
      queryClient.invalidateQueries({ queryKey: ['schemes-data'] });
    },
    onError: () => toast.error("Failed to delete type")
  });

  const handleCreateOrUpdateScheme = () => {
    if (!schemeName || !selectedSchemeType || !metalType) return toast.error("Please fill all fields");
    schemeMutation.mutate({ scheme_name: schemeName, scheme_type: selectedSchemeType, metal_type: metalType });
  };

  const handleCreateOrUpdateType = () => {
    if (!typeName) return toast.error("Please enter type name");
    typeMutation.mutate({ name: typeName });
  };

  const resetSchemeForm = () => {
    setSchemeName("");
    setSelectedSchemeType("");
    setMetalType("");
    setEditingScheme(null);
  };

  const openEditScheme = (scheme: Scheme, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingScheme(scheme);
    setSchemeName(scheme.scheme_name);
    setSelectedSchemeType(scheme.scheme_type);
    setMetalType(scheme.metal_type);
    setOpen(true);
  };

  const goldCount = schemes.filter(s => s.metal_type.toLowerCase().includes('gold')).length;
  const silverCount = schemes.filter(s => s.metal_type.toLowerCase().includes('silver')).length;

  if (loading) return <div className="flex justify-center py-20 text-muted-foreground"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-bold">Scheme Management</h1>
        <div className="flex gap-2">
          <Dialog open={typeDialogOpen} onOpenChange={setTypeDialogOpen}>
            <DialogTrigger asChild><Button variant="outline"><Settings2 className="h-4 w-4 mr-2" /> Types</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Types Management</DialogTitle></DialogHeader>
              <div className="space-y-4 py-4">
                <div className="flex gap-2">
                  <Input placeholder="Type Name" value={typeName} onChange={(e) => setTypeName(e.target.value)} />
                  <Button onClick={handleCreateOrUpdateType}>{editingType ? "Update" : "Add"}</Button>
                </div>
                <div className="border rounded-lg divide-y">
                  {schemeTypes.map(type => (
                    <div key={type._id} className="flex items-center justify-between p-3">
                      <span>{type.name}</span>
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditingType(type); setTypeName(type.name); }}><Edit className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => {
                          if (window.confirm("Are you sure you want to delete this type?")) {
                            deleteTypeMutation.mutate(type._id);
                          }
                        }}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={open} onOpenChange={(val) => { setOpen(val); if (!val) resetSchemeForm(); }}>
            <DialogTrigger asChild><Button><Plus className="h-4 w-4 mr-2" /> Create Scheme</Button></DialogTrigger>
            <DialogContent className="max-w-[95vw] sm:max-w-lg">
              <DialogHeader><DialogTitle>{editingScheme ? "Edit Scheme" : "Create New Scheme"}</DialogTitle></DialogHeader>
              <div className="space-y-4 py-2">
                <div className="space-y-2"><Label>Name</Label><Input value={schemeName} onChange={(e) => setSchemeName(e.target.value)} /></div>
                <div className="space-y-2"><Label>Type</Label>
                  <Select value={selectedSchemeType} onValueChange={setSelectedSchemeType}>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>{schemeTypes.map(type => (<SelectItem key={type._id} value={type.name}>{type.name}</SelectItem>))}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2"><Label>Metal</Label>
                  <Select value={metalType} onValueChange={setMetalType}>
                    <SelectTrigger><SelectValue placeholder="Select metal" /></SelectTrigger>
                    <SelectContent><SelectItem value="gold">Gold</SelectItem><SelectItem value="silver">Silver</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter><Button onClick={handleCreateOrUpdateScheme} disabled={schemeMutation.isPending}>{schemeMutation.isPending ? "Saving..." : "Initialize Scheme"}</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-card border rounded-2xl p-6 flex items-center gap-4"><div className="h-12 w-12 rounded-lg bg-yellow-500/20 flex items-center justify-center text-yellow-600"><Gem className="h-6 w-6" /></div><div><p className="text-sm text-muted-foreground">Gold Schemes</p><p className="text-2xl font-bold">{goldCount}</p></div></div>
        <div className="bg-card border rounded-2xl p-6 flex items-center gap-4"><div className="h-12 w-12 rounded-lg bg-slate-500/20 flex items-center justify-center text-slate-600"><Gem className="h-6 w-6" /></div><div><p className="text-sm text-muted-foreground">Silver Schemes</p><p className="text-2xl font-bold">{silverCount}</p></div></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {schemes.map((s) => {
          const userCount = allEnrollments.filter((e: any) => e.scheme_id?._id === s._id).length;
          return (
            <div key={s._id} className="bg-card border-2 rounded-[2rem] p-6 shadow-lg shadow-black/5 hover:border-primary/40 transition-all group relative cursor-pointer" onClick={() => navigate(`/admin/schemes/${s._id}`)}>
              <div className="flex justify-between items-start mb-6"><div className={`p-4 rounded-3xl ${s.metal_type === 'gold' ? 'bg-yellow-500/10 text-yellow-600' : 'bg-slate-500/10 text-slate-600'}`}><Gem className="h-8 w-8" /></div><div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity"><Button size="icon" variant="ghost" className="h-10 w-10 bg-muted/50" onClick={(e) => openEditScheme(s, e)}><Edit className="h-4 w-4" /></Button><Button size="icon" variant="ghost" className="h-10 w-10 bg-muted/50 text-destructive" onClick={(e) => { 
                e.stopPropagation(); 
                if (window.confirm("Are you sure you want to delete this scheme? This will affect all enrolled members!")) {
                  deleteSchemeMutation.mutate(s._id); 
                }
              }}><Trash2 className="h-4 w-4" /></Button></div></div>
              <div className="space-y-4"><div><h3 className="text-2xl font-black tracking-tight">{s.scheme_name}</h3><div className="flex items-center gap-2 mt-2"><Badge variant="outline" className={`capitalize rounded-full px-3 text-[10px] font-black tracking-widest ${s.metal_type === 'gold' ? 'border-yellow-500/50 text-yellow-600' : 'border-slate-400/50 text-slate-600'}`}>{s.metal_type}</Badge></div></div>
              <div className="pt-6 border-t flex items-center justify-between"><div className="flex items-center gap-2 text-muted-foreground font-bold text-sm"><Users className="h-4 w-4" /><span>{userCount} Members</span></div><div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center text-white shadow-lg shadow-primary/20 transition-transform group-hover:translate-x-1"><ChevronRight className="h-5 w-5" /></div></div></div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SchemeManagement;
