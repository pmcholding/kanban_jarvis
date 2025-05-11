import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

// Define possible lead statuses
export const LeadStatus = {
  NEW: "Novo Lead",
  CONTACTED: "Contato Iniciado",
  MEETING: "Reunião Agendada",
  LOST: "Lead Perdido",
} as const;

export type LeadStatusType = typeof LeadStatus[keyof typeof LeadStatus];

// Define leads table
export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  email: text("email").default(""),
  phone: text("phone").default(""),
  status: text("status").notNull().default(LeadStatus.NEW),
  notes: text("notes").default(""),
  chat_url: text("chat_url").default(""),
  created_at: timestamp("created_at").defaultNow(),
  updated_at: timestamp("updated_at").defaultNow(),
});

// Create Zod schema for inserting leads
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
  payload: z.object({
    conversation: z.object({
      id: z.number(),
    }),
    contact: z.object({
      name: z.string().optional().nullable(),
      email: z.string().optional().nullable(),
      phone_number: z.string().optional().nullable(),
    }),
  }),
});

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
