# Ritmo · Organizador pessoal

MVP de uso individual, desenhado para iPhone 16 e utilizável no navegador em outras telas. Português do Brasil, sem conta, sem API e sem dependências em tempo de execução.

- **Hoje:** saudação pela hora local, próximo horário e progresso, com nome e frase de abertura em Configurações.
- **Calendário:** Dia, Semana (três colunas por vez no celular) e Mês. Toque na grade ou no + e ajuste data, início e duração em **Quando**. Compromissos sobrepostos avisam, mas não bloqueiam o salvamento.
- **Rotinas:** crie responsabilidades e organize tarefas e lembretes. O cronograma capilar tem etapas de hidratação, nutrição e reconstrução, com horários escolhidos pela pessoa.
- **Área do ciclo:** registre datas manualmente, exclua registros e escolha um aviso discreto. O histórico não aparece no calendário. Não há previsão de ciclo.

## Executar e testar

Node.js 20 ou superior. Nenhuma variável de ambiente é necessária.

```sh
npm test
npm run dev
```

Acesse http://localhost:4173. Para testar o cache offline, gere o pacote final e sirva `dist/`: `npm run build` e depois `RITMO_SERVE_DIST=1 npm run dev` (sintaxe Bash).

## Publicar na Vercel

Importe este repositório e use a pasta raiz. O `vercel.json` já declara o preset **Other**, o comando `npm run build` e a saída `dist`. Não são necessárias credenciais nem variáveis de ambiente.

No iPhone, abra o endereço HTTPS **no Safari**. Em **Rotinas → Instalar Ritmo**, siga as instruções de **Compartilhar → Adicionar à Tela de Início**. Ative a opção para abrir como app da web, se disponível. Em navegadores que oferecem um instalador, o botão aciona o diálogo do próprio navegador.

## Dados e lembretes

Os dados ficam em `localStorage` para a origem e o contexto de navegação. Não há dados reais de exemplo, conta, analytics, telemetria ou upload. A área do ciclo fica separada na interface, mas **não é protegida por senha**. Quem tem acesso ao mesmo contexto do navegador pode abrir o app. Limpar o armazenamento local, mudar de domínio ou de navegador pode fazer os dados deixarem de aparecer. Para evitar confusão, instale antes de registrar dados reais e abra sempre pelo mesmo endereço/ícone.

O app rejeita gravações de abas com dados desatualizados; volte para revisar o estado mais recente antes de repetir uma edição. Em navegadores compatíveis, a gravação também é serializada entre abas. Se estiver migrando da versão anterior, feche abas antigas do Ritmo antes de voltar a usar.

O cache do service worker guarda apenas a interface e os arquivos estáticos. Após o primeiro carregamento bem-sucedido, o pacote final pode funcionar offline. Lembretes aparecem **dentro do Ritmo**, inclusive o aviso discreto do ciclo. Não há push, notificação de tela bloqueada, e-mail nem execução agendada com o app fechado.

## Código

- `public/src/domain.mjs`: calendário, recorrência, lembretes e regras de data.
- `public/src/storage.mjs`: persistência versionada e validação local.
- `public/src/ui.mjs` e `app.mjs`: telas, navegação e interações.
- `public/sw.js` e `scripts/build.mjs`: pacote offline com cache versionado.
- `test/`: calendário, persistência, recorrência e privacidade das vistas.

Fonte Inter distribuída sob a [OFL](public/assets/OFL-Inter.txt).

### Dias personalizados, cópias e notas

- Em **Repetir → Dias específicos da semana**, marque os dias. O primeiro dia válido é igual ou posterior à data inicial da atividade.
- Abra uma atividade salva e escolha **Copiar para outros dias**. Marque até 31 datas: cada cópia é independente, avulsa e começa em aberto. Se a mesma atividade já existir naquela data, ela não é duplicada.
- Em **Notas**, crie anotações com texto, etiqueta, favorito e checklist. A busca considera todos esses campos. Notas também ficam no armazenamento local do aparelho.
- Uma nota pode ser **avulsa** ou vinculada a qualquer tarefa ou lembrete. Em uma atividade já salva, **Notas desta atividade** lista as notas e permite adicionar outra. Pelo caderno, use **Vincular atividade** para pesquisar por nome.
- Em atividades recorrentes, você pode anotar para um dia específico ou para a série inteira. As duas entradas abrem a mesma nota. Se excluir a atividade, a nota continua no caderno como avulsa. Cópias de atividades não levam as notas originais.

### Organização do dia e da semana

- Em **Hoje**, escolha até três prioridades. **Ficou pendente** mostra tarefas avulsas atrasadas e a ocorrência passada mais recente de cada rotina (janela de 30 dias). Reagendar uma ocorrência não mexe nas próximas repetições nem descarta suas notas.
- Abra **Caixa de entrada** em Hoje e capture algo sem horário. Ao organizar, transforme em tarefa, compromisso (com horário) ou nota. Tarefas podem ficar em **Em breve** ou **Algum dia** sem ocupar o calendário nem aparecer como atraso.
- Em **Calendário → Planejar semana**, compare a quantidade de atividades nos sete dias e encaixe uma pendência no dia selecionado. Reagendamentos preservam o horário e avisam sobre sobreposições.
- Em **Rotinas → Modelos de rotina**, crie ou reutilize um modelo e personalize a atividade antes de salvar. Um ritual é uma atividade com passos; cada ocorrência tem seu próprio progresso.
- **Hoje → Fechar o dia** permite decidir o que fica pendente, vai para amanhã ou fica em Em breve. Sair sem salvar não move nada.

As mudanças continuam locais, sem backend, sincronização ou notificações do celular.

O formato local passa para a versão 2 ao abrir o Ritmo atualizado, mantendo a mesma chave e preservando os dados da versão 1. Uma aba antiga não deve gravar sobre os dados migrados. Se a versão antiga estiver aberta, feche-a e reabra o Ritmo sem limpar os dados do navegador. Um rollback para código que só lê a versão 1 não abre dados já migrados.

### Rotinas → Cardápio e mercado

- Cadastre as refeições ou importe um PDF com texto selecionável (até 10 MB / 30 páginas). O PDF.js é servido pelo próprio Ritmo e carregado apenas ao importar. A leitura usa os bytes já no aparelho: sem upload, serviço de IA, OCR ou armazenamento do PDF original.
- Na revisão, escolha as refeições. Alternativas reconhecidas podem ser selecionadas; observações por refeição e observações gerais permanecem no cardápio, com página do PDF. O que não puder ser estruturado fica como texto de referência quando identificado, nunca como ingrediente adivinhado.
- Planeje as refeições nos dias desejados. Na lista, confira os itens com medida desconhecida, marque o que já tem e acompanhe as compras. São somados ingredientes de mesmo nome e unidade; os pesos cru/cozido não são convertidos e não há alteração de recomendações do plano.
- Os dados ficam no armazenamento deste navegador, sem sincronização. Não precisam de login. Para executar a versão com importador na primeira vez, instale as dependências com `npm ci`.

### Rotinas → Treinos

- Importe uma ficha em PDF com texto selecionável e exercícios numerados. A prévia mostra os treinos reconhecidos e sinaliza as páginas que não conseguiu ler. O arquivo original não é salvo nem enviado.
- As séries, repetições, cargas, pausas, instruções e links HTTPS são preservados quando identificados. A posição da anotação no PDF vincula cada link ao exercício correspondente. Links sem associação ficam separados; atalhos internos de páginas não viram links de exercícios.
- Os links só abrem fora do Ritmo quando você toca neles. É possível editar os endereços salvos e marcar exercícios feitos no dia. Sem sincronização, autenticação ou backend.
