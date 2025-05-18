import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useToast } from "../hooks/use-toast";
import { Button } from "@/components/ui/button";
import { useAuth } from "../hooks/useAuth";
import { Redirect } from "wouter";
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
import { ArrowLeft, RefreshCw } from "lucide-react";
import { apiRequest } from "../lib/queryClient";

// Definir esquema para validação do formulário
const companyFormSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(100),
});

type CompanyFormValues = z.infer<typeof companyFormSchema>;

export default function AddCompany() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const isAdmin = user?.account_id === 1;

  // Redirecionar se não for admin
  if (!isLoading && (!isAuthenticated || !isAdmin)) {
    return <Redirect to="/" />;
  }

  // Formulário para adicionar empresa
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companyFormSchema),
    defaultValues: {
      name: "",
    },
  });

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
      // Invalidar a query para recarregar os dados
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      // Redirecionar para a página de visualização
      navigate("/companies/view");
    },
    onError: (error: any) => {
      toast({
        title: "Erro ao criar empresa",
        description: error.message || "Ocorreu um erro ao criar a empresa",
        variant: "destructive",
      });
    },
  });

  // Handler para submissão do formulário
  const onSubmit = (data: CompanyFormValues) => {
    createCompanyMutation.mutate(data);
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
    <div className="container mx-auto px-4 py-8 max-w-md">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Adicionar Nova Empresa</h1>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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

            <div className="flex justify-between">
              <Link href="/companies/view">
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </Link>
              <Button
                type="submit"
                disabled={createCompanyMutation.isPending}
              >
                {createCompanyMutation.isPending ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Criando...
                  </>
                ) : (
                  "Criar Empresa"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}