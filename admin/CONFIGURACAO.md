# 🔧 Configuração do caderno (para quem administra)

Isto é feito **uma vez só**, leva uns 20 minutos e liga o "carteiro": a automação que recebe as receitas enviadas e grava no caderno.

```
Pessoa + IA  ──link já preenchido──▶  Google Forms  ──Apps Script──▶  GitHub (receitas/ + INDICE.md)
```

- As pessoas **não precisam de conta**. Elas só tocam em "Enviar" no formulário.
- A senha do GitHub fica guardada **só** no Apps Script, na sua conta Google. Nunca coloque essa senha em nenhum arquivo do repositório: ele é público.
- O script **cria o formulário sozinho** e grava o link de envio dentro do `INSTRUCOES.md`.

---

## Passo 0: `main` como branch padrão

As receitas são publicadas na branch `main`.

1. Abra https://github.com/lealhenriquefernando/receitas-compartilhadas/settings
2. Em **Default branch**, clique no ícone ⇄, escolha **main** e confirme em **Update** e depois **I understand, update the default branch**.

(Se a `main` já aparecer como padrão, pule este passo.)

## Passo 1: Criar a senha de acesso do GitHub (token)

1. Abra https://github.com/settings/personal-access-tokens/new
2. Preencha:
   - **Token name:** `caderno-de-receitas`
   - **Expiration:** escolha a maior validade disponível e **anote a data** (veja "Manutenção").
   - **Repository access:** **Only select repositories** → escolha **receitas-compartilhadas**.
   - **Permissions:**
     1. Clique em **+ Add permissions** (canto direito do quadro).
     2. Busque e marque **Contents**, depois clique fora da lista.
     3. Na linha **Contents** que aparece, troque **Read-only** por **Read and write**.
     4. Uma linha **Metadata (Read-only)** pode aparecer sozinha. É obrigatória, deixe como está. Não adicione mais nada.
     5. O quadro deve mostrar **Repositories 2** e **Account 0**.

     (Em versões antigas da tela: **Repository permissions → Contents → Read and write**.)
3. Clique em **Generate token** e **copie** o token (começa com `github_pat_`). Ele só aparece uma vez.

## Passo 2: Criar o Apps Script

1. Abra https://script.google.com e clique em **Novo projeto**.
2. Clique em **Projeto sem título** no topo e renomeie para `Caderno de Receitas`.
3. Apague tudo que estiver no arquivo `Código.gs`.
4. Cole o conteúdo inteiro de [`admin/apps-script/Codigo.gs`](apps-script/Codigo.gs). Para pegar o texto puro, abra o arquivo no GitHub e clique no botão **Copy raw file** (ícone de duas folhas).
5. Salve: clique no **ícone de disquete** 💾 (à direita das setas de desfazer/refazer, acima do código) ou aperte **Ctrl + S**. O aviso "Mudanças não salvas" some.
   ⚠️ **Não clique em "Implantar"**: não é necessário.

## Passo 3: Guardar a senha e o código do grupo

1. No menu da esquerda, clique em ⚙️ **Configurações do projeto**.
2. Role até **Propriedades do script** e clique em **Adicionar propriedade do script** duas vezes:

| Propriedade | Valor |
|---|---|
| `GITHUB_TOKEN` | o token copiado no Passo 1 |
| `CODIGO_GRUPO` | a palavra secreta do grupo (ex.: `pao-de-mel`). Maiúsculas e acentos não importam. |

3. Clique em **Salvar propriedades do script**.

## Passo 4: Testar a conexão

1. Volte ao **Editor** (ícone `< >` na esquerda).
2. No topo, ao lado de **Depurar**, escolha a função **`testarConexao`** e clique em ▶️ **Executar**.
3. Na primeira vez o Google pede autorização:
   - Clique em **Revisar permissões** e escolha sua conta.
   - Vai aparecer *"O Google não verificou este app"*. Isso é normal, porque o app é seu. Clique em **Avançado** → **Acessar Caderno de Receitas (não seguro)** → **Permitir**.
4. Embaixo deve aparecer: `✅ Conexão com o GitHub funcionando.`

## Passo 5: Configurar

1. Escolha a função **`configurar`** e clique em ▶️ **Executar**. Autorize de novo se pedir.
2. O script vai:
   - criar o formulário **"Caderno de Receitas Compartilhadas: enviar receita"** no seu Google Drive;
   - ligar o envio automático;
   - gravar o link de envio no `INSTRUCOES.md` do GitHub.
3. Embaixo devem aparecer `✅ Tudo pronto!` e o link do formulário.

## Passo 6: Teste de verdade

1. Abra uma IA e cole a frase do [README](../README.md#passo-2-copie-e-cole-esta-frase).
2. Envie uma receita de teste até o fim (tocar em **Enviar**).
3. Em até 1 minuto ela deve aparecer em `receitas/<grupo>/<subcategoria>/` e no [`INDICE.md`](../INDICE.md).
4. Apague a receita de teste: abra o arquivo no GitHub → **⋯** → **Delete file**. Depois edite o `INDICE.md` (✏️) e apague a linha dela.

## Passo 7: Convidar pessoas

Mande o [guia de bolso](../convite/guia-de-bolso.txt) pelo WhatsApp, com o **código do grupo** preenchido. Quem já participa pode repassar para novas pessoas.

---

## 🧰 Manutenção

| Situação | O que fazer |
|---|---|
| **O código do grupo vazou** | Troque `CODIGO_GRUPO` nas Propriedades do script e mande o código novo para o grupo. Vale na hora. |
| **Receita enviada com código errado** | Você recebe um **e-mail** com a receita. Ela não é publicada. Se for de alguém do grupo, publique à mão ou peça para reenviar. |
| **Deu erro ao publicar** | Você também recebe um **e-mail** com o erro e a receita. |
| **O token venceu** | Os envios começam a falhar e chegam e-mails de erro. Gere um novo token (Passo 1) e troque o `GITHUB_TOKEN`. |
| **Apagar ou corrigir uma receita** | Edite (✏️) ou apague (**⋯ → Delete file**) o arquivo no GitHub, e ajuste a linha no `INDICE.md`. |
| **Alguém fez estrago** | Todo envio fica no histórico (**Commits**). Dá para desfazer qualquer mudança. Troque o código do grupo. |
| **Mudar as regras da IA** | Edite o `INSTRUCOES.md`. **Não apague** as linhas `<!-- FORMULARIO:INICIO -->` e `<!-- FORMULARIO:FIM -->`. Todo mundo recebe a versão nova na próxima conversa. |
| **Mudar as perguntas do formulário** | Evite. Se mudar, rode `configurar` de novo para atualizar o link de envio. |

### Observações
- Receitas muito longas podem gerar um link grande demais. Nesse caso a IA orienta a pessoa a copiar e colar no formulário à mão.
- O índice pode levar alguns minutos para aparecer atualizado para a IA, por causa do cache do GitHub.

---

## Quando mudar a lista de categorias

As categorias ficam em três lugares, que precisam estar iguais:

1. `_data/categorias.yml`: botões do site.
2. `CATEGORIAS` em `admin/apps-script/Codigo.gs`: lista do formulário e pasta onde a receita é salva.
3. Seção 3 e tabela de categorias da seção 6 do `INSTRUCOES.md`: o que a IA usa.

Depois de mudar o código no repositório, atualize o Apps Script:

1. Abra o projeto do Apps Script.
2. Apague o conteúdo do `Codigo.gs` de lá e cole o novo `admin/apps-script/Codigo.gs` inteiro. Salve.
3. Escolha a função **`configurar`** e toque em **Executar**. Ela troca as opções da pergunta **Categoria** do formulário pela lista nova e atualiza o link de envio no `INSTRUCOES.md`.
4. Confira no formulário se a pergunta **Categoria** mostra as opções novas (ex.: "Salgados › Acompanhamentos").

Receitas que já estão no caderno não mudam de pasta sozinhas: mova à mão, se precisar.
