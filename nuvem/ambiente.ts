export interface Ambiente {
  PROCESSADOR?: DurableObjectNamespace;
  TERMOS_01?: D1Database;
  TERMOS_02?: D1Database;
  BANCO: D1Database;
  ASSETS: Fetcher;
  SUPABASE_URL?: string;
  SUPABASE_CHAVE_PUBLICA?: string;
  SUPABASE_CHAVE_SECRETA?: string;
  EMISSOR_ACCESS?: string;
  AUDIENCIA_ACCESS?: string;
  EQUIPE?: string;
  ANIMAIS_ESCRITA?: string;
  ANIMAIS_PONTE_URL?: string;
  SHEETS_MODE?: string;
  SHEETS_BRIDGE_URL?: string;
  SHEETS_SHARED_SECRET?: string;
}
