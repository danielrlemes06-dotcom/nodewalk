# Nodewalk

Visualizador interativo de algoritmos de grafos: desenhe um grafo, escolha um algoritmo e acompanhe a execução passo a passo, com pseudocódigo, estruturas auxiliares e a possibilidade de voltar no tempo.

[![CI](https://github.com/danielrlemes06-dotcom/nodewalk/actions/workflows/ci.yml/badge.svg)](https://github.com/danielrlemes06-dotcom/nodewalk/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![React](https://img.shields.io/badge/React-19-61dafb)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-green)

**Acesse o site: https://nodewalk.vercel.app/**

![Demonstração do Nodewalk](docs/demo.gif)

## O que é

O Nodewalk nasceu como projeto de estudo da disciplina de Teoria dos Grafos. A ideia é tornar visível o que normalmente fica só no papel: a fila do BFS, a pilha do DFS, as distâncias do Dijkstra, os conjuntos que se fundem no Kruskal e a decisão do teste de planaridade, que quando falha mostra o subgrafo de Kuratowski (uma subdivisão de K5 ou K3,3).

## Funcionalidades

- **Editor de grafos:** criar, mover e apagar nós e arestas, editar pesos, alternar entre direcionado e não direcionado, ponderado e não ponderado, desfazer e refazer.
- **Seis algoritmos animados:** BFS, DFS, Dijkstra, Prim, Kruskal e teste de planaridade.
- **Player passo a passo:** play, pausa, avançar, voltar, barra de progresso e velocidades de 0,25x a 4x.
- **Pseudocódigo sincronizado:** a linha do passo atual fica destacada.
- **Estruturas auxiliares visíveis:** fila, pilha, fila de prioridade, distâncias, conjuntos disjuntos.
- **Grafos de exemplo** prontos para cada tipo de algoritmo.
- **Zoom e pan** no canvas, com suporte a toque.
- **Tema claro e escuro.**
- **Exportar e importar** o grafo em JSON, exportar como PNG e compartilhar por link (o grafo vai codificado na URL).

## Algoritmos

| Algoritmo | Complexidade | Nó inicial | Pesos | Grafo |
|---|---|---|---|---|
| BFS | O(V + E) | sim | não | qualquer |
| DFS | O(V + E) | sim | não | qualquer |
| Dijkstra | O((V + E) log V) | sim (destino opcional) | sim, não negativos | qualquer |
| Prim | O(E log V) | sim | sim | não direcionado |
| Kruskal | O(E log E) | não | sim | não direcionado |
| Planaridade (DMP) | polinomial | não | não | direção ignorada |

A explicação de cada um e a complexidade também aparecem na aba "Sobre" da própria aplicação.

## Decisões técnicas

- **Algoritmos em TypeScript puro, separados da interface.** Tudo que fica em `src/core` não conhece React. Isso permite testar cada algoritmo isoladamente e reaproveitá-los em outro contexto.
- **Um algoritmo é uma função pura que devolve uma lista de passos.** A interface só reproduz essa lista. Adicionar um algoritmo novo é escrever a função e registrá-la, sem mexer no player.
- **Cada passo é um retrato completo do estado visual.** Voltar no tempo vira só trocar o índice do passo, sem precisar "desfazer" nada. O custo é memória: cada passo guarda o estado inteiro, o que é confortável para grafos de demonstração e fica mais pesado em grafos grandes (veja as limitações).
- **SVG em vez de canvas.** Nós e arestas são elementos do DOM, o que facilita interação, estilo por tema e acessibilidade.
- **Planaridade pelo algoritmo DMP** (Demoucron, Malgrange e Pertuiset): trabalha com ciclos, fragmentos e faces, o que se presta bem à animação. Para grafos não planares, o subgrafo de Kuratowski é extraído removendo arestas uma a uma enquanto o grafo continua não planar; o que sobra é minimal e é classificado como subdivisão de K5 ou de K3,3.
- **Sem bibliotecas de grafos ou de visualização.** Fila de prioridade, union-find, conversão de coordenadas, zoom e codificação do link foram escritos do zero.

## Qualidade

- 272 testes automatizados em 26 arquivos (Vitest), incluindo testes de propriedade com grafos aleatórios reproduzíveis (por exemplo, o Dijkstra é comparado com um Bellman-Ford de referência e Prim e Kruskal devem dar o mesmo peso total).
- Cobertura do núcleo (`src/core`) medida com V8: 96,4% das linhas e 94,5% das instruções.
- Toda mudança passa por lint, testes e build no GitHub Actions.
- TypeScript em modo estrito, sem `any`.

## Como rodar

```bash
git clone https://github.com/danielrlemes06-dotcom/nodewalk.git
cd nodewalk
npm install
npm run dev        # servidor de desenvolvimento
npm test           # testes
npm run lint       # ESLint
npm run build      # build de produção
```

## Estrutura do projeto

```
src/
  components/        interface (canvas, painéis, controles, menu de arquivo)
  hooks/             estado do editor, player e tema
  data/              grafos de exemplo
  core/
    algorithms/      BFS, DFS, Dijkstra, Prim, Kruskal
      planarity/     DMP, blocos, verificações rápidas, Kuratowski
    player/          máquina de estados do player
    types/           tipos do grafo e dos passos
    utils/           fila de prioridade, union-find, viewport, link, arquivo JSON
```

Para adicionar um algoritmo, veja o [CONTRIBUTING.md](CONTRIBUTING.md).

## Limitações e próximos passos

- **Grafos grandes:** por guardar um retrato completo por passo, a geração dos passos cresce com o tamanho do grafo. Nos testes, um grafo de 200 nós e 400 arestas gera de 600 a 2 200 passos por algoritmo, dentro do que a interface suporta, mas o projeto é pensado para grafos de demonstração.
- **Extração de Kuratowski:** repete o teste de planaridade a cada aresta removida, então fica lenta em grafos não planares muito grandes.
- **Links de compartilhamento** são limitados a cerca de 8 KB; grafos maiores devem ser exportados em JSON. A compressão do link depende de APIs de navegadores recentes.
- Prim e Kruskal exigem grafo não direcionado, e o Dijkstra não aceita pesos negativos.
- Ideias futuras: Bellman-Ford, A*, fluxo máximo, componentes fortemente conexas e importação de lista de adjacência.

## Autor

**Daniel Rodrigues Lemes**
GitHub: [danielrlemes06-dotcom](https://github.com/danielrlemes06-dotcom) · LinkedIn: https://www.linkedin.com/in/daniel-lemes-527814379

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).

## Demonstração

Veja o Nodewalk em funcionamento:

![Demonstração do Nodewalk](docs/img/demonstracao1.gif)