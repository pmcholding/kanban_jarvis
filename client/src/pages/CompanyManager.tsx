import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useToast } from "../hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, Edit, Trash2, RefreshCw } from "lucide-react";
import { apiRequest } from "../lib/queryClient";
import { useAuth } from "../hooks/useAuth";
import { Redirect } from "wouter";

// Definir esquema para validação do formulário
const companyFormSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(100),
});

type CompanyFormValues = z.infer<typeof companyFormSchema>;

type Company = {
  id: number;
  name: string;
  webhook_token: string;
  created_at: string;
  updated_at: string;
  webhook_url: string;
  access_url: string;
};

export default function CompanyManager() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [companyToDelete, setCompanyToDelete] = useState<Company | null>(null);

  // Verificar se o usuário é admin
  const isAdmin = user?.account_id === 1;

  // Redirecionar se não for admin
  if (!isLoading && (!isAuthenticated || !isAdmin)) {
    return <Redirect to="/" />;
  }

  // Buscar a lista de empresas
  const { data: companies = [], isLoading: isLoadingCompanies } = useQuery({
    queryKey: ["/api/companies"],
    queryFn: async () => {
      const response = await fetch("/api/companies");
      if (!response.ok) {
        throw new Error("Falha ao carregar empresas");
      }
      return response.json();
    },
    enabled: isAuthenticated && isAdmin,
  });

  // Formulário para adicionar/editar empresa
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: {
      name: "",
    },
  });

  // Função para resetar o formulário
  const resetForm = () => {
    form.reset({
      name: "",
    });
    setEditingCompany(null);
  };

  // Função para abrir o modal de edição
  const handleEdit = (company: Company) => {
    setEditingCompany(company);
    form.reset({
      name: company.name,
    });
    setIsDialogOpen(true);
  };

  // Função para abrir o modal de exclusão
  const handleDelete = (company: Company) => {
    setCompanyToDelete(company);
    setDeleteDialogOpen(true);
  };

  // Função para copiar URL para a área de transferência
  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text).then(
      () => {
        toast({
          title: "Copiado!",
          description: `${type} copiado para a área de transferência`,
        });
      },
      (err) => {
        toast({
          title: "Erro ao copiar",
          description: "Não foi possível copiar o conteúdo",
          variant: "destructive",
        });
      }
    );
  };

  // Mutation para criar empresa
  const createCompanyMutation = useMutation({
    mutationFn: async (data: CompanyFormValues) => {
      return await apiRequest("POST", "/api/companies", data);
    },
    onSuccess: () => {
      toast({
        title: "Empresa criada!",
        description: "A empresa foi criada com sucesso",
      });
      resetForm();
      setIsDialogOpen(false);
      // Invalidar a query para recarregar os dados
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao criar empresa",
        description: error.message || "Ocorreu um erro ao criar a empresa",
        variant: "destructive",
      });
    },
  });

  // Mutation para atualizar empresa
  const updateCompanyMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: CompanyFormValues }) => {
      return await apiRequest("PATCH", `/api/companies/${id}`, data);
    },
    onSuccess: () => {
      toast({
        title: "Empresa atualizada!",
        description: "A empresa foi atualizada com sucesso",
      });
      resetForm();
      setIsDialogOpen(false);
      // Invalidar a query para recarregar os dados
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao atualizar empresa",
        description: error.message || "Ocorreu um erro ao atualizar a empresa",
        variant: "destructive",
      });
    },
  });

  // Mutation para excluir empresa
  const deleteCompanyMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest("DELETE", `/api/companies/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Empresa excluída!",
        description: "A empresa foi excluída com sucesso",
      });
      setDeleteDialogOpen(false);
      setCompanyToDelete(null);
      // Invalidar a query para recarregar os dados
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao excluir empresa",
        description: error.message || "Ocorreu um erro ao excluir a empresa",
        variant: "destructive",
      });
    },
  });

  // Handler para submissão do formulário
  const onSubmit = (data: CompanyFormValues) => {
    if (editingCompany) {
      updateCompanyMutation.mutate({ id: editingCompany.id, data });
    } else {
      createCompanyMutation.mutate(data);
    }
  };

  // Se ainda estiver carregando, mostrar indicador
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <RefreshCw className="animate-spin h-8 w-8" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Gerenciamento de Empresas</h1>
        <Button onClick={() => setIsDialogOpen(true)}>Nova Empresa</Button>
      </div>

      {isLoadingCompanies ? (
        <div className="flex justify-center p-8">
          <RefreshCw className="animate-spin h-6 w-6" />
        </div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>URL do Webhook</TableHead>
                <TableHead>URL de Acesso</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {companies.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6">
                    Nenhuma empresa cadastrada
                  </TableCell>
                </TableRow>
              ) : (
                companies.map((company: Company) => (
                  <TableRow key={company.id}>
                    <TableCell>{company.id}</TableCell>
                    <TableCell className="font-medium">{company.name}</TableCell>
                    <TableCell className="flex items-center gap-2">
                      <span className="text-sm truncate max-w-[180px]">{company.webhook_url}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => copyToClipboard(company.webhook_url, "URL do Webhook")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </TableCell>
                    <TableCell className="flex items-center gap-2">
                      <span className="text-sm truncate max-w-[180px]">{company.access_url}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => copyToClipboard(company.access_url, "URL de Acesso")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </TableCell>
                    <TableCell>{new Date(company.created_at).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(company)}
                          disabled={company.id === 1} // Não permitir editar a empresa Admin
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(company)}
                          disabled={company.id === 1} // Não permitir excluir a empresa Admin
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Modal para adicionar/editar empresa */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCompany ? "Editar Empresa" : "Nova Empresa"}</DialogTitle>
            <DialogDescription>
              {editingCompany
                ? "Edite os dados da empresa selecionada."
                : "Preencha os dados para criar uma nova empresa."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da Empresa</FormLabel>
                    <FormControl>
                      <Input placeholder="Digite o nome da empresa" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    resetForm();
                    setIsDialogOpen(false);
                  }}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={createCompanyMutation.isPending || updateCompanyMutation.isPending}
                >
                  {createCompanyMutation.isPending || updateCompanyMutation.isPending ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Processando...
                    </>
                  ) : editingCompany ? (
                    "Salvar"
                  ) : (
                    "Criar"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Modal de confirmação para exclusão */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar exclusão</DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir a empresa "{companyToDelete?.name}"? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteDialogOpen(false);
                setCompanyToDelete(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (companyToDelete) {
                  deleteCompanyMutation.mutate(companyToDelete.id);
                }
              }}
              disabled={deleteCompanyMutation.isPending}
            >
              {deleteCompanyMutation.isPending ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Excluindo...
                </>
              ) : (
                "Excluir"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}