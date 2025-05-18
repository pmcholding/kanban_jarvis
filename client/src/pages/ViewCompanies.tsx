import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "wouter";
import { useToast } from "../hooks/use-toast";
import { useAuth } from "../hooks/useAuth";
import { Redirect } from "wouter";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Copy, ExternalLink, RefreshCw, ArrowLeft } from "lucide-react";

type Company = {
  id: number;
  name: string;
  webhook_token: string;
  created_at: string;
  updated_at: string;
  webhook_url: string;
  access_url: string;
};

export default function ViewCompanies() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();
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

  // Abrir página em nova aba
  const openInNewTab = (url: string) => {
    window.open(url, "_blank");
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
      <div className="flex items-center gap-4 mb-6">
        <Link href="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <h1 className="text-2xl font-bold">Empresas Cadastradas</h1>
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
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openInNewTab(company.access_url)}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    </TableCell>
                    <TableCell>{new Date(company.created_at).toLocaleDateString('pt-BR')}</TableCell>
                    <TableCell>
                      <Link href={`/account/${company.id}`}>
                        <Button variant="outline" size="sm">
                          Ver Kanban
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
      
      <div className="mt-6">
        <Link href="/companies/add">
          <Button>Adicionar Nova Empresa</Button>
        </Link>
      </div>
    </div>
  );
}