// Aplicação Principal de Sorteio de Vagas
document.addEventListener('DOMContentLoaded', () => {
  // Estado da Aplicação
  const state = {
    allApartments: [...(window.DEFAULT_DATA?.apartamentos || [])],
    allVagas: [...(window.DEFAULT_DATA?.vagas || [])],
    
    // Configuração de PNE
    pneConfig: {
      apBloco1: [],
      apBloco23: [],
      vagasBloco1: [],
      vagasBloco23: []
    },

    // Estado do Sorteio
    drawData: null,      // Objeto completo retornado pelo engine
    fullResults: [],     // Array de resultados completos
    currentIndex: 0,     // Índice atual da animação
    
    status: 'idle',      // 'idle' | 'running' | 'paused' | 'finished'
    presentationMode: 'single', // 'single' | 'batch'
    batchSize: 6,

    // Timing & Ritmo
    targetMinutes: 15,   // Padrão 15 min (<= 20 min)
    speedMultiplier: 1.0,
    elapsedSeconds: 0,
    timerInterval: null,
    animationTimeout: null,
    isSpinning: false,

    // Filtros da Tabela
    filters: {
      search: '',
      bloco: 'ALL',
      setor: 'ALL',
      tipo: 'ALL'
    }
  };

  // Carrega configurações persistidas no LocalStorage
  loadPersistedConfig();

  // Inicializa Elementos da Interface
  initTheme();
  initSound();
  initTabs();
  initPacingControls();
  initStageControls();
  initTableAndFilters();
  initMap();
  initConfigPNE();
  updatePacingDisplay();

  // ============================================================
  // PERSISTÊNCIA & CONFIGURAÇÃO
  // ============================================================
  function loadPersistedConfig() {
    try {
      const savedPne = localStorage.getItem('sorteio_pne_config');
      if (savedPne) {
        state.pneConfig = JSON.parse(savedPne);
      }
    } catch (e) {
      console.warn('Erro ao carregar PNE do LocalStorage:', e);
    }
  }

  function savePersistedConfig() {
    try {
      localStorage.setItem('sorteio_pne_config', JSON.stringify(state.pneConfig));
    } catch (e) {
      console.warn('Erro ao salvar PNE no LocalStorage:', e);
    }
  }

  // ============================================================
  // TEMA & SOM & TELA CHEIA
  // ============================================================
  function initTheme() {
    const btn = document.getElementById('btn-theme-toggle');
    const savedTheme = localStorage.getItem('sorteio_theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    btn.textContent = savedTheme === 'dark' ? '🌙' : '☀️';

    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('sorteio_theme', next);
      btn.textContent = next === 'dark' ? '🌙' : '☀️';
    });
  }

  function initSound() {
    const btn = document.getElementById('btn-sound-toggle');
    const isMuted = window.soundFx.muted;
    btn.textContent = isMuted ? '🔇' : '🔊';

    btn.addEventListener('click', () => {
      const muted = window.soundFx.toggleMute();
      btn.textContent = muted ? '🔇' : '🔊';
    });
  }

  const btnFullscreen = document.getElementById('btn-fullscreen');
  if (btnFullscreen) {
    btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
          console.log(`Erro ao entrar em tela cheia: ${err.message}`);
        });
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      }
    });
  }

  // ============================================================
  // NAVEGAÇÃO POR ABAS
  // ============================================================
  function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-content');

    tabButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetTab = btn.getAttribute('data-tab');
        tabButtons.forEach(b => b.classList.remove('active'));
        tabPanels.forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        const panel = document.getElementById(`tab-${targetTab}`);
        if (panel) panel.classList.add('active');

        // Se abrir o mapa, re-renderiza para atualizar status
        if (targetTab === 'map') {
          renderMap();
        }
      });
    });
  }

  // ============================================================
  // CONTROLE DE RITMO (GARANTIA <= 20 MINUTOS)
  // ============================================================
  function initPacingControls() {
    const selectTarget = document.getElementById('select-target-time');
    const selectSpeed = document.getElementById('select-speed-multiplier');

    selectTarget.addEventListener('change', (e) => {
      state.targetMinutes = parseFloat(e.target.value);
      updatePacingDisplay();
    });

    selectSpeed.addEventListener('change', (e) => {
      state.speedMultiplier = parseFloat(e.target.value);
    });

    // Seletor de Modo de Apresentação (1 a 1 vs Bateria)
    const btnSingle = document.getElementById('btn-mode-single');
    const btnBatch = document.getElementById('btn-mode-batch');
    const singleBoard = document.getElementById('single-draw-board');
    const batchBoard = document.getElementById('batch-display-board');

    function setMode(mode) {
      state.presentationMode = mode;
      if (mode === 'single') {
        btnSingle.classList.replace('btn-secondary', 'btn-primary');
        btnBatch.classList.replace('btn-primary', 'btn-secondary');
        singleBoard.style.display = 'block';
        batchBoard.classList.remove('active');
      } else {
        btnBatch.classList.replace('btn-secondary', 'btn-primary');
        btnSingle.classList.replace('btn-primary', 'btn-secondary');
        singleBoard.style.display = 'none';
        batchBoard.classList.add('active');
      }
    }

    btnSingle.addEventListener('click', () => setMode('single'));
    btnBatch.addEventListener('click', () => setMode('batch'));
    setMode('single');
  }

  function updatePacingDisplay() {
    const timerDisplay = document.getElementById('timer-display');
    const timerMax = document.getElementById('timer-max-display');
    const progressText = document.getElementById('progress-text');
    const progressPercentage = document.getElementById('progress-percentage');
    const progressBarFill = document.getElementById('progress-bar-fill');

    // Formata tempo decorrido
    const mins = Math.floor(state.elapsedSeconds / 60);
    const secs = state.elapsedSeconds % 60;
    timerDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    if (state.targetMinutes === 0) {
      timerMax.textContent = '/ Instantâneo';
    } else {
      timerMax.textContent = `/ ${state.targetMinutes}:00 (Máx 20m)`;
    }

    // Progresso
    const total = state.fullResults.length || state.allApartments.length || 391;
    const current = state.currentIndex;
    const pct = total > 0 ? Math.round((current / total) * 100) : 0;

    progressText.textContent = `${current} / ${total}`;
    progressPercentage.textContent = `${pct}%`;
    progressBarFill.style.width = `${pct}%`;
  }

  function startTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = setInterval(() => {
      if (state.status === 'running') {
        state.elapsedSeconds++;
        updatePacingDisplay();

        // TRAVA DE SEGURANÇA ABSOLUTA DE 20 MINUTOS
        // Se passar de 18 min e ainda faltarem muitas vagas, acelera automaticamente
        const total = state.fullResults.length || 391;
        const remaining = total - state.currentIndex;
        if (state.elapsedSeconds >= 18 * 60 && remaining > 15 && state.speedMultiplier < 2.5) {
          state.speedMultiplier = 3.0;
          document.getElementById('select-speed-multiplier').value = '3';
        }
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerInterval) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  // ============================================================
  // PALCO DO SORTEIO AO VIVO
  // ============================================================
  function initStageControls() {
    const btnStart = document.getElementById('btn-start-draw');
    const btnPause = document.getElementById('btn-pause-draw');
    const btnResume = document.getElementById('btn-resume-draw');
    const btnFinish = document.getElementById('btn-finish-instant');
    const btnReset = document.getElementById('btn-reset-draw');

    btnStart.addEventListener('click', () => {
      startLottery();
    });

    btnPause.addEventListener('click', () => {
      pauseLottery();
    });

    btnResume.addEventListener('click', () => {
      resumeLottery();
    });

    btnFinish.addEventListener('click', () => {
      finishInstantly();
    });

    btnReset.addEventListener('click', () => {
      resetLottery();
    });
  }

  function startLottery() {
    // 1. Gera o sorteio completo no motor
    const seedInput = document.getElementById('input-seed').value.trim();
    state.drawData = window.sorteioEngine.executarSorteio({
      todosApartamentos: state.allApartments,
      todasVagas: state.allVagas,
      pneApBloco1: state.pneConfig.apBloco1,
      pneApBloco23: state.pneConfig.apBloco23,
      pneVagasBloco1: state.pneConfig.vagasBloco1,
      pneVagasBloco23: state.pneConfig.vagasBloco23,
      seed: seedInput || null
    });

    state.fullResults = state.drawData.resultados;
    state.currentIndex = 0;
    state.elapsedSeconds = 0;
    state.status = 'running';

    // Atualiza auditoria para ata
    document.getElementById('print-audit-code').textContent = state.drawData.auditCode;
    document.getElementById('print-date').textContent = state.drawData.dataHora;

    // Atualiza botões
    document.getElementById('btn-start-draw').style.display = 'none';
    document.getElementById('btn-pause-draw').style.display = 'inline-flex';
    document.getElementById('btn-resume-draw').style.display = 'none';
    document.getElementById('btn-finish-instant').style.display = 'inline-flex';
    document.getElementById('btn-reset-draw').style.display = 'inline-flex';

    // Limpa lista de feed
    document.getElementById('feed-list-container').innerHTML = '';
    document.getElementById('feed-count').textContent = '0 itens';

    // Se a meta de tempo for 0 (Instantâneo), conclui imediatamente
    if (state.targetMinutes === 0) {
      finishInstantly();
      return;
    }

    startTimer();
    nextDrawStep();
  }

  function pauseLottery() {
    state.status = 'paused';
    stopTimer();
    if (state.animationTimeout) clearTimeout(state.animationTimeout);

    document.getElementById('btn-pause-draw').style.display = 'none';
    document.getElementById('btn-resume-draw').style.display = 'inline-flex';
    updatePhaseBadge('paused', 'Sorteio Pausado (Aguardando Retomada)');
  }

  function resumeLottery() {
    state.status = 'running';
    document.getElementById('btn-resume-draw').style.display = 'none';
    document.getElementById('btn-pause-draw').style.display = 'inline-flex';

    startTimer();
    nextDrawStep();
  }

  function finishInstantly() {
    state.status = 'finished';
    stopTimer();
    if (state.animationTimeout) clearTimeout(state.animationTimeout);

    state.currentIndex = state.fullResults.length;
    updatePacingDisplay();

    // Renderiza último item no palco
    if (state.fullResults.length > 0) {
      const last = state.fullResults[state.fullResults.length - 1];
      displaySingleItem(last);
    }

    // Renderiza todos os itens no feed
    renderFullFeed();

    // Atualiza tabela e mapa
    renderTable();
    renderMap();

    // Celebração
    window.soundFx.playFanfare();
    updatePhaseBadge('finished', 'Sorteio Concluído com Sucesso!');

    document.getElementById('btn-pause-draw').style.display = 'none';
    document.getElementById('btn-resume-draw').style.display = 'none';
    document.getElementById('btn-finish-instant').style.display = 'none';
  }

  function resetLottery() {
    if (state.status === 'running') {
      if (!confirm('O sorteio está em andamento. Deseja realmente reiniciar?')) return;
    }

    stopTimer();
    if (state.animationTimeout) clearTimeout(state.animationTimeout);

    state.status = 'idle';
    state.currentIndex = 0;
    state.elapsedSeconds = 0;
    state.fullResults = [];
    state.drawData = null;

    updatePacingDisplay();

    // Reseta visual do palco
    document.getElementById('display-ap').textContent = '---';
    document.getElementById('display-ap-info').textContent = 'Bloco & Andar';
    document.getElementById('display-vaga').textContent = '---';
    document.getElementById('display-vaga-info').textContent = 'Setor / Pavimento';

    const slotAp = document.getElementById('slot-ap');
    const slotVaga = document.getElementById('slot-vaga');
    slotAp.className = 'slot-box';
    slotVaga.className = 'slot-box';

    document.getElementById('batch-display-board').innerHTML = '';
    document.getElementById('feed-list-container').innerHTML = `
      <div style="text-align: center; color: var(--text-muted); padding: 30px 10px; font-size: 0.85rem;">
        Nenhum sorteio realizado ainda.<br>Clique em "Iniciar Sorteio" acima.
      </div>`;
    document.getElementById('feed-count').textContent = '0 itens';

    // Reseta botões
    document.getElementById('btn-start-draw').style.display = 'inline-flex';
    document.getElementById('btn-pause-draw').style.display = 'none';
    document.getElementById('btn-resume-draw').style.display = 'none';
    document.getElementById('btn-finish-instant').style.display = 'none';
    document.getElementById('btn-reset-draw').style.display = 'none';

    updatePhaseBadge('idle', 'Aguardando Início do Sorteio');
    renderTable();
    renderMap();
  }

  // ============================================================
  // MOTOR DE ANIMAÇÃO COM CÁLCULO DE CADÊNCIA (<= 20 MIN)
  // ============================================================
  function nextDrawStep() {
    if (state.status !== 'running') return;

    const total = state.fullResults.length;
    if (state.currentIndex >= total) {
      finishInstantly();
      return;
    }

    if (state.presentationMode === 'batch') {
      executeBatchStep();
    } else {
      executeSingleStep();
    }
  }

  // Sorteio 1 a 1 com Roleta Digital
  function executeSingleStep() {
    const item = state.fullResults[state.currentIndex];
    const total = state.fullResults.length;

    // Cálculo exato de duração baseado na meta de tempo
    // meta minutos -> segundos -> ms por item
    const targetMs = (state.targetMinutes * 60 * 1000);
    let baseStepMs = targetMs > 0 ? (targetMs / total) : 2200;
    // Aplica multiplicador de velocidade
    let stepMs = Math.max(350, baseStepMs / state.speedMultiplier);

    // Tempo de roleta girando vs tempo de exibição travada
    const spinMs = Math.min(stepMs * 0.55, 1200);

    // Atualiza indicador de fase
    if (item.tipo === 'PNE') {
      updatePhaseBadge('pne', `Fase 1: Prioridade PNE (${item.observacao})`);
    } else {
      updatePhaseBadge('general', 'Fase 2: Sorteio Geral de Vagas');
    }

    const slotAp = document.getElementById('slot-ap');
    const slotVaga = document.getElementById('slot-vaga');
    const displayAp = document.getElementById('display-ap');
    const displayVaga = document.getElementById('display-vaga');

    slotAp.className = 'slot-box active-rolling';
    slotVaga.className = 'slot-box active-rolling';

    // Efeito roleta (números piscando rapidamente)
    let spinStart = performance.now();
    let tickCounter = 0;

    function spinFrame(now) {
      if (state.status !== 'running') return;

      const elapsed = now - spinStart;
      if (elapsed < spinMs) {
        // Gera valores fictícios rápidos
        const randAp = state.allApartments[Math.floor(Math.random() * state.allApartments.length)];
        const randVaga = state.allVagas[Math.floor(Math.random() * state.allVagas.length)];
        displayAp.textContent = randAp;
        displayVaga.textContent = randVaga;
        document.getElementById('display-ap-info').textContent = 'Embaralhando apartamento...';
        document.getElementById('display-vaga-info').textContent = 'Sorteando vaga...';

        tickCounter++;
        if (tickCounter % 4 === 0) {
          window.soundFx.playTick();
        }

        requestAnimationFrame(spinFrame);
      } else {
        // Trava no resultado real!
        displaySingleItem(item);
        window.soundFx.playReveal();

        // Adiciona ao feed
        prependFeedItem(item);

        // Avança índice
        state.currentIndex++;
        updatePacingDisplay();

        // Agenda próximo passo
        const restMs = Math.max(200, stepMs - spinMs);
        state.animationTimeout = setTimeout(() => {
          nextDrawStep();
        }, restMs);
      }
    }

    requestAnimationFrame(spinFrame);
  }

  // Sorteio em Baterias de 6 cards
  function executeBatchStep() {
    const total = state.fullResults.length;
    const batchItems = state.fullResults.slice(state.currentIndex, state.currentIndex + state.batchSize);

    if (batchItems.length === 0) {
      finishInstantly();
      return;
    }

    const targetMs = (state.targetMinutes * 60 * 1000);
    const totalBatches = Math.ceil(total / state.batchSize);
    let baseBatchMs = targetMs > 0 ? (targetMs / totalBatches) : 12000;
    let batchMs = Math.max(1500, baseBatchMs / state.speedMultiplier);

    updatePhaseBadge('general', `Rodada em Lote: Vagas ${state.currentIndex + 1} a ${state.currentIndex + batchItems.length}`);

    const container = document.getElementById('batch-display-board');
    container.innerHTML = '';

    // Revela os cards da bateria em cascata
    const delayPerCard = (batchMs * 0.7) / batchItems.length;

    batchItems.forEach((it, idx) => {
      setTimeout(() => {
        if (state.status !== 'running') return;

        const card = document.createElement('div');
        card.className = `batch-card ${it.tipo === 'PNE' ? 'pne' : ''}`;
        card.innerHTML = `
          <div class="batch-card-top">
            <span class="badge ${it.tipo === 'PNE' ? 'badge-pne' : 'badge-geral'}">#${it.ordem} ${it.tipo}</span>
            <small style="color: var(--text-muted); font-size: 0.7rem;">${it.vagaInfo.setor}</small>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 4px;">
            <div class="batch-ap">${it.apartamento}</div>
            <div class="batch-arrow">➔</div>
            <div class="batch-vaga">${it.vaga}</div>
          </div>
        `;
        container.appendChild(card);
        window.soundFx.playReveal();
        prependFeedItem(it);

        state.currentIndex++;
        updatePacingDisplay();
      }, idx * delayPerCard);
    });

    // Próxima bateria após terminar o lote
    state.animationTimeout = setTimeout(() => {
      nextDrawStep();
    }, batchMs);
  }

  function displaySingleItem(item) {
    const slotAp = document.getElementById('slot-ap');
    const slotVaga = document.getElementById('slot-vaga');
    const displayAp = document.getElementById('display-ap');
    const displayVaga = document.getElementById('display-vaga');
    const displayApInfo = document.getElementById('display-ap-info');
    const displayVagaInfo = document.getElementById('display-vaga-info');

    displayAp.textContent = item.apartamento;
    displayApInfo.textContent = `Bloco ${item.apInfo.bloco} • ${item.apInfo.andar}º Andar`;

    displayVaga.textContent = item.vaga;
    displayVagaInfo.textContent = `${item.vagaInfo.setor} • ${item.observacao}`;

    if (item.tipo === 'PNE') {
      slotAp.className = 'slot-box pne-locked';
      slotVaga.className = 'slot-box pne-locked';
    } else {
      slotAp.className = 'slot-box locked';
      slotVaga.className = 'slot-box locked';
    }
  }

  function updatePhaseBadge(type, text) {
    const badge = document.getElementById('phase-badge');
    const textEl = document.getElementById('phase-text');
    badge.className = `phase-indicator ${type}`;
    textEl.textContent = text;
  }

  // ============================================================
  // FEED LATERAL
  // ============================================================
  function prependFeedItem(item) {
    const feed = document.getElementById('feed-list-container');
    const countEl = document.getElementById('feed-count');

    // Remove mensagem vazia inicial se existir
    if (feed.children.length === 1 && feed.children[0].textContent.includes('Nenhum sorteio')) {
      feed.innerHTML = '';
    }

    const row = document.createElement('div');
    row.className = `feed-item ${item.tipo === 'PNE' ? 'pne-item' : ''}`;
    row.innerHTML = `
      <div class="feed-item-left">
        <span class="feed-index">#${item.ordem}</span>
        <span class="feed-ap">${item.apartamento}</span>
      </div>
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="color: var(--text-muted); font-size: 0.8rem;">➔</span>
        <span class="feed-vaga">${item.vaga}</span>
      </div>
    `;

    feed.prepend(row);
    countEl.textContent = `${state.currentIndex + 1} itens`;
  }

  function renderFullFeed() {
    const feed = document.getElementById('feed-list-container');
    const countEl = document.getElementById('feed-count');
    feed.innerHTML = '';

    // Renderiza em ordem decrescente (mais recente no topo)
    const reversed = [...state.fullResults].reverse();
    reversed.forEach(item => {
      const row = document.createElement('div');
      row.className = `feed-item ${item.tipo === 'PNE' ? 'pne-item' : ''}`;
      row.innerHTML = `
        <div class="feed-item-left">
          <span class="feed-index">#${item.ordem}</span>
          <span class="feed-ap">${item.apartamento}</span>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="color: var(--text-muted); font-size: 0.8rem;">➔</span>
          <span class="feed-vaga">${item.vaga}</span>
        </div>
      `;
      feed.appendChild(row);
    });

    countEl.textContent = `${state.fullResults.length} itens`;
  }

  // ============================================================
  // TABELA GERAL, FILTROS & EXPORTAÇÃO
  // ============================================================
  function initTableAndFilters() {
    const inputSearch = document.getElementById('table-search');
    const filterBloco = document.getElementById('filter-bloco');
    const filterSetor = document.getElementById('filter-setor');
    const filterTipo = document.getElementById('filter-tipo');

    inputSearch.addEventListener('input', (e) => {
      state.filters.search = e.target.value.trim().toLowerCase();
      renderTable();
    });

    filterBloco.addEventListener('change', (e) => {
      state.filters.bloco = e.target.value;
      renderTable();
    });

    filterSetor.addEventListener('change', (e) => {
      state.filters.setor = e.target.value;
      renderTable();
    });

    filterTipo.addEventListener('change', (e) => {
      state.filters.tipo = e.target.value;
      renderTable();
    });

    // Exportar Excel (.xlsx)
    document.getElementById('btn-export-excel').addEventListener('click', () => {
      exportToExcel();
    });

    // Imprimir Ata
    document.getElementById('btn-print-report').addEventListener('click', () => {
      document.getElementById('tab-table-btn').click();
      setTimeout(() => {
        window.print();
      }, 300);
    });
  }

  function renderTable() {
    const tbody = document.getElementById('results-table-body');
    if (!state.fullResults || state.fullResults.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 40px;">
            O sorteio ainda não foi iniciado. Vá até a aba "Telão / Ao Vivo" para começar.
          </td>
        </tr>`;
      return;
    }

    // Apenas resultados já sorteados
    const available = state.fullResults.slice(0, state.currentIndex);

    // Aplica filtros
    const filtered = available.filter(it => {
      if (state.filters.search) {
        const apMatch = it.apartamento.toLowerCase().includes(state.filters.search);
        const vagaMatch = String(it.vaga).toLowerCase().includes(state.filters.search);
        if (!apMatch && !vagaMatch) return false;
      }

      if (state.filters.bloco !== 'ALL' && it.apInfo.bloco !== state.filters.bloco) {
        return false;
      }

      if (state.filters.setor !== 'ALL' && it.vagaInfo.setor !== state.filters.setor) {
        return false;
      }

      if (state.filters.tipo !== 'ALL' && it.tipo !== state.filters.tipo) {
        return false;
      }

      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; color: var(--text-muted); padding: 30px;">
            Nenhum resultado encontrado para os filtros selecionados.
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(it => `
      <tr>
        <td><strong>#${it.ordem}</strong></td>
        <td><strong style="font-size: 1rem;">${it.apartamento}</strong></td>
        <td>Bloco ${it.apInfo.bloco}</td>
        <td>${it.apInfo.andar}º Andar</td>
        <td><strong style="color: ${it.tipo === 'PNE' ? 'var(--pne-color)' : 'var(--success-color)'}; font-size: 1.05rem;">${it.vaga}</strong></td>
        <td>${it.vagaInfo.setor}</td>
        <td>
          <span class="badge ${it.tipo === 'PNE' ? 'badge-pne' : 'badge-geral'}">
            ${it.tipo}
          </span>
        </td>
        <td style="color: var(--text-secondary); font-size: 0.85rem;">${it.observacao}</td>
      </tr>
    `).join('');
  }

  // Exportação Excel via SheetJS (100% nativa e offline)
  function exportToExcel() {
    if (!state.fullResults || state.fullResults.length === 0) {
      alert('Realize o sorteio antes de exportar a planilha.');
      return;
    }

    if (typeof XLSX === 'undefined') {
      alert('Biblioteca SheetJS não encontrada. Verifique o arquivo libs/xlsx.full.min.js.');
      return;
    }

    // Formata dados no modelo idêntico ao exigido
    const dataForExport = state.fullResults.map(it => ({
      'Ordem': it.ordem,
      'Apartamento': it.apartamento,
      'Bloco': it.apInfo.bloco,
      'Andar': it.apInfo.andar,
      'Vaga Sorteada': it.vaga,
      'Pavimento / Setor': it.vagaInfo.setor,
      'Tipo de Vaga': it.tipo,
      'Observação': it.observacao
    }));

    // Cria Worksheet e Workbook
    const ws = XLSX.utils.json_to_sheet(dataForExport);

    // Ajusta largura das colunas
    ws['!cols'] = [
      { wch: 8 },  // Ordem
      { wch: 14 }, // Apartamento
      { wch: 8 },  // Bloco
      { wch: 10 }, // Andar
      { wch: 15 }, // Vaga Sorteada
      { wch: 18 }, // Pavimento
      { wch: 14 }, // Tipo
      { wch: 30 }  // Observação
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sorteio');

    const fileName = `SorteioVagas_Condominio_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(wb, fileName);
  }

  // ============================================================
  // MAPA VISUAL DE VAGAS
  // ============================================================
  function initMap() {
    renderMap();
  }

  function renderMap() {
    const container = document.getElementById('map-sectors-container');
    if (!container) return;

    // Mapa de vagas ocupadas (vaga -> apartamento)
    const ocupadas = new Map();
    if (state.fullResults && state.fullResults.length > 0) {
      const drawn = state.fullResults.slice(0, state.currentIndex);
      drawn.forEach(it => {
        ocupadas.set(String(it.vaga).toUpperCase(), it);
      });
    }

    // Agrupa todas as vagas por setor
    const setores = {
      'Térreo': [],
      '6º Subsolo': [],
      '7º Subsolo': [],
      '8º Subsolo': [],
      '9º Subsolo': [],
      '10º Subsolo': [],
      '11º Subsolo': []
    };

    state.allVagas.forEach(v => {
      const info = window.sorteioEngine.getVagaInfo(v);
      if (setores[info.setor]) {
        setores[info.setor].push(v);
      } else {
        if (!setores['Outros']) setores['Outros'] = [];
        setores['Outros'].push(v);
      }
    });

    container.innerHTML = Object.entries(setores).map(([setorNome, vagasLista]) => {
      if (vagasLista.length === 0) return '';

      const cells = vagasLista.map(vaga => {
        const item = ocupadas.get(String(vaga).toUpperCase());
        const isOccupied = !!item;
        const isPne = item && item.tipo === 'PNE';

        let cellClass = 'vaga-cell';
        if (isPne) cellClass += ' pne-spot';
        else if (isOccupied) cellClass += ' occupied';

        return `
          <div class="${cellClass}" title="Vaga ${vaga}${isOccupied ? ` - Ocupada pelo Ap ${item.apartamento}` : ' - Livre'}">
            <span class="vaga-num">${vaga}</span>
            <span class="vaga-ap-assigned">${isOccupied ? item.apartamento : 'Livre'}</span>
          </div>
        `;
      }).join('');

      const totalOcupadasNoSetor = vagasLista.filter(v => ocupadas.has(String(v).toUpperCase())).length;

      return `
        <div class="sector-block">
          <div class="sector-title">
            <span>🅿️ ${setorNome}</span>
            <span style="font-size: 0.85rem; color: var(--text-secondary); font-weight: 500;">
              ${totalOcupadasNoSetor} / ${vagasLista.length} ocupadas
            </span>
          </div>
          <div class="vagas-grid">
            ${cells}
          </div>
        </div>
      `;
    }).join('');
  }

  // ============================================================
  // CONFIGURAÇÃO PNE
  // ============================================================
  function initConfigPNE() {
    renderPneTags();
    populatePneSelects();

    // Bloco A - Apartamentos
    document.getElementById('btn-add-pne-ap1').addEventListener('click', () => {
      const select = document.getElementById('select-add-pne-ap1');
      const val = select.value;
      if (val && !state.pneConfig.apBloco1.includes(val)) {
        state.pneConfig.apBloco1.push(val);
        savePersistedConfig();
        renderPneTags();
      }
    });

    // Bloco A - Vagas
    document.getElementById('btn-add-pne-vaga1').addEventListener('click', () => {
      const select = document.getElementById('select-add-pne-vaga1');
      const val = select.value;
      if (val && !state.pneConfig.vagasBloco1.includes(val)) {
        state.pneConfig.vagasBloco1.push(val);
        savePersistedConfig();
        renderPneTags();
      }
    });

    // Blocos B e C - Apartamentos
    document.getElementById('btn-add-pne-ap23').addEventListener('click', () => {
      const select = document.getElementById('select-add-pne-ap23');
      const val = select.value;
      if (val && !state.pneConfig.apBloco23.includes(val)) {
        state.pneConfig.apBloco23.push(val);
        savePersistedConfig();
        renderPneTags();
      }
    });

    // Blocos B e C - Vagas
    document.getElementById('btn-add-pne-vaga23').addEventListener('click', () => {
      const select = document.getElementById('select-add-pne-vaga23');
      const val = select.value;
      if (val && !state.pneConfig.vagasBloco23.includes(val)) {
        state.pneConfig.vagasBloco23.push(val);
        savePersistedConfig();
        renderPneTags();
      }
    });

    // Restaurar dados originais
    document.getElementById('btn-clear-storage').addEventListener('click', () => {
      if (confirm('Deseja restaurar as configurações originais e limpar as marcações PNE?')) {
        localStorage.removeItem('sorteio_pne_config');
        state.pneConfig = {
          apBloco1: [],
          apBloco23: [],
          vagasBloco1: [],
          vagasBloco23: []
        };
        renderPneTags();
      }
    });
  }

  function populatePneSelects() {
    const selAp1 = document.getElementById('select-add-pne-ap1');
    const selAp23 = document.getElementById('select-add-pne-ap23');
    const selVaga1 = document.getElementById('select-add-pne-vaga1');
    const selVaga23 = document.getElementById('select-add-pne-vaga23');

    // Apartamentos Bloco A
    const apsA = state.allApartments.filter(ap => ap.startsWith('A '));
    selAp1.innerHTML = '<option value="">Selecione um apartamento do Bloco A...</option>' +
      apsA.map(ap => `<option value="${ap}">${ap}</option>`).join('');

    // Apartamentos Blocos B e C
    const apsBC = state.allApartments.filter(ap => ap.startsWith('B ') || ap.startsWith('C '));
    selAp23.innerHTML = '<option value="">Selecione um apartamento do Bloco B ou C...</option>' +
      apsBC.map(ap => `<option value="${ap}">${ap}</option>`).join('');

    // Vagas (sugestão: Térreo e andares próximos)
    const optionsVagas = state.allVagas.map(v => `<option value="${v}">${v} (${window.sorteioEngine.getVagaInfo(v).setor})</option>`).join('');
    selVaga1.innerHTML = '<option value="">Selecione uma vaga para o Bloco A...</option>' + optionsVagas;
    selVaga23.innerHTML = '<option value="">Selecione uma vaga para Blocos B e C...</option>' + optionsVagas;
  }

  function renderPneTags() {
    function renderList(containerId, list, typeKey) {
      const container = document.getElementById(containerId);
      if (!container) return;

      if (list.length === 0) {
        container.innerHTML = `<span style="color: var(--text-muted); font-size: 0.8rem;">Nenhum item cadastrado.</span>`;
        return;
      }

      container.innerHTML = list.map((item, idx) => `
        <span class="tag-item">
          ${item}
          <button type="button" data-type="${typeKey}" data-index="${idx}" title="Remover">✕</button>
        </span>
      `).join('');

      container.querySelectorAll('button').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const type = e.target.getAttribute('data-type');
          const index = parseInt(e.target.getAttribute('data-index'), 10);
          state.pneConfig[type].splice(index, 1);
          savePersistedConfig();
          renderPneTags();
        });
      });
    }

    renderList('tags-pne-ap1', state.pneConfig.apBloco1, 'apBloco1');
    renderList('tags-pne-vaga1', state.pneConfig.vagasBloco1, 'vagasBloco1');
    renderList('tags-pne-ap23', state.pneConfig.apBloco23, 'apBloco23');
    renderList('tags-pne-vaga23', state.pneConfig.vagasBloco23, 'vagasBloco23');
  }
});
