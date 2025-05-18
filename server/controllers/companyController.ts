import { Request, Response } from 'express';
import { storage } from '../storage';
import { insertCompanySchema, updateCompanySchema } from '@shared/schema';
import { generateToken } from '../auth/password';

/**
 * Obtém todas as empresas
 */
export async function getAllCompanies(req: Request, res: Response) {
  try {
    const companies = await storage.getAllCompanies();
    return res.status(200).json({
      success: true,
      data: companies
    });
  } catch (error: any) {
    console.error('Erro ao buscar empresas:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao buscar empresas',
      error: error.message
    });
  }
}

/**
 * Obtém uma empresa específica por ID
 */
export async function getCompany(req: Request, res: Response) {
  try {
    const companyId = parseInt(req.params.id);
    if (isNaN(companyId)) {
      return res.status(400).json({
        success: false,
        message: 'ID de empresa inválido'
      });
    }

    const company = await storage.getCompany(companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: 'Empresa não encontrada'
      });
    }

    return res.status(200).json({
      success: true,
      data: company
    });
  } catch (error: any) {
    console.error('Erro ao buscar empresa:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao buscar empresa',
      error: error.message
    });
  }
}

/**
 * Cria uma nova empresa
 */
export async function createCompany(req: Request, res: Response) {
  try {
    // Verificar se o usuário está autenticado
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: 'Usuário não autenticado'
      });
    }

    // Validar os dados de entrada
    const companyData = insertCompanySchema.parse(req.body);
    
    // Gerar um token único para o webhook da empresa
    const webhookToken = generateToken();

    // Criar a empresa
    const company = await storage.createCompany({
      ...companyData,
      webhook_token: webhookToken,
      created_by: req.user.id
    });

    // Criar estágios padrão para a empresa
    await createDefaultStages(company.id);

    return res.status(201).json({
      success: true,
      message: 'Empresa criada com sucesso',
      data: company
    });
  } catch (error: any) {
    console.error('Erro ao criar empresa:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao criar empresa',
      error: error.message
    });
  }
}

/**
 * Atualiza uma empresa existente
 */
export async function updateCompany(req: Request, res: Response) {
  try {
    const companyId = parseInt(req.params.id);
    if (isNaN(companyId)) {
      return res.status(400).json({
        success: false,
        message: 'ID de empresa inválido'
      });
    }

    // Verificar se a empresa existe
    const existingCompany = await storage.getCompany(companyId);
    if (!existingCompany) {
      return res.status(404).json({
        success: false,
        message: 'Empresa não encontrada'
      });
    }

    // Validar os dados de entrada
    const updateData = updateCompanySchema.parse(req.body);

    // Atualizar a empresa
    const updatedCompany = await storage.updateCompany(companyId, updateData);

    return res.status(200).json({
      success: true,
      message: 'Empresa atualizada com sucesso',
      data: updatedCompany
    });
  } catch (error: any) {
    console.error('Erro ao atualizar empresa:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao atualizar empresa',
      error: error.message
    });
  }
}

/**
 * Exclui uma empresa
 */
export async function deleteCompany(req: Request, res: Response) {
  try {
    const companyId = parseInt(req.params.id);
    if (isNaN(companyId)) {
      return res.status(400).json({
        success: false,
        message: 'ID de empresa inválido'
      });
    }

    // Verificar se a empresa existe
    const existingCompany = await storage.getCompany(companyId);
    if (!existingCompany) {
      return res.status(404).json({
        success: false,
        message: 'Empresa não encontrada'
      });
    }

    // Excluir a empresa e todos os dados relacionados
    const result = await storage.deleteCompany(companyId);

    if (!result) {
      return res.status(500).json({
        success: false,
        message: 'Erro ao excluir empresa'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Empresa excluída com sucesso'
    });
  } catch (error: any) {
    console.error('Erro ao excluir empresa:', error);
    return res.status(500).json({
      success: false,
      message: 'Erro ao excluir empresa',
      error: error.message
    });
  }
}

/**
 * Cria estágios padrão para uma nova empresa
 */
async function createDefaultStages(companyId: number) {
  const defaultStages = [
    {
      name: "Novo Lead",
      description: "Leads recém-adicionados",
      color: "#4285F4",
      order: 1,
      company_id: companyId
    },
    {
      name: "Contato Iniciado",
      description: "Leads que já foram contatados",
      color: "#34A853",
      order: 2,
      company_id: companyId
    },
    {
      name: "Reunião Agendada",
      description: "Leads com reunião marcada",
      color: "#FBBC05",
      order: 3,
      company_id: companyId
    },
    {
      name: "Lead Perdido",
      description: "Leads que não avançaram",
      color: "#EA4335",
      order: 4,
      company_id: companyId
    }
  ];

  for (const stage of defaultStages) {
    await storage.createStage(stage);
  }
}