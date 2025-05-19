import { db } from "./db";
import { sql } from "drizzle-orm";

/**
 * Função para verificar se uma coluna existe em uma tabela
 */
async function columnExists(tableName: string, columnName: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT column_name 
    FROM information_schema.columns 
    WHERE table_name = ${tableName} AND column_name = ${columnName}
  `);
  return result.rows.length > 0;
}

/**
 * Função para adicionar a coluna account_id a uma tabela se ela não existir
 */
async function addAccountIdColumn(tableName: string): Promise<boolean> {
  try {
    const exists = await columnExists(tableName, 'account_id');
    
    if (!exists) {
      console.log(`Adicionando coluna account_id à tabela ${tableName}...`);
      // Usando try/catch porque algumas versões do PostgreSQL podem ter comportamento diferente
      try {
        await db.execute(sql`
          ALTER TABLE ${sql.identifier(tableName)} 
          ADD COLUMN account_id TEXT NOT NULL DEFAULT '1'
        `);
      } catch (error) {
        console.log(`Tentando método alternativo para adicionar coluna a ${tableName}...`);
        await db.execute(sql`
          ALTER TABLE ${sql.identifier(tableName)} 
          ADD COLUMN IF NOT EXISTS account_id TEXT
        `);
        await db.execute(sql`
          UPDATE ${sql.identifier(tableName)}
          SET account_id = '1'
          WHERE account_id IS NULL
        `);
        await db.execute(sql`
          ALTER TABLE ${sql.identifier(tableName)}
          ALTER COLUMN account_id SET NOT NULL
        `);
      }
      console.log(`✅ Coluna account_id adicionada à tabela ${tableName}`);
      return true;
    } else {
      console.log(`Coluna account_id já existe na tabela ${tableName}`);
      return false;
    }
  } catch (error) {
    console.error(`Erro ao adicionar coluna account_id à tabela ${tableName}:`, error);
    return false;
  }
}

/**
 * Função principal para atualizar o schema do banco de dados
 */
export async function updateSchema(): Promise<boolean> {
  try {
    // Verificar conexão com o banco de dados
    const testConnection = await db.execute(sql`SELECT 1 as test`);
    if (testConnection.rows.length === 0) {
      console.error("Não foi possível conectar ao banco de dados");
      return false;
    }
    
    console.log("Conexão com o banco de dados estabelecida com sucesso");
    
    // Adicionar coluna account_id às tabelas
    const stagesUpdated = await addAccountIdColumn('stages');
    const leadsUpdated = await addAccountIdColumn('leads');
    
    if (stagesUpdated || leadsUpdated) {
      console.log("✅ Schema atualizado com novas colunas account_id");
    } else {
      console.log("Schema já estava atualizado, nenhuma alteração necessária");
    }
    
    // Tudo concluído com sucesso
    return true;
  } catch (error) {
    console.error("❌ Erro durante a atualização do schema:", error);
    return false;
  }
}