import { Request, Response } from "express";
import { db } from "./db";
import { 
  InsertLead, 
  Lead, 
  LeadStatus, 
  leads 
} from "@shared/schema";
import { eq, ilike } from "drizzle-orm";

/**
 * Normaliza um número de telefone para facilitar a comparação
 */
function normalizePhone(phone: string): string {
  if (!phone) return '';
  // Remove todos os caracteres não numéricos
  return phone.replace(/\D/g, '');
}

/**
 * Função principal para processar webhooks do Chatwoot
 */
export async function handleChatwootWebhook(req: Request, res: Response) {
  try {
    console.log("\n=== WEBHOOK CHATWOOT RECEBIDO ===");
    console.log("Headers:", JSON.stringify(req.headers, null, 2));
    console.log("Body:", JSON.stringify(req.body, null, 2));
    console.log("=================================\n");
    
    // Extrair informações do webhook
    const { phone, nome, email, message } = extractDataFromWebhook(req);
    
    // Se não extraímos um número de telefone, retornar erro
    if (!phone) {
      console.log("❌ Webhook sem número de telefone - ignorando");
      return res.status(200).json({
        success: false,
        message: "Webhook ignorado: sem número de telefone"
      });
    }
    
    console.log(`Dados extraídos: ${nome} | ${phone} | ${email} | Mensagem: ${message?.substring(0, 50)}...`);
    
    // Verificar se já existe um lead com este telefone
    const existingLead = await findLeadByPhone(phone);
    
    if (existingLead) {
      // Atualizar lead existente
      console.log(`Lead existente encontrado: ID ${existingLead.id}`);
      return await updateExistingLead(existingLead, message, res);
    } else {
      // Criar novo lead
      console.log(`Nenhum lead encontrado para o telefone ${phone} - criando novo`);
      return await createNewLead(phone, nome, email, message, req, res);
    }
    
  } catch (error) {
    console.error("❌ Erro ao processar webhook:", error);
    // Retornar sucesso mesmo com erro para não interromper webhooks futuros
    return res.status(200).json({
      success: false,
      message: "Webhook recebido com erro"
    });
  }
}

/**
 * Extrai dados relevantes da requisição de webhook
 */
function extractDataFromWebhook(req: Request): { 
  phone: string; 
  nome: string; 
  email: string; 
  message: string;
} {
  const body = req.body;
  let phone = "";
  let nome = "Cliente do WhatsApp";
  let email = "";
  let message = "";
  
  // 1. Extrair telefone (prioridade máxima)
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
    nome = body.payload.contact.name;
  } else if (body.contact?.name) {
    nome = body.contact.name;
  } else if (body.name) {
    nome = body.name;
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
  
  return { phone, nome, email, message };
}

/**
 * Busca um lead pelo número de telefone, considerando diferentes formatos
 */
async function findLeadByPhone(phone: string): Promise<Lead | null> {
  if (!phone) return null;
  
  console.log(`Buscando lead com telefone: ${phone}`);
  const normalizedPhone = normalizePhone(phone);
  
  if (normalizedPhone.length < 5) {
    console.log("Número de telefone muito curto, ignorando");
    return null;
  }
  
  // 1. Primeiro tentar correspondência exata
  const [exactMatch] = await db
    .select()
    .from(leads)
    .where(eq(leads.phone, phone));
    
  if (exactMatch) {
    console.log(`Lead encontrado por correspondência exata: ${exactMatch.id}`);
    return exactMatch;
  }
  
  // 2. Tentar correspondência com números normalizados
  // Buscar todos os leads para fazer a comparação
  const allLeads = await db.select().from(leads);
  
  // Comparar o número normalizado com os números normalizados dos leads
  for (const lead of allLeads) {
    if (!lead.phone) continue;
    
    const leadNormalizedPhone = normalizePhone(lead.phone);
    
    // Verificar se os números normalizados correspondem
    const lastDigitsA = normalizedPhone.slice(-8);
    const lastDigitsB = leadNormalizedPhone.slice(-8);
    
    if (lastDigitsA === lastDigitsB || 
        leadNormalizedPhone.includes(normalizedPhone) ||
        normalizedPhone.includes(leadNormalizedPhone)) {
      console.log(`Lead encontrado por número normalizado: ${lead.id}`);
      return lead;
    }
  }
  
  console.log("Nenhum lead encontrado com este número");
  return null;
}

/**
 * Atualiza um lead existente com uma nova mensagem
 */
async function updateExistingLead(
  lead: Lead, 
  message: string, 
  res: Response
): Promise<Response> {
  if (!message) {
    console.log("Sem mensagem para adicionar ao lead existente");
    return res.status(200).json({
      success: true,
      message: "Lead existente, sem novas informações para adicionar",
      lead
    });
  }
  
  // Adicionar a nova mensagem às notas existentes com timestamp
  const timestamp = new Date().toLocaleString('pt-BR');
  const updatedNotes = lead.notes
    ? `${lead.notes}\n\n[${timestamp}] ${message}`
    : `[${timestamp}] ${message}`;
    
  console.log(`Atualizando notas do lead ${lead.id}`);
  
  // Atualizar o lead com as novas notas
  const [updatedLead] = await db
    .update(leads)
    .set({ 
      notes: updatedNotes,
      updated_at: new Date()
    })
    .where(eq(leads.id, lead.id))
    .returning();
    
  console.log("✅ Lead atualizado com sucesso");
  
  return res.status(200).json({
    success: true,
    message: "Lead existente atualizado com nova mensagem",
    lead: updatedLead
  });
}

/**
 * Cria um novo lead com as informações do webhook
 */
async function createNewLead(
  phone: string,
  nome: string,
  email: string,
  message: string,
  req: Request,
  res: Response
): Promise<Response> {
  // Preparar dados para o novo lead
  const body = req.body;
  let chatUrl = "";
  
  // Tentar extrair URL do chat se disponível
  if (body.payload?.conversation?.id) {
    const accountId = body.payload.account?.id || "1";
    const conversationId = body.payload.conversation.id;
    chatUrl = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
  } else if (body.conversation?.id) {
    const accountId = body.account?.id || "1";
    const conversationId = body.conversation.id;
    chatUrl = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
  }
  
  // Verificar que temos dados mínimos para criar um lead
  if (!phone) {
    console.log("❌ Tentativa de criar lead sem telefone");
    return res.status(200).json({
      success: false,
      message: "Não é possível criar lead sem número de telefone"
    });
  }
  
  // Preparar os dados para inserção
  const leadData: InsertLead = {
    nome: nome || "Cliente do WhatsApp",
    email: email || "",
    phone: phone,
    status: LeadStatus.NEW,
    notes: message || "Lead criado automaticamente via webhook do Chatwoot",
    chat_url: chatUrl,
    position: 0 // Posição será calculada no storage
  };
  
  console.log("Criando novo lead com dados:", leadData);
  
  // Inserir o novo lead na base de dados
  const [newLead] = await db
    .insert(leads)
    .values({
      ...leadData,
      created_at: new Date(),
      updated_at: new Date()
    })
    .returning();
    
  console.log("✅ Novo lead criado com sucesso:", newLead.id);
  
  return res.status(201).json({
    success: true,
    message: "Novo lead criado com sucesso",
    lead: newLead
  });
}