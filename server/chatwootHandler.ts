import { Request, Response } from "express";
import { db } from "./db";
import { eq, ilike } from "drizzle-orm";
import { leads, LeadStatus, InsertLead, Lead } from "@shared/schema";

/**
 * Utility para normalizar números de telefone para comparação
 */
function normalizePhone(phone: string): string {
  if (!phone) return '';
  return phone.replace(/\D/g, ''); // Remove caracteres não numéricos
}

/**
 * Handler principal para o webhook do Chatwoot
 * Suporta direcionamento para empresas específicas com "companyId"
 */
export async function chatwootWebhookHandler(req: Request, res: Response, companyId?: number) {
  try {
    console.log("\n=== WEBHOOK CHATWOOT RECEBIDO ===");
    console.log("Headers:", JSON.stringify(req.headers, null, 2));
    console.log("Body:", JSON.stringify(req.body, null, 2));
    
    // Verificar se temos um ID de empresa válido
    if (!companyId) {
      console.log("❌ Webhook sem ID de empresa válido");
      return res.status(400).json({
        success: false,
        message: "ID de empresa inválido ou não fornecido"
      });
    }
    
    console.log(`Processando webhook para empresa ID: ${companyId}`);
    
    // Extrair informações principais do webhook
    const data = extractDataFromWebhook(req);
    
    // Se não temos telefone, não podemos identificar o lead corretamente
    if (!data.phone) {
      console.log("❌ Webhook sem número de telefone - não podemos processar");
      return res.status(200).json({
        success: false,
        message: "Webhook recebido, mas sem número de telefone para identificação"
      });
    }
    
    // Verificar se já existe um lead com este telefone nesta empresa
    const existingLead = await findLeadByPhone(data.phone, companyId);
    
    if (existingLead) {
      // Lead existente - atualizar com a nova mensagem
      const updatedLead = await updateExistingLead(existingLead, data.message);
      
      console.log(`✅ Lead existente atualizado (ID: ${existingLead.id})`);
      return res.status(200).json({
        success: true,
        message: "Lead existente atualizado",
        lead: updatedLead
      });
    } else {
      // Criar novo lead para esta empresa
      const newLead = await createNewLead(data, companyId);
      
      console.log(`✅ Novo lead criado (ID: ${newLead.id}) para empresa ${companyId}`);
      return res.status(201).json({
        success: true,
        message: "Novo lead criado com sucesso",
        lead: newLead
      });
    }
    
  } catch (error) {
    console.error("❌ Erro ao processar webhook do Chatwoot:", error);
    
    // Retornar sucesso mesmo em caso de erro para que o Chatwoot continue enviando webhooks
    return res.status(200).json({
      success: false,
      message: "Webhook recebido, mas houve um erro ao processar"
    });
  }
}

/**
 * Extrai informações relevantes do webhook
 */
function extractDataFromWebhook(req: Request) {
  const body = req.body;
  let phone = "";
  let name = "Cliente do WhatsApp";
  let email = "";
  let message = "";
  let chatUrl = "";
  
  // 1. Extrair telefone - prioridade máxima para identificação
  if (req.headers['x-wa-id'] && typeof req.headers['x-wa-id'] === 'string') {
    phone = req.headers['x-wa-id'];
  } else if (body.wa_id || body.sender_id || body.from) {
    phone = body.wa_id || body.sender_id || body.from;
  } else if (body.payload?.contact?.phone_number) {
    phone = body.payload.contact.phone_number;
  } else if (body.contact?.phone_number) {
    phone = body.contact.phone_number;
  } else if (body.phone || body.phone_number) {
    phone = body.phone || body.phone_number;
  }
  
  // 2. Extrair nome
  if (body.payload?.contact?.name) {
    name = body.payload.contact.name;
  } else if (body.contact?.name) {
    name = body.contact.name;
  } else if (body.name) {
    name = body.name;
  }
  
  // 3. Extrair email
  if (body.payload?.contact?.email) {
    email = body.payload.contact.email;
  } else if (body.contact?.email) {
    email = body.contact.email;
  } else if (body.email) {
    email = body.email;
  }
  
  // 4. Extrair mensagem
  if (body.payload?.conversation?.messages?.[0]?.content) {
    message = body.payload.conversation.messages[0].content;
  } else if (body.message || body.content || body.text) {
    message = body.message || body.content || body.text;
  }
  
  // 5. Extrair URL do chat
  if (body.payload?.conversation?.id) {
    const accountId = body.payload.account?.id || "1";
    const conversationId = body.payload.conversation.id;
    chatUrl = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
  } else if (body.conversation?.id) {
    const accountId = body.account?.id || "1";
    const conversationId = body.conversation.id;
    chatUrl = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
  }
  
  return { phone, name, email, message, chatUrl };
}

/**
 * Busca um lead pelo telefone, considerando o companyId se fornecido
 */
async function findLeadByPhone(phone: string, companyId?: number): Promise<Lead | null> {
  if (!phone) return null;
  
  // Normalizar o telefone para comparação
  const normalizedPhone = normalizePhone(phone);
  
  try {
    // Buscar leads desta empresa com filtro por telefone
    const query = db.select().from(leads);
    
    // Filtrar por empresa se companyId for fornecido
    if (companyId) {
      query.where(eq(leads.company_id, companyId));
    }
    
    const companyLeads = await query;
    
    // Procurar por correspondência exata
    const exactMatch = companyLeads.find(lead => 
      lead.phone && normalizePhone(lead.phone) === normalizedPhone
    );
    
    if (exactMatch) return exactMatch;
    
    // Procurar por correspondência parcial (últimos dígitos)
    const partialMatch = companyLeads.find(lead => {
      if (!lead.phone) return false;
      
      const leadNormalizedPhone = normalizePhone(lead.phone);
      
      // Verificar se um número contém o outro
      return leadNormalizedPhone.includes(normalizedPhone) || 
             normalizedPhone.includes(leadNormalizedPhone);
    });
    
    return partialMatch || null;
  } catch (error) {
    console.error("Erro ao buscar lead por telefone:", error);
    return null;
  }
}

/**
 * Atualiza um lead existente com uma nova mensagem
 */
async function updateExistingLead(lead: Lead, message?: string): Promise<Lead> {
  if (!message) return lead;
  
  // Adicionar timestamp à mensagem
  const timestamp = new Date().toLocaleString('pt-BR');
  const updatedNotes = lead.notes
    ? `${lead.notes}\n\n[${timestamp}] ${message}`
    : `[${timestamp}] ${message}`;
  
  // Atualizar o lead
  const [updatedLead] = await db
    .update(leads)
    .set({ notes: updatedNotes })
    .where(eq(leads.id, lead.id))
    .returning();
    
  return updatedLead;
}

/**
 * Cria um novo lead com os dados do webhook
 */
async function createNewLead(data: any, companyId: number): Promise<Lead> {
  // Preparar dados para o novo lead
  const leadData: InsertLead = {
    nome: data.name || "Cliente do WhatsApp",
    email: data.email || "",
    phone: data.phone,
    status: LeadStatus.NEW,
    chat_url: data.chatUrl || "",
    notes: data.message || "Lead criado automaticamente via webhook do Chatwoot",
    position: 0, // Será calculado automaticamente no storage
    company_id: companyId // Associar o lead à empresa correta
  };
  
  // Inserir o novo lead
  const [newLead] = await db
    .insert(leads)
    .values(leadData)
    .returning();
    
  return newLead;
}