"""Os testes cobrem só funções puras, mas importar os services cria os clientes
Supabase, que exigem essas variáveis. Valores fictícios bastam (nenhum teste
acessa a rede) e deixam a suíte rodar numa máquina sem .env."""
import os

_FAKE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.c2lnbmF0dXJl"

os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_KEY", _FAKE_KEY)
os.environ.setdefault("SUPABASE_SECRET_KEY", _FAKE_KEY)
