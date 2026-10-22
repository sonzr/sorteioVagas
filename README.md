# Sistema Web de Sorteio de Vagas de Garagem

Aplicação web moderna, autônoma e 100% offline para realização de sorteios de vagas de condomínio em assembleias presenciais ou virtuais.

---

## 🚀 Como Iniciar

Você pode abrir o sistema de duas maneiras simples:

1. **Opção Mais Prática (Recomendada):**  
   Dê um duplo clique no arquivo [`Iniciar_Sorteio.bat`](file:///c:/Users/evers/Documents/sorteioVagas/Iniciar_Sorteio.bat) ou abra diretamente o [`index.html`](file:///c:/Users/evers/Documents/sorteioVagas/index.html) com seu navegador preferido (Chrome, Edge, Firefox).

2. **Via Servidor Local Python (Opcional):**
   ```bash
   python -m http.server 8080
   ```
   E acesse `http://localhost:8080` no navegador.

---

## ⏱️ Estratégia dos 20 Minutos Máximos

No condomínio há **391 apartamentos** e **391 vagas**. Para garantir que o sorteio ao vivo não ultrapasse **20 minutos** (1.200 segundos), foram implementados os seguintes mecanismos:

1. **Metas de Tempo Pré-calculadas:**
   - **15 Minutos (Recomendado):** ~2,3s por sorteio. Ritmo ideal para assembleia (locutor anuncia o apartamento e a vaga com clareza).
   - **18 Minutos (Detalhado):** ~2,7s por sorteio (margem máxima segura abaixo dos 20 min).
   - **10 Minutos (Ágil):** ~1,5s por sorteio.
   - **5 Minutos (Turbo):** ~0,7s por sorteio.
   - **Instantâneo (1 segundo):** Gera todos os 391 resultados imediatamente.

2. **Modo em Baterias (6 por vez):**
   - Sorteia 6 apartamentos simultaneamente em cards na tela.
   - 391 vagas divididas em grupos de 6 = apenas **65 rodadas**, concluindo o sorteio em cerca de **8 a 10 minutos**!

3. **Trava de Segurança Automática (Watchdog):**
   - O cronômetro monitora em tempo real. Se o sorteio atingir 18 minutos decorridos e ainda restarem muitas vagas (devido a pausas da assembleia), o sistema acelera automaticamente a velocidade para não estourar o teto de 20 minutos.

4. **Botões de Segurança da Mesa:**
   - **⏸ Pausar / Continuar:** Pausa o sorteio e congela o cronômetro para esclarecimento de dúvidas.
   - **⚡ Finalizar Imediato:** Se a assembleia votar para concluir logo, preenche todas as vagas restantes instantaneamente.

---

## ♿ Regra de Prioridade PNE (Acessibilidade)

Preservando a lógica original do script [SorteioVagas.py](file:///c:/Users/evers/Documents/sorteioVagas/SorteioVagas.py):
- **Bloco A (Bloco 1):** Apartamentos PNE são sorteados e alocados nas vagas reservadas mais próximas do Bloco A (ex: Térreo).
- **Blocos B e C (Blocos 2 e 3):** Apartamentos PNE são sorteados e alocados nas vagas reservadas para os respectivos blocos.
- **Fase 1:** O sorteio PNE ocorre primeiro no telão com destaque visual em azul/ciano.
- **Fase 2:** O sorteio geral aloca os apartamentos e vagas restantes.

---

## 📊 Exportação e Impressão de Ata

- **Planilha Excel (`.xlsx`):** Botão "Baixar Excel (.xlsx)" gera a planilha offline com colunas formatadas (Ordem, Apartamento, Bloco, Andar, Vaga, Pavimento, Tipo e Observação).
- **Ata Oficial para Assinaturas:** Botão "Imprimir Ata" abre a folha padronizada com cabeçalho de assembleia, código verificador de auditoria e linhas para assinaturas do Síndico, Subsíndico e Moradores.
