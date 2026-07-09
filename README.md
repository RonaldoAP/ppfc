# PPFC — Site de Votação: Melhor Uniforme

Site estático com votação em tempo real via **Firebase Realtime Database**.

## Como configurar (5 min)

### 1. Criar projeto Firebase

1. Acesse [console.firebase.google.com](https://console.firebase.google.com)
2. Clique em **"Adicionar projeto"** → dê um nome (ex: `ppfc-votacao`) → crie
3. No menu lateral → **Realtime Database** → **Criar banco de dados**
   - Escolha a região mais próxima (ex: `us-central1`)
   - Modo de início: **"Começar no modo de teste"** (permite leitura/escrita por 30 dias)
4. Vá em **Configurações do projeto** (⚙️) → role até **"Seus aplicativos"** → clique em **`</>`** (Web)
5. Registre o app e copie o objeto `firebaseConfig`

### 2. Colar a configuração no site

Abra `app.js` e substitua o bloco `firebaseConfig` pelo copiado do Firebase:

```js
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "ppfc-votacao.firebaseapp.com",
  databaseURL: "https://ppfc-votacao-default-rtdb.firebaseio.com",
  projectId: "ppfc-votacao",
  storageBucket: "ppfc-votacao.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123...",
};
```

### 3. Adicionar imagens dos uniformes (opcional)

Crie a pasta `img/` e adicione as fotos com os nomes:
- `img/uniforme_1.jpg`
- `img/uniforme_2.jpg`
- `img/uniforme_3.jpg`
- `img/uniforme_goleiro.jpg`

Enquanto as imagens não existirem, o site exibe emojis como placeholder.

### 4. Personalizar os uniformes

Em `app.js`, edite o array `UNIFORMS` com os nomes e descrições corretos.

### 5. Publicar no GitHub Pages

```bash
git add .
git commit -m "site de votação PPFC"
git push
```

Em **Settings → Pages** → selecione o branch `main` → salve.

---

## Regras do Firebase (produção)

Quando quiser restringir o banco, substitua as regras em **Realtime Database → Regras** por:

```json
{
  "rules": {
    "votes": {
      ".read": true,
      "$uniform": {
        ".write": true,
        ".validate": "newData.isNumber() && newData.val() >= 0"
      }
    },
    "racha": {
      ".read": true,
      ".write": true
    }
  }
}
```

---

# ⚽ Pelada Certa — MVP de negócio nichado

> **A dor:** todo organizador de pelada/mensal briga com as mesmas 3 coisas no
> caos do grupo de WhatsApp — (1) *quem confirmou presença*, (2) *montar times
> equilibrados* sem treta, e (3) o pior: **banca a diária da quadra do próprio
> bolso** e fica cobrando o Pix de cada um. Os apps existentes ou pedem cadastro,
> ou não resolvem o dinheiro.

**O produto:** um link único, **sem cadastro**. O organizador cria o racha em
20 segundos, manda o link no grupo, a galera confirma presença em tempo real,
o app sorteia **times equilibrados por nível** e faz a **vaquinha da diária**
mostrando quem já pagou o Pix. Mesma filosofia (nome + link + realtime) do site
de votação de uniformes.

### Como usar

1. Abra **`pelada.html`** (ou publique junto no GitHub Pages: `.../pelada.html`).
2. Preencha nome, dia/hora, jogadores por time, valor da diária e sua chave Pix.
3. Clique em **Criar e gerar link** → copie o link e cole no grupo do zap.
4. Cada jogador abre o link, escolhe o nível (1–5 ★) e confirma presença.
5. Aba **Times** → escolha 2/3/4 times → **Sortear** (snake draft equilibra a força).
6. Aba **Caixa** → divide a diária por cabeça e marca quem já pagou o Pix.

O sorteio usa *snake draft* por nível: ordena por estrelas e distribui em zigue-zague,
o que mantém a soma de força dos times praticamente igual (ex.: 5-4-3-2-1 vs 5-4-3-2-1).

### Arquitetura

- **Realtime** via Firebase Realtime Database, no nó `racha/<id>` (adicione a
  regra acima). Cada pelada tem um `id` curto na URL (`pelada.html#abc123`).
- **Fallback local:** se o SDK do Firebase não carregar, o app cai para
  `localStorage` e segue funcional em um dispositivo.
- Só o **organizador** (quem criou, marcado no `localStorage`) sorteia times e
  marca pagamentos; qualquer um confirma a própria presença.

### Modelo de negócio (visão)

- **Grátis:** 1 pelada por vez, presença + sorteio + vaquinha.
- **Pro (assinatura):** peladas recorrentes, histórico financeiro, ranking de
  artilheiros/assistências, cobrança automática por Pix, lista de espera.
- **B2B white-label:** quadras/society alugam a ferramenta com a própria marca
  para reter clientes e organizar horários.
