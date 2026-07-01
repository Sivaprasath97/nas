import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { FileText, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import api from "@/services/api";
import { toast } from "sonner";

const TermsManagement = () => {
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");

  const { data: terms, isLoading } = useQuery({
    queryKey: ['terms-and-conditions'],
    queryFn: async () => {
      const { data } = await api.get("/terms");
      if (data && data.content) {
        setContent(data.content);
      }
      return data;
    }
  });

  const saveMutation = useMutation({
    mutationFn: async (newContent: string) => {
      return await api.post("/terms", { content: newContent });
    },
    onSuccess: () => {
      toast.success("Terms and conditions updated successfully");
      queryClient.invalidateQueries({ queryKey: ['terms-and-conditions'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || "Failed to update terms");
    }
  });

  const handleSave = () => {
    if (!content.trim()) {
      return toast.error("Content cannot be empty");
    }
    saveMutation.mutate(content);
  };

  if (isLoading) return <div className="flex justify-center py-20 text-muted-foreground"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10">
            <FileText className="h-7 w-7 text-primary" />
          </div>
          Terms & Conditions Management
        </h1>
        <p className="text-muted-foreground font-medium">Edit the terms and conditions that users must accept during enrollment.</p>
      </div>

      <div className="bg-card border-2 rounded-[2rem] p-8 space-y-6 shadow-xl shadow-primary/5">
        <div className="space-y-2">
          <Textarea 
            placeholder="Enter terms and conditions here..." 
            className="min-h-[400px] rounded-2xl border-2 bg-muted/20 p-6 font-medium leading-relaxed resize-none focus-visible:ring-primary/20"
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
            {saveMutation.isPending ? "Saving..." : "Save Terms"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TermsManagement;
