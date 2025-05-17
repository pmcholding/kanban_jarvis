  // Webhook endpoint for Chatwoot integration
  app.post("/api/webhook/chatwoot", async (req: Request, res: Response) => {
    try {
      console.log("\n=== WEBHOOK CHATWOOT RECEBIDO ===");
      console.log("Headers:", JSON.stringify(req.headers, null, 2));
      console.log("Body:", JSON.stringify(req.body, null, 2));
      console.log("=================================\n");
      
      // Extrair dados do webhook
      const body = req.body;
      let phone = "";
      let nome = "Cliente do WhatsApp";
      let email = "";
      let message = "";
      let chatUrl = "";
      
      // 1. Extrair número de telefone - mais importante para identificar leads duplicados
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
      
      // 4. Extrair mensagem para notas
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
      
      // IMPORTANTE: Verificar se já existe um lead com este telefone
      let existingLead;
      if (phone) {
        console.log(`Verificando se já existe lead com telefone: ${phone}`);
        const existingLeads = await db.select().from(leads).where(eq(leads.phone, phone));
        existingLead = existingLeads.length > 0 ? existingLeads[0] : null;
        
        if (!existingLead) {
          // Também tentar buscar com padrão LIKE para números formatados diferentemente
          const searchLeads = await db.select()
            .from(leads)
            .where(ilike(leads.phone, `%${phone.replace(/\D/g, '')}%`));
            
          existingLead = searchLeads.length > 0 ? searchLeads[0] : null;
        }
      }
      
      // Se já existe um lead com este telefone
      if (existingLead) {
        console.log(`Lead existente encontrado: ID ${existingLead.id}, telefone ${existingLead.phone}`);
        
        // Apenas atualize as notas com a nova mensagem, se houver
        if (message) {
          const timestamp = new Date().toLocaleString('pt-BR');
          const newNotes = existingLead.notes 
            ? `${existingLead.notes}\n\n[${timestamp}] ${message}`
            : `[${timestamp}] ${message}`;
            
          // Atualizar o lead existente com a nova mensagem
          const [updatedLead] = await db
            .update(leads)
            .set({ 
              notes: newNotes,
              updated_at: new Date()
            })
            .where(eq(leads.id, existingLead.id))
            .returning();
            
          console.log(`Lead existente atualizado com nova mensagem: ${message}`);
          
          return res.status(200).json({
            success: true,
            message: "Lead existente atualizado com nova mensagem",
            lead: updatedLead,
            updated: true
          });
        }
        
        // Se não há mensagem, apenas informe que o lead já existe
        return res.status(200).json({
          success: true,
          message: "Webhook recebido para lead existente",
          lead: existingLead
        });
      }
      
      // Se não existe um lead com este telefone, crie um novo
      console.log("Nenhum lead existente encontrado. Criando novo...");
      
      const leadData: InsertLead = {
        nome: nome,
        email: email,
        phone: phone,
        status: LeadStatus.NEW,
        notes: message || "Lead criado automaticamente pelo webhook do Chatwoot",
        chat_url: chatUrl,
        position: 0 // Posição será calculada automaticamente no storage
      };
      
      // Criar o novo lead
      const newLead = await storage.createLead(leadData);
      console.log("✅ Novo lead criado via webhook:", newLead);
      
      return res.status(201).json({
        success: true,
        message: "Novo lead criado com sucesso",
        lead: newLead
      });
      
    } catch (error) {
      console.error("❌ Erro ao processar webhook do Chatwoot:", error);
      
      // Retornar sucesso mesmo com erro para que o Chatwoot continue enviando webhooks
      return res.status(200).json({ 
        success: false,
        message: "Webhook recebido, mas houve um erro ao processar"
      });
    }
  });