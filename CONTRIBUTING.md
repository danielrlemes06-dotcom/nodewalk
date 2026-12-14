# Como contribuir com o Nodewalk

Obrigado pelo interesse! Este guia explica como adicionar um novo algoritmo de grafos ao visualizador.

## Rodando o projeto

    npm install
    npm run dev       # servidor de desenvolvimento
    npm test          # testes (Vitest)
    npm run lint      # ESLint
    npm run build     # build de produção

Antes de abrir um pull request, confirme que `lint`, `test` e `build` passam.

## Princípios da arquitetura

- Os algoritmos ficam em `src/core/` e são **TypeScript puro**, sem React.
- Um algoritmo é uma função **pura**: recebe o grafo e as opções e devolve uma lista de passos (`AlgorithmStep[]`).
- Cada passo é um **retrato completo** do estado visual (nós, arestas, estruturas auxiliares). É isso que permite voltar no tempo sem "desfazer" nada.
- A interface apenas reproduz a lista de passos.

## Adicionando um algoritmo

1. **Crie o arquivo** em `src/core/algorithms/` (por exemplo, `meuAlgoritmo.ts`). Use `bfs.ts` como modelo.
2. **Exporte um `AlgorithmDefinition`** (veja `src/core/algorithms/types.ts`) com:
   - `id`, `name` e `description`;
   - `summary` (2 a 3 frases sobre o que faz e quando usar) e `complexity` (por exemplo, `O(V + E)`), exibidos na aba "Sobre";
   - `pseudocode`: uma linha de texto por instrução;
   - `requires`: o que o algoritmo exige (`startNode`, `weighted`, `directed`, `targetNode`);
   - `run(graph, options)`: devolve os passos.
3. **Preencha o campo `line`** de cada passo com a linha (começando em 1) do `pseudocode` que ele representa; é o que destaca a linha na aba "Pseudocódigo".
4. **Use os helpers** de `src/core/algorithms/helpers.ts` (`buildBaseStates`, `snapshotStep`, `sortNeighbors`...) e `getNeighbors` de `src/core/utils`, e visite vizinhos em ordem estável para o resultado ser determinístico.
5. **Registre o algoritmo** em `src/core/algorithms/index.ts`.
6. **Escreva testes** (`meuAlgoritmo.test.ts`): grafos pequenos escritos à mão, casos de borda (grafo vazio, nó único, desconexo, direcionado) e `validateSteps` em todos os casos para garantir que nenhum passo referencia nós ou arestas inexistentes.
7. Rode `npm run lint`, `npm test` e `npm run build`.

## Convenções

- Sem `any`; comentários e mensagens ao usuário em português.
- Mensagens de cada passo curtas, explicando o que acontece e por quê.
- Commits no formato `tipo: descrição` (`feat`, `fix`, `test`, `docs`, `chore`).