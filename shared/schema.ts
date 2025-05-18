import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  account_id: integer("account_id").default(1),
});

// Define possible lead statuses (default values)
export const LeadStatus = {
  NEW: "Novo Lead",
  CONTACTED: "Contato Iniciado",
  MEETING: "Reunião Agendada",
  LOST: "Lead Perdido",
} as const;

export type LeadStatusType = typeof LeadStatus[keyof typeof LeadStatus];

// Companies table - para gerenciar múltiplas empresas
export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  webhook_token: text("webhook_token").notNull().unique(),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Define stages table
export const stages = pgTable("stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").default(""),
  color: text("color").notNull().default("#4285F4"),
  order: integer("order").notNull(),
  account_id: integer("account_id").default(1), // Associação com a empresa
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Define leads table
export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  email: text("email").default(""),
  phone: text("phone").default(""),
  status: text("status").notNull().default(LeadStatus.NEW),
  position: integer("position").default(0), // Adicionando campo para controlar a posição dentro da coluna
  notes: text("notes").default(""),
  chat_url: text("chat_url").default(""),
  account_id: integer("account_id").default(1), // Associação com a empresa
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Create Zod schema for stages
export const insertStageSchema = createInsertSchema(stages).omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const updateStageSchema = createInsertSchema(stages).omit({
  id: true,
  created_at: true,
  updated_at: true,
}).partial();

// Create Zod schema for leads
export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  created_at: true,
  updated_at: true,
});

// Create Zod schema for updating leads
export const updateLeadSchema = createInsertSchema(leads).omit({
  id: true,
  created_at: true,
  updated_at: true,
}).partial();

// Create Zod schema for webhook data from Chatwoot
export const chatwootWebhookSchema = z.object({
  event: z.string().optional(),
  payload: z.object({
    event: z.string().optional(),
    account: z.object({
      id: z.number(),
    }).optional(),
    conversation: z.object({
      id: z.number(),
      messages: z.array(
        z.object({
          content: z.string().optional().nullable(),
        })
      ).optional().nullable(),
    }),
    contact: z.object({
      id: z.number().optional(),
      name: z.string().optional().nullable(),
      email: z.string().optional().nullable(),
      phone_number: z.string().optional().nullable(),
    }),
    meta: z.any().optional(),
  }),
});

// Esquemas para empresas
export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
  created_at: true,
  updated_at: true,
  webhook_token: true, // Será gerado automaticamente
});

export const updateCompanySchema = createInsertSchema(companies).omit({
  id: true,
  created_at: true,
  updated_at: true,
  webhook_token: true, // Não permitir atualizar o token
});

export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type UpdateCompany = z.infer<typeof updateCompanySchema>;
export type Company = typeof companies.$inferSelect;

export type InsertStage = z.infer<typeof insertStageSchema>;
export type UpdateStage = z.infer<typeof updateStageSchema>;
export type Stage = typeof stages.$inferSelect;

export type InsertLead = z.infer<typeof insertLeadSchema>;
export type UpdateLead = z.infer<typeof updateLeadSchema>;
export type Lead = typeof leads.$inferSelect;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type ChatwootWebhookData = z.infer<typeof chatwootWebhookSchema>;

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});
