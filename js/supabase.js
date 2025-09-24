// js/supabase.js

// Substitua 'SUA_URL_DO_PROJETO' e 'SUA_CHAVE_ANON' pelas suas credenciais
const SUPABASE_URL = 'https://vsntszdtbxqyavhexian.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZzbnRzemR0YnhxeWF2aGV4aWFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUyNzI3NzcsImV4cCI6MjA3MDg0ODc3N30.3AK-EcRJaevCcRR0GM67QNPhx7yzaVtAijA2dI_ocEo'; // <-- Coloque sua chave aqui

window.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);