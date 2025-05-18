import { Request, Response } from 'express';
import { storage } from '../storage';
import { generateToken } from '../auth/password';
import { insertCompanySchema, updateCompanySchema } from '@shared/schema';
import { ZodError } from 'zod';

/**
 * Obtém todas as empresas
 */
export async function getAllCompanies(req: Request, res: Response) {
    try {
        // Verificar se o usuário está autenticado
        if (!req.user) {
            return res.status(401).json({ message: 'Autenticação necessária' });
        }
        
        const companies = await storage.getAllCompanies();
        return res.json(companies);
    } catch (error) {
        console.error('Erro ao obter empresas:', error);
        return res.status(500).json({ message: 'Erro ao obter empresas' });
    }
}

/**
 * Obtém uma empresa específica por ID
 */
export async function getCompany(req: Request, res: Response) {
    try {
        // Verificar se o usuário está autenticado
        if (!req.user) {
            return res.status(401).json({ message: 'Autenticação necessária' });
        }
        
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'ID inválido' });
        }
        
        const company = await storage.getCompany(id);
        if (!company) {
            return res.status(404).json({ message: 'Empresa não encontrada' });
        }
        
        return res.json(company);
    } catch (error) {
        console.error('Erro ao obter empresa:', error);
        return res.status(500).json({ message: 'Erro ao obter empresa' });
    }
}

/**
 * Cria uma nova empresa
 */
export async function createCompany(req: Request, res: Response) {
    try {
        // Verificar se o usuário está autenticado
        if (!req.user) {
            return res.status(401).json({ message: 'Autenticação necessária' });
        }
        
        // Validar dados da empresa
        const companyData = insertCompanySchema.parse(req.body);
        
        // Gerar token único para webhooks
        const webhook_token = generateToken();
        
        // Criar a empresa
        const newCompany = await storage.createCompany({
            ...companyData,
            webhook_token,
            created_by: req.user.id
        });
        
        // Criar estágios padrão para a nova empresa
        await createDefaultStages(newCompany.id);
        
        return res.status(201).json(newCompany);
    } catch (error) {
        if (error instanceof ZodError) {
            return res.status(400).json({ message: 'Dados inválidos', errors: error.format() });
        }
        
        console.error('Erro ao criar empresa:', error);
        return res.status(500).json({ message: 'Erro ao criar empresa' });
    }
}

/**
 * Atualiza uma empresa existente
 */
export async function updateCompany(req: Request, res: Response) {
    try {
        // Verificar se o usuário está autenticado
        if (!req.user) {
            return res.status(401).json({ message: 'Autenticação necessária' });
        }
        
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'ID inválido' });
        }
        
        // Verificar se a empresa existe
        const company = await storage.getCompany(id);
        if (!company) {
            return res.status(404).json({ message: 'Empresa não encontrada' });
        }
        
        // Validar dados da atualização
        const companyData = updateCompanySchema.parse(req.body);
        
        // Atualizar a empresa
        const updatedCompany = await storage.updateCompany(id, companyData);
        
        return res.json(updatedCompany);
    } catch (error) {
        if (error instanceof ZodError) {
            return res.status(400).json({ message: 'Dados inválidos', errors: error.format() });
        }
        
        console.error('Erro ao atualizar empresa:', error);
        return res.status(500).json({ message: 'Erro ao atualizar empresa' });
    }
}

/**
 * Exclui uma empresa
 */
export async function deleteCompany(req: Request, res: Response) {
    try {
        // Verificar se o usuário está autenticado
        if (!req.user) {
            return res.status(401).json({ message: 'Autenticação necessária' });
        }
        
        const id = parseInt(req.params.id);
        if (isNaN(id)) {
            return res.status(400).json({ message: 'ID inválido' });
        }
        
        // Verificar se a empresa existe
        const company = await storage.getCompany(id);
        if (!company) {
            return res.status(404).json({ message: 'Empresa não encontrada' });
        }
        
        // Deletar a empresa
        const success = await storage.deleteCompany(id);
        
        if (!success) {
            return res.status(400).json({ 
                message: 'Não foi possível excluir a empresa. Verifique se existem dados associados.' 
            });
        }
        
        return res.json({ message: 'Empresa excluída com sucesso' });
    } catch (error) {
        console.error('Erro ao excluir empresa:', error);
        return res.status(500).json({ message: 'Erro ao excluir empresa' });
    }
}

/**
 * Cria estágios padrão para uma nova empresa
 */
async function createDefaultStages(companyId: number) {
    try {
        const defaultStages = [
            {
                name: "Novo Lead",
                description: "Leads recém-criados e ainda não contatados",
                color: "#4285F4", // Azul
                order: 0,
                company_id: companyId
            },
            {
                name: "Contato Iniciado",
                description: "Leads que já foram contatados pela equipe de vendas",
                color: "#FBBC05", // Amarelo
                order: 1,
                company_id: companyId
            },
            {
                name: "Reunião Agendada",
                description: "Leads com reunião ou demonstração agendada",
                color: "#34A853", // Verde
                order: 2,
                company_id: companyId
            },
            {
                name: "Proposta Enviada",
                description: "Leads que receberam uma proposta formal",
                color: "#A142F4", // Roxo
                order: 3,
                company_id: companyId
            },
            {
                name: "Lead Convertido",
                description: "Leads que se tornaram clientes",
                color: "#0F9D58", // Verde escuro
                order: 4,
                company_id: companyId
            }
        ];
        
        // Criar cada estágio em sequência
        for (const stage of defaultStages) {
            await storage.createStage(stage);
        }
        
        console.log(`Estágios padrão criados para a empresa ${companyId}`);
    } catch (error) {
        console.error('Erro ao criar estágios padrão:', error);
        throw error;
    }
}