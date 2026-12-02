# Pin Liga

Jogo de futebol de pinos em 3D para celular (na horizontal), feito com HTML + JavaScript + Three.js. Não precisa de instalação nem de build.

## Como jogar

- **Arraste em qualquer lugar da tela** para girar a câmera 360° ao redor da bola. A bola sai na direção para onde a câmera aponta.
- A **barra de força** sobe e desce rápido. Toque em **CHUTAR** (ou aperte espaço) no momento certo. Quanto mais força, mais longe e mais alto a bola vai.
- Cada time tem **2 toques** por posse. O segundo chute só é liberado quando a bola para. Depois dos dois toques a posse passa para o adversário e os pinos voltam para a formação.
- Só os pinos do time que está defendendo se mexem, tentando bloquear a trajetória da bola. O goleiro anda de um lado para o outro.
- **Lateral**: se a bola sai direto, a posse é do adversário. Se ela bateu num pino adversário antes de sair, a posse continua com você (e vice-versa). Escanteio e tiro de meta seguem a mesma lógica.
- O gol só vale quando a bola cruza a linha por completo.
- Cada partida tem 1min30s. O relógio só corre com a bola em movimento.

## Liga

- 20 times, turno e returno (38 rodadas), com os confrontos sorteados.
- Antes de começar, você define o **nível do time** (precisão dos chutes e velocidade da defesa) e o **nível do goleiro** (velocidade) de cada clube, de 0 a 100. Dá para mudar depois em *Níveis*.
- Os jogos entre a CPU são simulados a partir desses níveis. O time mais forte tende a ganhar, mas pode haver zebra.
- Critérios da tabela: pontos (3/1/0), saldo de gols, gols marcados e gols sofridos.

Os clubes aparecem só com as iniciais e cores aproximadas, sem escudos nem marcas.

## Rodar localmente

```
python -m http.server 8000
```

Depois abra `http://localhost:8000`.
