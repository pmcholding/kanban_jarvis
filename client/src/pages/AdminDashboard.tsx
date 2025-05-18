import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Trash2, Edit, ExternalLink, LogOut } from "lucide-react";

// Tipos para empresas
type Company = {
  id: number;
  name: string;
  description: string;
  webhook_token: string;
  logo_url: string;
  created_at: string;
  updated_at: string;
};

const companySchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  description: z.string().optional(),
  logo_url: z.string().url("URL inválida").optional().or(z.literal("")),
});

type CompanyFormValues = z.infer<typeof companySchema>;

export default function AdminDashboard() {
  const { toast } = useToast();
  const [_, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [adminData, setAdminData] = useState<any>(null);

  // Verificar autenticação
  useEffect(() => {
    const token = localStorage.getItem("adminToken");
    const userData = localStorage.getItem("adminData");
    
    if (!token) {
      navigate("/admin/login");
      return;
    }
    
    if (userData) {
      setAdminData(JSON.parse(userData));
    }
  }, [navigate]);

  // Buscar empresas
  const { data: companies, isLoading } = useQuery({
    queryKey: ["/api/companies"],
    queryFn: async () => {
      const token = localStorage.getItem("adminToken");
      const response = await fetch("/api/companies", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) {
        throw new Error("Falha ao buscar empresas");
      }
      return response.json();
    },
    enabled: !!localStorage.getItem("adminToken"),
  });

  // Form para criação de empresa
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: "",
      description: "",
      logo_url: "",
    },
  });

  // Form para edição de empresa
  const editForm = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: "",
      description: "",
      logo_url: "",
    },
  });

  // Mutation para criar empresa
  const createCompanyMutation = useMutation({
    mutationFn: async (data: CompanyFormValues) => {
      const token = localStorage.getItem("adminToken");
      const response = await fetch("/api/companies", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        throw new Error("Falha ao criar empresa");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setIsCreateDialogOpen(false);
      form.reset();
      toast({
        title: "Empresa criada com sucesso",
        description: "A empresa foi adicionada ao sistema.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao criar empresa",
        description: "Não foi possível criar a empresa. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Mutation para atualizar empresa
  const updateCompanyMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: CompanyFormValues }) => {
      const token = localStorage.getItem("adminToken");
      const response = await fetch(`/api/companies/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        throw new Error("Falha ao atualizar empresa");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setIsEditDialogOpen(false);
      editForm.reset();
      setSelectedCompany(null);
      toast({
        title: "Empresa atualizada com sucesso",
        description: "As informações da empresa foram atualizadas.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao atualizar empresa",
        description: "Não foi possível atualizar a empresa. Tente novamente.",
        variant: "destructive",
      });
    },
  });

  // Mutation para excluir empresa
  const deleteCompanyMutation = useMutation({
    mutationFn: async (id: number) => {
      const token = localStorage.getItem("adminToken");
      const response = await fetch(`/api/companies/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (!response.ok) {
        throw new Error("Falha ao excluir empresa");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({
        title: "Empresa excluída com sucesso",
        description: "A empresa foi removida do sistema.",
      });
    },
    onError: () => {
      toast({
        title: "Erro ao excluir empresa",
        description: "Não foi possível excluir a empresa. Verifique se não existem leads associados.",
        variant: "destructive",
      });
    },
  });

  // Função para fazer logout
  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("adminData");
    navigate("/admin/login");
  };

  // Função para abrir diálogo de edição
  const handleEdit = (company: Company) => {
    setSelectedCompany(company);
    editForm.reset({
      name: company.name,
      description: company.description || "",
      logo_url: company.logo_url || "",
    });
    setIsEditDialogOpen(true);
  };

  // Função para confirmar exclusão
  const handleDelete = (id: number) => {
    if (window.confirm("Tem certeza que deseja excluir esta empresa? Esta ação não pode ser desfeita.")) {
      deleteCompanyMutation.mutate(id);
    }
  };

  // Função para acessar a empresa (como administrador)
  const handleAccessCompany = (companyId: number) => {
    // Armazenar o ID da empresa selecionada
    localStorage.setItem("selectedCompanyId", companyId.toString());
    // Redirecionar para o Kanban da empresa
    navigate(`/?companyId=${companyId}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">Painel Administrativo</h1>
          <div className="flex items-center gap-4">
            {adminData && (
              <div className="text-sm text-gray-700">
                Olá, <span className="font-semibold">{adminData.name || adminData.username}</span>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-2" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="mb-6 flex justify-between items-center">
            <h2 className="text-xl font-semibold text-gray-900">
              Gerenciar Empresas
            </h2>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Nova Empresa
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>Criar Nova Empresa</DialogTitle>
                  <DialogDescription>
                    Adicione uma nova empresa ao sistema. Cada empresa terá seu próprio
                    kanban de leads e webhook.
                  </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit((data) => createCompanyMutation.mutate(data))}>
                    <div className="space-y-4 py-4">
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Nome da Empresa *</FormLabel>
                            <FormControl>
                              <Input placeholder="Nome da empresa" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Descrição</FormLabel>
                            <FormControl>
                              <Textarea 
                                placeholder="Breve descrição da empresa" 
                                {...field} 
                                value={field.value || ""}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="logo_url"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>URL do Logo</FormLabel>
                            <FormControl>
                              <Input 
                                placeholder="https://exemplo.com/logo.png" 
                                {...field} 
                                value={field.value || ""}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <DialogFooter>
                      <Button 
                        type="submit" 
                        disabled={createCompanyMutation.isPending}
                      >
                        {createCompanyMutation.isPending && (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        )}
                        Criar Empresa
                      </Button>
                    </DialogFooter>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
          ) : companies && Array.isArray(companies) && companies.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {companies.map((company: Company) => (
                <Card key={company.id} className="overflow-hidden">
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <CardTitle className="text-lg font-bold">{company.name}</CardTitle>
                      <div className="flex space-x-1">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleEdit(company)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleDelete(company.id)}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                    <CardDescription>
                      {company.description || "Sem descrição"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pb-2">
                    <div className="text-sm border rounded-md p-3 bg-gray-50">
                      <div className="font-medium mb-1">URL do Webhook:</div>
                      <div className="flex items-center text-xs bg-white rounded border p-1.5 break-all">
                        <code>
                          {window.location.origin}/api/webhook/chatwoot?token={company.webhook_token}
                        </code>
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-2">
                    <Button 
                      className="w-full" 
                      variant="outline"
                      onClick={() => handleAccessCompany(company.id)}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Acessar Kanban de Leads
                    </Button>
                  </CardFooter>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 bg-white rounded-lg shadow">
              <h3 className="mt-2 text-lg font-medium text-gray-900">Nenhuma empresa encontrada</h3>
              <p className="mt-1 text-sm text-gray-500">
                Clique no botão "Nova Empresa" para adicionar sua primeira empresa.
              </p>
            </div>
          )}
        </div>
      </main>

      {/* Dialog para edição de empresa */}
      {selectedCompany && (
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Editar Empresa</DialogTitle>
              <DialogDescription>
                Atualize as informações da empresa selecionada.
              </DialogDescription>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit((data) => updateCompanyMutation.mutate({ id: selectedCompany.id, data }))}>
                <div className="space-y-4 py-4">
                  <FormField
                    control={editForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nome da Empresa *</FormLabel>
                        <FormControl>
                          <Input placeholder="Nome da empresa" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Descrição</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Breve descrição da empresa" 
                            {...field} 
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={editForm.control}
                    name="logo_url"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>URL do Logo</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="https://exemplo.com/logo.png" 
                            {...field} 
                            value={field.value || ""}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="text-sm">
                    <Label>Token do Webhook</Label>
                    <div className="text-xs bg-gray-50 rounded border p-2 mt-1 break-all">
                      {selectedCompany.webhook_token}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Este token é usado para identificar a empresa no webhook do Chatwoot.
                    </p>
                  </div>
                </div>
                <DialogFooter>
                  <Button 
                    type="submit" 
                    disabled={updateCompanyMutation.isPending}
                  >
                    {updateCompanyMutation.isPending && (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    )}
                    Salvar Alterações
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}