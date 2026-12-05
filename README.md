# Pin Liga

Jogo de futebol de pinos em 3D para celular (na horizontal), feito com HTML + JavaScript + Three.js. Não precisa de instalação nem de build.

**Jogar:** https://faria4.github.io/pin-liga/

## Como jogar

- **Arraste em qualquer lugar da tela** para girar a câmera 360° ao redor da bola. A bola sai na direção para onde a câmera aponta.
- **Mira:** a linha no chão mostra a direção (fica verde quando aponta para o gol) e os pontos amarelos mostram a trajetória com a força atual: o anel amarelo é onde a bola quica e o anel final é onde ela para (verde = gol, laranja = bate num pino, vermelho = sai). Arraste devagar para ajuste fino ou use os botões ◀ ▶.
- A **barra de força** sobe e desce rápido. Toque em **CHUTAR** (ou aperte espaço) no momento certo. Quanto mais força, mais longe e mais alto a bola vai.
- Cada time tem **2 toques** por posse. Todas as bolas paradas têm **1 toque só**: saída de bola (início do jogo e depois de cada gol), lateral, escanteio e tiro de meta. O próximo chute só é liberado quando a bola para.
- Só os pinos do time que está defendendo se mexem, tentando bloquear a trajetória da bola. O goleiro anda de um lado para o outro.
- **Lateral, escanteio e tiro de meta** seguem o último toque. O gol só vale quando a bola cruza a linha por completo.
- Cada partida tem 1min30s. O relógio só corre com a bola em movimento.
- **Gol de ouro:** quando um jogo precisa de vencedor (final, ou volta de mata-mata empatada no agregado), o jogo continua até alguém marcar.

## Modos

- **Carreira**: escolha um time da Série A ou B e jogue as 38 rodadas do Brasileirão.
  - Série A: 1º–4º vão para a Libertadores, 5º–10º para a Sul-Americana e 17º–20º caem.
  - Série B: 1º–4º sobem.
  - Depois do campeonato vem a Copa do Brasil, e a Libertadores ou a Sul-Americana se você se classificou. Depois disso começa a próxima temporada.
  - Dá para ter várias carreiras e apagar as que não quiser.
  - **Transferência:** durante o Brasileirão (Série A ou B), você pode assumir qualquer outro clube das duas séries e continuar a carreira com ele. Títulos e histórico continuam. Durante as copas não dá para trocar.
  - Desempate na tabela: pontos, saldo de gols, vitórias, gols marcados, gols sofridos (menos é melhor) e, se ainda empatar, sorteio.
- **Torneios**: Copa do Brasil, Libertadores e Sul-Americana avulsas.
  - Cada uma tem 32 times. Na fase de grupos são 8 grupos de 4, em turno único.
  - Oitavas, quartas e semifinal são em ida e volta, sem gol qualificado. A final é em jogo único.
- **Amistoso**: qualquer time contra qualquer time.

Cada time joga em casa num estádio simples, inspirado no estádio real do clube. É só decoração e não interfere no jogo.

## Times e níveis

São 107 clubes: Série A, Série B e clubes de Argentina, Uruguai, Paraguai, Chile, Colômbia, Equador, Peru, Bolívia e Venezuela. Aparecem só as iniciais e cores aproximadas, sem escudos nem marcas.

Cada clube tem um **nível do time** (precisão dos chutes e velocidade da defesa) e um **nível do goleiro** (velocidade), de 0 a 100. O jogo pede para você conferir os níveis antes de começar uma carreira ou um torneio. Os jogos entre a CPU são simulados a partir desses níveis: o mais forte tende a ganhar, mas pode haver zebra.

## Rodar localmente

```
python -m http.server 8000
```

Depois abra `http://localhost:8000`.

## Simulador de partidas (para ajustar a IA)

A pasta `tools/` roda partidas CPU x CPU no Node, sem gráficos, com a mesma física, regras e IA do jogo. Os valores das bolas paradas usados pela IA (`VALUES` em `js/game.js`) foram medidos com ele.

```
node tools/batch.mjs 100 0 0 --out partidas.json   # 100 partidas, níveis sorteados entre 45 e 95
node tools/values.mjs partidas.json                # quanto vale cada situação (lateral, escanteio, tiro de meta...)
```
