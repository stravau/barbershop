# Pendente: entrar com Face ID e Google

Este branch (`face-id-google`) tem o login com Face ID / impressão digital (passkeys) e
"Continuar com Google", incluindo o "És tu?" quando o email do Google já tem conta.
Ainda **não está no `main`** porque muda a base de dados.

## Antes de juntar ao `main` (obrigatório)

O branch acrescenta à base de dados:

- a tabela `ClientPasskey`;
- a coluna `Client.googleLinkedAt`.

Se o código for para produção sem isto, **tudo o que lê clientes dá erro**: marcações,
conta e admin. Só se acrescenta: nada é apagado nem alterado.

Escolhe uma opção:

**A. À mão, uma vez (mais simples)**

1. No Vercel: Project → Settings → Environment Variables → copiar `DATABASE_URL` (Production).
2. Neste branch, numa máquina com o projeto instalado (`npm ci`):

   ```sh
   DATABASE_URL="<o valor copiado>" npx prisma db push
   ```

   Deve dizer "Your database is now in sync". Se falar em perda de dados, **parar** e
   não confirmar.
3. Juntar ao `main` e fazer push. O Vercel publica.

**B. Automático em cada deploy**

Em `package.json`, acrescentar
`"vercel-build": "prisma db push --skip-generate && next build"`.
O Vercel passa a aplicar sozinho, em cada deploy, as alterações da base de dados que só
acrescentam (recusa as que apagariam dados). Atenção: os deploys de Preview usam a
mesma base de dados.

## Google (opcional; sem isto o botão do Google não aparece)

1. console.cloud.google.com → criar projeto → APIs e serviços → Ecrã de consentimento
   OAuth (Externo, nome "Tarzan's Barbershop").
2. Credenciais → Criar credenciais → ID de cliente OAuth → Aplicação Web.
3. URIs de redirecionamento autorizados:
   - `https://tarzansbarbershop.com/api/conta/google/callback`
   - `http://localhost:3000/api/conta/google/callback` (para testar localmente)
4. No Vercel (Production): `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`.

## Depois do deploy, testar

- Na conta, no telemóvel: o cartão "Entra mais depressa" → **Ativar Face ID**.
- Terminar sessão → Entrar → **Entrar com Face ID**: deve entrar sem código.
- Os meus dados → "Entrar sem código": aparece o dispositivo, com **Remover**.
- Com o Google configurado: **Continuar com Google** com um email que já tenha conta →
  "És tu?" → **Sim, sou eu** → entra na conta certa.
- As passkeys ficam presas ao domínio: as feitas em `tarzansbarbershop.com` não funcionam
  em `www.tarzansbarbershop.com`. Convém que um dos dois redirecione para o outro.

## Outras pendências (fora deste branch)

- **Emails:** saem pelo Gmail (`GMAIL_USER` / `GMAIL_APP_PASSWORD` no Vercel). Para
  saírem de `@tarzansbarbershop.com`, o domínio tem de ficar na conta Namecheap de quem
  gere o site (a transferência ficou pendente) e ser verificado no Resend.
- **Chave do Resend:** apagar a que foi partilhada numa conversa e criar uma nova.
- **Cartões:** a classe `bg-card` não tem cor definida no tema (`--color-card`), por
  isso os cartões são transparentes. Definir essa cor mudaria o aspeto de todos.
