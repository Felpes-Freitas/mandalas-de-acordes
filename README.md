# Mandalas de acordes

Um instrumento harmônico no navegador. Cada mandala é um grafo de acordes em
anéis, e você toca passeando por ele: toque num acorde para ouvir, arraste
para deslizar entre acordes, e entre por portais para modular de tonalidade.

Sem dependências e sem etapa de build: HTML, CSS e módulos JavaScript puros,
com som sintetizado pela Web Audio API.

## Rodando

Módulos ES não carregam por `file://`, então sirva a pasta com qualquer
servidor estático:

```bash
npm start              # python3 -m http.server 5173
# ou
npx serve .
```

e abra <http://localhost:5173>. Para os testes (Node 20+):

```bash
npm test
```

## As mandalas

| Mandala | Níveis | O que mostra |
| --- | --- | --- |
| Ciclo de quintas | 3 | Maiores, relativas menores e o vii° de cada tonalidade |
| Dominantes secundários | 3 | Os 24 acordes, o V7 de cada um e o diminuto que o substitui |
| Campo harmônico | 3 | Os 7 graus em quintas descendentes, dominantes secundários e empréstimos do menor paralelo |
| ii–V–I do jazz | 4 | ii m7 → V7 ou subV7 → IΔ em todas as tonalidades |
| Neo-Riemann | 2 | Transformações P, L e R e os sistemas hexatônicos |
| Portais diminutos | dinâmica | O campo da tonalidade com satélites; o diminuto do centro abre portais para 4 tonalidades |

### Portais diminutos

O anel tem I, ii, IV, vi, V e iii no sentido horário a partir do norte, com o
vii ø no centro. Para fora de cada acorde ficam as versões com sétima maior e
sétima menor; para dentro, a mesma fundamental com a qualidade trocada.

Tocar no centro abre os portais. O B°7 tem quatro nomes enarmônicos
(B°7 = D°7 = F°7 = G#°7), cada um sensível de uma tônica: C, Eb, F# e A.
Três delas ficam nos cantos, e o quarto canto é o menor paralelo (Dó menor
harmônico, onde o B°7 nasce). Tocar num acorde de um canto modula: o círculo
antigo some e a câmera viaja até o novo. O caminho de volta sempre aparece no
canto oposto ao da ida.

## Como tocar

- **Tocar e manter** (padrão): um toque liga o acorde e ele continua soando.
  Arrastar move o *ponto de foco* pelo espaço: o som é a mistura dos acordes
  ao redor. Ao soltar, o som fica onde o foco parou. Dá para pegar o marcador
  de foco de novo e continuar arrastando. Tocar em outro acorde faz a transição
  até ele; tocar no acorde que está soando desliga.
- **Segurar**: o acorde soa enquanto o dedo está apertado.
- **Deslizar notas**: cada uma das 5 vozes escorrega até a nota correspondente
  do próximo acorde.
- **Misturar volume**: os acordes soam juntos, com volume proporcional ao peso.
- **Seguir linhas**: arrastando sobre uma ligação, o som fica só entre as duas
  pontas dela, ignorando acordes que estejam por perto.
- **Distância inteligente**: a duração da transição por toque cresce com a
  distância entre os acordes; o controle de duração vira um multiplicador.

Os ajustes ficam salvos no navegador (`localStorage`).

## Estrutura

```
index.html          marcação do app
styles.css          visual
src/
  main.js           liga tudo: estado, foco sonoro, gestos → som e desenho
  theory.js         nomes de notas, qualidades, voicings
  graph.js          classe Graph: nós em coordenadas polares e ligações com geometria
  blend.js          ponto do plano → pesos de acordes (proximidade ou "seguir linhas")
  camera.js         pan/zoom por transform na GPU, com commit no viewBox
  renderer.js       SVG com atualização incremental dos destaques
  input.js          gestos (toque, arraste, pinça, roda), processados por quadro
  settings.js       ajustes persistidos e painel
  theme.js          cores por tipo de acorde
  audio/
    synth.js        contexto de áudio, filtro, reverb e a voz de acorde
    engine.js       modos de transição glide e mix
  maps/
    index.js        registro das mandalas
    *.js            uma mandala por arquivo
test/               testes com node:test
```

## Desempenho

- **Câmera:** durante o pan e o zoom o SVG não é redesenhado. A camada que o
  contém recebe só um `transform` CSS (composição na GPU). Quando o gesto para,
  o estado vira o novo `viewBox` em um único redesenho nítido.
- **Um trabalho por quadro:** eventos de ponteiro só guardam posições; som,
  destaques e câmera são atualizados uma vez por `requestAnimationFrame`.
- **Destaques incrementais:** o renderer guarda referências aos elementos e só
  altera os que mudaram de estado, sem reconstruir o SVG.
- **Cursor em camada própria:** o marcador de foco fica num SVG separado, então
  movê-lo não invalida o desenho do grafo.

## Criando uma mandala

Crie `src/maps/minha.js` e registre em `src/maps/index.js`:

```js
import { Graph } from '../graph.js';

export default {
  id: 'minha',                 // vai para a URL (#minha)
  label: 'Minha mandala',      // nome no seletor
  center: 'subtítulo',         // texto no centro em repouso
  about: 'Explicação no painel de ajustes.',
  usesKey: false,              // true mostra o seletor de tonalidade

  build(key) {
    const g = new Graph();
    g.ring(300);
    // g.add(nome, tipo, fundamental, qualidade, raio, ângulo, raioDoNó, extras)
    const c = g.add('C', 'maj', 0, 'maj', 300, -90, 30);
    const f = g.add('F', 'maj', 5, 'maj', 300, 30, 30);
    const gg = g.add('G7', 'dom', 7, 'dom', 300, 150, 30);
    g.arc(c, f);
    g.line(gg, c);                      // seta de G7 para C
    g.line(f, gg, { kind: 'dash', both: true });
    return g;
  },
};
```

Tipos (cor): `maj`, `min`, `dom`, `dim`, `aug`. Qualidades: veja `QUALITY` em
`src/theory.js`. Mandalas dinâmicas podem implementar `reset(key)`,
`origin()`, `onPress(node)` e `onCommit(node)`, devolvendo
`{ rebuild, ghost, fly: { x, y, width } }` (veja `maps/portais.js`).
