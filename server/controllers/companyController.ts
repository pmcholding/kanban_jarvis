import { Request, Response } from "express";
import { storage } from "../storage";
import { InsertCompany, UpdateCompany } from "@shared/schema";
import { generateToken } from "../auth/password";

/**
 * Obtém todas as empresas
 */
export async function getAllCompanies(req: Request, res: Response) {
  try {
    const companies = await storage.getAllCompanies();
    res.json(companies);
  } catch (error) {
    console.error("Erro ao buscar empresas:", error);
    res.status(500).json({ message: "Erro ao buscar empresas" });
  }
}

/**
 * Obtém uma empresa específica por ID
 */
export async function getCompany(req: Request, res: Response) {
  try {
    const companyId = parseInt(req.params.id);
    if (isNaN(companyId)) {
      return res.status(400).json({ message: "ID de empresa inválido" });
    }

    const company = await storage.getCompany(companyId);
    if (!company) {
      return res.status(404).json({ message: "Empresa não encontrada" });
    }

    res.json(company);
  } catch (error) {
    console.error("Erro ao buscar empresa:", error);
    res.status(500).json({ message: "Erro ao buscar empresa" });
  }
}

/**
 * Cria uma nova empresa
 */
export async function createCompany(req: Request, res: Response) {
  try {
    if (!req.user?.id) {
      return res.status(401).json({ message: "Não autorizado" });
    }

    const companyData: InsertCompany = req.body;
    
    // Gerar token único para uso no webhook
    const webhook_token = generateToken();
    
    // Adicionar o admin que criou a empresa
    const company = await storage.createCompany({
      ...companyData,
      webhook_token,
      created_by: req.user.id,
    });
    
    // Criar estágios padrão para a nova empresa
    await createDefaultStages(company.id);
    
    res.status(201).json(company);
  } catch (error) {
    console.error("Erro ao criar empresa:", error);
    res.status(500).json({ message: "Erro ao criar empresa" });
  }
}

/**
 * Atualiza uma empresa existente
 */
export async function updateCompany(req: Request, res: Response) {
  try {
    const companyId = parseInt(req.params.id);
    if (isNaN(companyId)) {
      return res.status(400).json({ message: "ID de empresa inválido" });
    }

    const company = await storage.getCompany(companyId);
    if (!company) {
      return res.status(404).json({ message: "Empresa não encontrada" });
    }

    const updatedCompany = await storage.updateCompany(companyId, req.body);
    res.json(updatedCompany);
  } catch (error) {
    console.error("Erro ao atualizar empresa:", error);
    res.status(500).json({ message: "Erro ao atualizar empresa" });
  }
}

/**
 * Exclui uma empresa
 */
export async function deleteCompany(req: Request, res: Response) {
  try {
    const companyId = parseInt(req.params.id);
    if (isNaN(companyId)) {
      return res.status(400).json({ message: "ID de empresa inválido" });
    }

    const company = await storage.getCompany(companyId);
    if (!company) {
      return res.status(404).json({ message: "Empresa não encontrada" });
    }

    const result = await storage.deleteCompany(companyId);
    if (result) {
      res.json({ message: "Empresa excluída com sucesso" });
    } else {
      res.status(500).json({ message: "Erro ao excluir empresa" });
    }
  } catch (error) {
    console.error("Erro ao excluir empresa:", error);
    res.status(500).json({ message: "Erro ao excluir empresa" });
  }
}

/**
 * Cria estágios padrão para uma nova empresa
 */
async function createDefaultStages(companyId: number) {
  try {
    // Estágios padrão para todas as empresas
    const defaultStages = [
      { name: "Novo Lead", color: "#4285F4", order: 0 },
      { name: "Contato Iniciado", color: "#34A853", order: 1 },
      { name: "Reunião Agendada", color: "#FBBC05", order: 2 },
      { name: "Proposta Enviada", color: "#FA7B17", order: 3 },
      { name: "Cliente Fechado", color: "#7C4DFF", order: 4 },
      { name: "Lead Perdido", color: "#EA4335", order: 5 },
    ];

    for (const stage of defaultStages) {
      await storage.createStage({
        ...stage,
        company_id: companyId,
        description: "",
      });
    }
  } catch (error) {
    console.error("Erro ao criar estágios padrão:", error);
  }
}