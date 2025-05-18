import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { Building2, LayoutDashboard, Settings } from "lucide-react";

export default function Home() {
  const { user } = useAuth();
  const isAdmin = user?.account_id === 1;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <main className="container mx-auto px-4 py-16">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">Bem-vindo ao Kanban Jarvis</h1>
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            Sistema de gerenciamento de leads com integração com Chatwoot.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 flex flex-col items-center text-center">
            <LayoutDashboard className="h-12 w-12 text-primary mb-4" />
            <h2 className="text-2xl font-semibold mb-2">Quadro Kanban</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Visualize e gerencie seus leads em um quadro Kanban intuitivo.
            </p>
            <Link href="/kanban">
              <Button className="w-full">
                Acessar Kanban
              </Button>
            </Link>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 flex flex-col items-center text-center">
            <Settings className="h-12 w-12 text-primary mb-4" />
            <h2 className="text-2xl font-semibold mb-2">Estágios</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              Configure os estágios do seu funil de vendas.
            </p>
            <Link href="/stages">
              <Button className="w-full" variant="outline">
                Gerenciar Estágios
              </Button>
            </Link>
          </div>

          {isAdmin && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 flex flex-col items-center text-center">
              <Building2 className="h-12 w-12 text-primary mb-4" />
              <h2 className="text-2xl font-semibold mb-2">Empresas</h2>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                Gerencie múltiplas empresas e seus webhooks.
              </p>
              <div className="flex flex-col gap-2 w-full">
                <Link href="/companies/view">
                  <Button className="w-full" variant="secondary">
                    Ver Empresas
                  </Button>
                </Link>
                <Link href="/companies/add">
                  <Button className="w-full" variant="outline">
                    Adicionar Empresa
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="mt-16 text-center">
          <p className="text-gray-500 dark:text-gray-400">
            © {new Date().getFullYear()} Kanban Jarvis | Versão 1.0
          </p>
        </div>
      </main>
    </div>
  );
}