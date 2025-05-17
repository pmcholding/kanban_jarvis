import type { Request, Response } from "express";
import { ZodError } from "zod";
import { db } from "./db";
import { 
  leads,
  LeadStatus, 
  InsertLead,
  Lead
} from "@shared/schema";
import { storage } from "./storage";
import { eq, ilike } from "drizzle-orm";

// Rota de webhook do Chatwoot para criar leads automaticamente
export async function handleChatwootWebhook(req: Request, res: Response) {
  try {
    console.log("\n=== WEBHOOK CHATWOOT RECEBIDO ===");
    console.log("Headers:", JSON.stringify(req.headers, null, 2));
    console.log("Body:", JSON.stringify(req.body, null, 2));
    console.log("=================================\n");
    
    const body = req.body;
    
    // 1. Extrair número de telefone (mais importante para identificar duplicidades)
    let phone = "";
    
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
    
    console.log(`Telefone extraído: ${phone}`);
    
    // 2. Verificar se já existe um lead com este telefone
    let existingLeads: Lead[] = [];
    
    if (phone) {
      existingLeads = await db.select().from(leads).where(eq(leads.phone, phone));
      if (existingLeads.length === 0) {
        // Tentar buscar com LIKE para variações de formato
        existingLeads = await db.select().from(leads)
          .where(ilike(leads.phone, `%${phone.replace(/\D/g, '')}%`));
      }
      console.log(`Encontrados ${existingLeads.length} leads com telefone ${phone}`);
    }
    
    // 3. Extrair outras informações para criação ou atualização
    let nome = "Cliente do WhatsApp";
    let email = "";
    let message = "";
    let chatUrl = "";
    
    // Extrair nome
    if (body.payload?.contact?.name) {
      nome = body.payload.contact.name;
    } else if (body.contact?.name) {
      nome = body.contact.name;
    } else if (body.name) {
      nome = body.name;
    }
    
    // Extrair email
    if (body.payload?.contact?.email) {
      email = body.payload.contact.email;
    } else if (body.contact?.email) {
      email = body.contact.email;
    } else if (body.email) {
      email = body.email;
    }
    
    // Extrair mensagem para notas
    if (body.payload?.conversation?.messages?.[0]?.content) {
      message = body.payload.conversation.messages[0].content;
    } else if (body.message || body.content || body.text) {
      message = body.message || body.content || body.text;
    }
    
    // Extrair URL do chat
    if (body.payload?.conversation?.id) {
      const accountId = body.payload.account?.id || "1";
      const conversationId = body.payload.conversation.id;
      chatUrl = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
    } else if (body.conversation?.id) {
      const accountId = body.account?.id || "1";
      const conversationId = body.conversation.id;
      chatUrl = `https://app.chatwoot.com/app/accounts/${accountId}/conversations/${conversationId}`;
    }
    
    // 4. Se existe um lead, apenas atualizar as notas com a nova mensagem
    if (existingLeads.length > 0) {
      const existingLead = existingLeads[0];
      console.log(`Atualizando lead existente ID: ${existingLead.id}`);
      
      if (message) {
        const timestamp = new Date().toLocaleString('pt-BR');
        const updatedNotes = existingLead.notes
          ? `${existingLead.notes}\n\n[${timestamp}] ${message}`
          : `[${timestamp}] ${message}`;
          
        const updatedLead = await storage.updateLead(existingLead.id, { notes: updatedNotes });
        
        console.log("✅ Lead existente atualizado com nova mensagem");
        
        return res.status(200).json({
          success: true,
          message: "Lead existente atualizado com nova mensagem",
          lead: updatedLead
        });
      }
      
      return res.status(200).json({
        success: true,
        message: "Lead existente encontrado (sem atualizações)",
        lead: existingLead
      });
    }
    
    // 5. Se não existe um lead, criar um novo
    console.log("Criando novo lead com dados:", { nome, email, phone });
    
    const leadData: InsertLead = {
      nome,
      email,
      phone,
      status: LeadStatus.NEW,
      notes: message || "Lead criado automaticamente via webhook do Chatwoot",
      chat_url: chatUrl,
      position: 0 // Será calculado automaticamente pelo storage
    };
    
    const newLead = await storage.createLead(leadData);
    
    console.log("✅ Novo lead criado via webhook:", newLead);
    
    return res.status(201).json({
      success: true,
      message: "Novo lead criado com sucesso",
      lead: newLead
    });
    
  } catch (error) {
    console.error("❌ Erro ao processar webhook do Chatwoot:", error);
    
    // Sempre retornar sucesso para o Chatwoot continuar enviando webhooks
    return res.status(200).json({
      success: false,
      message: "Webhook recebido, mas houve um erro ao processar"
    });
  }
}