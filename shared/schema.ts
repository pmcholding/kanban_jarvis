import { pgTable, text, serial, integer, boolean, timestamp, foreignKey } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Sistema de Administração
export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Empresas gerenciadas pelo administrador
export const companies = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").default(""),
  webhook_token: text("webhook_token").notNull().unique(), // Token personalizado para o webhook
  logo_url: text("logo_url").default(""),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
  created_by: integer("created_by").references(() => admins.id), // Admin que criou
});

// Define possible lead statuses (default values)
export const LeadStatus = {
  NEW: "Novo Lead",
  CONTACTED: "Contato Iniciado",
  MEETING: "Reunião Agendada",
  LOST: "Lead Perdido",
} as const;

export type LeadStatusType = typeof LeadStatus[keyof typeof LeadStatus];

// Define stages table
export const stages = pgTable("stages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").default(""),
  color: text("color").notNull().default("#4285F4"),
  order: integer("order").notNull(),
  company_id: integer("company_id").references(() => companies.id).notNull(), // Referência para a empresa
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
  position: integer("position").default(0), // Posição dentro da coluna
  notes: text("notes").default(""),
  chat_url: text("chat_url").default(""),
  company_id: integer("company_id").references(() => companies.id).notNull(), // Referência para a empresa
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Esquemas para autenticação e gerenciamento de admin
export const insertAdminSchema = createInsertSchema(admins).omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const updateAdminSchema = createInsertSchema(admins).omit({
  id: true,
  password: true,
  created_at: true, 
  updated_at: true,
}).partial();

export const loginSchema = z.object({
  username: z.string().min(3, "Usuário deve ter pelo menos 3 caracteres"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
});

// Esquemas para empresas
export const insertCompanySchema = createInsertSchema(companies).omit({
  id: true,
  webhook_token: true, // Será gerado automaticamente
  created_at: true,
  updated_at: true,
});

export const updateCompanySchema = createInsertSchema(companies).omit({
  id: true,
  webhook_token: true, // Não permitir alteração direta do token
  created_at: true,
  updated_at: true,
  created_by: true,
}).partial();

// Esquemas para estágios
export const insertStageSchema = createInsertSchema(stages).omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const updateStageSchema = createInsertSchema(stages).omit({
  id: true,
  company_id: true, // Não permitir mudar a empresa associada
  created_at: true,
  updated_at: true,
}).partial();

// Esquemas para leads
export const insertLeadSchema = createInsertSchema(leads).omit({
  id: true,
  created_at: true,
  updated_at: true,
});

export const updateLeadSchema = createInsertSchema(leads).omit({
  id: true,
  company_id: true, // Não permitir mudar a empresa associada
  created_at: true,
  updated_at: true,
}).partial();

// Esquema para webhook do Chatwoot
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

// Export dos tipos
export type Admin = typeof admins.$inferSelect;
export type InsertAdmin = z.infer<typeof insertAdminSchema>;
export type UpdateAdmin = z.infer<typeof updateAdminSchema>;
export type LoginCredentials = z.infer<typeof loginSchema>;

export type Company = typeof companies.$inferSelect;
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type UpdateCompany = z.infer<typeof updateCompanySchema>;

export type Stage = typeof stages.$inferSelect;
export type InsertStage = z.infer<typeof insertStageSchema>;
export type UpdateStage = z.infer<typeof updateStageSchema>;

export type Lead = typeof leads.$inferSelect;
export type InsertLead = z.infer<typeof insertLeadSchema>;
export type UpdateLead = z.infer<typeof updateLeadSchema>;

export type ChatwootWebhookData = z.infer<typeof chatwootWebhookSchema>;
