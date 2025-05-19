import { Request, Response } from "express";
import { db } from "./db";
import { eq, ilike } from "drizzle-orm";
import { leads, stages, LeadStatus, InsertLead, Lead } from "@shared/schema";

/**
 * Verifica se dois números de telefone são equivalentes, apesar de formatações diferentes
 */
function areSimilarPhones(phone1: string | null, phone2: string | null): boolean {
  if (!phone1 || !phone2) return false;
  
  // Remover caracteres não numéricos
  const clean1 = phone1.replace(/\D/g, '');
  const clean2 = phone2.replace(/\D/g, '');
  
  // Se um número é parte do outro, consideramos similar
  return clean1.includes(clean2) || clean2.includes(clean1);
}

/**
 * Manipulador principal do webhook Chatwoot
 */
export async function chatwootWebhookHandler(req: Request, res: Response) {
  try {
    console.log("\n=== WEBHOOK CHATWOOT RECEBIDO ===");
    console.log("Headers:", JSON.stringify(req.headers, null, 2));
    console.log("Body:", JSON.stringify(req.body, null, 2));
    
    // Extrair o account_id do caminho da URL ou usar o padrão
    const accountId = req.accountId || "1";
    console.log(`Processando webhook para account_id: ${accountId}`);
    
    // Extrair dados
    const body = req.body;
    let phone = "";
    let nome = "Cliente do WhatsApp";
    let email = "";
    let message = "";
    let chatUrl = "";
    
    // 1. Extrair telefone de várias origens possíveis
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
    
    console.log(`Dados extraídos: Tel: ${phone}, Nome: ${nome}, ${email ? 'Email: ' + email : ''}`);
    console.log(`Mensagem: ${message ? message.substring(0, 50) + '...' : 'Nenhuma'}`);
    
    // Se não temos um telefone, não podemos processar corretamente
    if (!phone) {
      console.log("❌ Webhook sem número de telefone - ignorando");
      return res.status(200).json({
        success: false,
        message: "Sem número de telefone para identificar o lead"
      });
    }
    
    // Buscar todos os leads existentes para esta conta
    const allLeads = await db.select().from(leads).where(eq(leads.account_id, accountId));
    console.log(`Buscando entre ${allLeads.length} leads existentes na conta ${accountId}...`);
    
    // Verificar se já existe um lead com este telefone nesta conta
    const existingLeads = allLeads.filter(lead => 
      lead.phone && areSimilarPhones(lead.phone, phone)
    );
    
    if (existingLeads.length > 0) {
      // Temos um lead existente, atualizar suas notas
      const existingLead = existingLeads[0];
      console.log(`✅ Lead existente encontrado: ID ${existingLead.id}, Tel: ${existingLead.phone}`);
      
      // Se temos uma mensagem, adicionar às notas
      if (message) {
        const timestamp = new Date().toLocaleString('pt-BR');
        const updatedNotes = existingLead.notes
          ? `${existingLead.notes}\n\n[${timestamp}] ${message}`
          : `[${timestamp}] ${message}`;
          
        // Atualizar o lead
        const [updatedLead] = await db
          .update(leads)
          .set({ notes: updatedNotes })
          .where(eq(leads.id, existingLead.id))
          .returning();
          
        console.log("✅ Lead atualizado com nova mensagem");
        
        return res.status(200).json({
          success: true,
          message: "Lead existente atualizado com nova mensagem",
          lead: updatedLead
        });
      }
      
      return res.status(200).json({
        success: true,
        message: "Lead existente identificado (sem alterações)",
        lead: existingLead
      });
    }
    
    // Não existe um lead, criar um novo
    console.log("⚠️ Nenhum lead existente encontrado. Criando novo...");
    
    // Buscar o estágio "Novo Lead" ou o primeiro estágio da conta
    const allStages = await db.select().from(stages);
    
    // Primeiro tenta encontrar um estágio com o nome "Novo Lead"
    let defaultStage = allStages.find(stage => 
      stage.name === LeadStatus.NEW && 
      stage.account_id === accountId
    );
    
    // Se não encontrar, pega o primeiro estágio da conta por ordem
    if (!defaultStage) {
      defaultStage = allStages
        .filter(stage => stage.account_id === accountId)
        .sort((a, b) => a.order - b.order)[0];
    }
    
    const leadData: InsertLead = {
      nome,
      email: email || "",
      phone,
      status: LeadStatus.NEW,
      stage_id: defaultStage?.id, // Usar o stage_id do estágio encontrado
      notes: message || "Lead criado automaticamente pelo webhook do Chatwoot",
      chat_url: chatUrl,
      position: 0,
      account_id: accountId
    };
    
    // Inserir o novo lead
    const [newLead] = await db
      .insert(leads)
      .values(leadData)
      .returning();
      
    console.log(`✅ Novo lead criado: ID ${newLead.id}`);
    
    return res.status(201).json({
      success: true,
      message: "Novo lead criado com sucesso",
      lead: newLead
    });
    
  } catch (error) {
    console.error("❌ Erro ao processar webhook:", error);
    
    // Mesmo com erro, retornar 200 para o Chatwoot continuar enviando webhooks
    return res.status(200).json({
      success: false,
      message: "Erro ao processar webhook"
    });
  }
}