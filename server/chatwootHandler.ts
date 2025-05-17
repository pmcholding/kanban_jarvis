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
 * Suporta direcionamento para contas específicas com "accountId"
 */
export async function chatwootWebhookHandler(req: Request, res: Response) {
  try {
    console.log("\n=== WEBHOOK CHATWOOT RECEBIDO ===");
    console.log("Headers:", JSON.stringify(req.headers, null, 2));
    console.log("Body:", JSON.stringify(req.body, null, 2));
    
    // Verificar se temos um accountId específico nos parâmetros da URL
    // Este é o ID da empresa para o qual o webhook deve direcionar os leads
    const accountId = req.query.accountId as string | undefined;
    console.log(`Account ID from URL: ${accountId || "None (usando webhook geral)"}`);
    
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
    
    // Verificar se já existe um lead com este telefone na mesma conta
    const existingLead = await findLeadByPhone(data.phone, accountId);
    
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
      // Criar novo lead
      const newLead = await createNewLead(data, accountId);
      
      console.log(`✅ Novo lead criado (ID: ${newLead.id})`);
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
 * Busca um lead pelo telefone, considerando o accountId se fornecido
 */
async function findLeadByPhone(phone: string, accountId?: string): Promise<Lead | null> {
  if (!phone) return null;
  
  // Buscar todos os leads
  const allLeads = await db.select().from(leads);
  
  // Filtrar os leads pelo accountId primeiro se fornecido
  let filteredLeads = allLeads;
  if (accountId) {
    // Filtrar por accountId - verificando a tag nas notas
    filteredLeads = allLeads.filter(lead => 
      lead.notes?.includes(`[Account: ${accountId}]`)
    );
  }
  
  // Normalizar o telefone para comparação
  const normalizedPhone = normalizePhone(phone);
  
  // Procurar por correspondência exata
  const exactMatch = filteredLeads.find(lead => 
    lead.phone && normalizePhone(lead.phone) === normalizedPhone
  );
  
  if (exactMatch) return exactMatch;
  
  // Procurar por correspondência parcial (últimos dígitos)
  const partialMatch = filteredLeads.find(lead => {
    if (!lead.phone) return false;
    
    const leadNormalizedPhone = normalizePhone(lead.phone);
    
    // Verificar se um número contém o outro
    return leadNormalizedPhone.includes(normalizedPhone) || 
           normalizedPhone.includes(leadNormalizedPhone);
  });
  
  return partialMatch || null;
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
async function createNewLead(data: any, accountId?: string): Promise<Lead> {
  // Preparar dados para o novo lead
  const leadData: InsertLead = {
    nome: data.name || "Cliente do WhatsApp",
    email: data.email || "",
    phone: data.phone,
    status: LeadStatus.NEW,
    chat_url: data.chatUrl || "",
    notes: data.message || "Lead criado automaticamente via webhook do Chatwoot",
    position: 0 // Calculado automaticamente no storage
  };
  
  // Se temos um accountId, adicionar identificador de conta às notas
  if (accountId) {
    const accountTag = `[Account: ${accountId}]`;
    leadData.notes = leadData.notes
      ? `${leadData.notes}\n${accountTag}`
      : accountTag;
  }
  
  // Inserir o novo lead
  const [newLead] = await db
    .insert(leads)
    .values(leadData)
    .returning();
    
  return newLead;
}