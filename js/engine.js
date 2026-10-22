// Motor de Sorteio com suporte a PNE por proximidade e Auditoria
class SorteioEngine {
  constructor() {
    this.seed = null;
  }

  // Gera semente alfanumérica aleatória
  generateSeed() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let seed = 'SORT-';
    for (let i = 0; i < 6; i++) {
      seed += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return seed;
  }

  // PRNG Mulberry32 para sorteio determinístico e auditável
  mulberry32(a) {
    return function() {
      var t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // Converte string de seed para número inteiro de 32 bits
  seedToNumber(seedStr) {
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = ((hash << 5) - hash) + seedStr.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash) || 123456789;
  }

  // Fisher-Yates Shuffle
  shuffle(array, rng) {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // Informações de Bloco e Andar do Apartamento
  getApartmentInfo(apStr) {
    const parts = apStr.trim().split(/\s+/);
    let bloco = 'A';
    let numero = apStr;

    if (parts.length >= 2) {
      bloco = parts[0].toUpperCase();
      numero = parts[1];
    } else {
      const match = apStr.match(/^([A-Za-z]+)\s*(\d+)$/);
      if (match) {
        bloco = match[1].toUpperCase();
        numero = match[2];
      }
    }

    const numInt = parseInt(numero, 10);
    const andar = isNaN(numInt) ? '-' : Math.floor(numInt / 100);

    return {
      codigo: apStr,
      bloco: bloco,
      numero: numero,
      andar: andar
    };
  }

  // Informações do Setor e Andar da Vaga
  getVagaInfo(vagaStr) {
    const str = String(vagaStr).trim().toUpperCase();
    let setor = 'Outros';

    if (str.startsWith('T')) {
      setor = 'Térreo';
    } else if (str.startsWith('6')) {
      setor = '6º Subsolo';
    } else if (str.startsWith('7')) {
      setor = '7º Subsolo';
    } else if (str.startsWith('8')) {
      setor = '8º Subsolo';
    } else if (str.startsWith('9')) {
      setor = '9º Subsolo';
    } else if (str.startsWith('10')) {
      setor = '10º Subsolo';
    } else if (str.startsWith('11')) {
      setor = '11º Subsolo';
    }

    return {
      codigo: str,
      setor: setor
    };
  }

  // Executa o sorteio completo seguindo as regras de negócio de SorteioVagas.py
  executarSorteio({
    todosApartamentos,
    todasVagas,
    pneApBloco1 = [],
    pneApBloco23 = [],
    pneVagasBloco1 = [],
    pneVagasBloco23 = [],
    seed = null
  }) {
    this.seed = seed || this.generateSeed();
    const rng = this.mulberry32(this.seedToNumber(this.seed));

    const resultados = [];
    let ordem = 1;

    // 1. FASE PNE - BLOCO 1 / A
    // Os apartamentos PNE são embaralhados entre si e associados em ordem às vagas reservadas de proximidade
    const pneAp1Shuffled = this.shuffle(pneApBloco1, rng);
    const maxPne1 = Math.min(pneAp1Shuffled.length, pneVagasBloco1.length);
    for (let i = 0; i < maxPne1; i++) {
      const ap = pneAp1Shuffled[i];
      const vaga = pneVagasBloco1[i];
      resultados.push({
        ordem: ordem++,
        apartamento: ap,
        apInfo: this.getApartmentInfo(ap),
        vaga: vaga,
        vagaInfo: this.getVagaInfo(vaga),
        tipo: 'PNE',
        fase: 1,
        observacao: 'Prioridade PNE - Bloco A'
      });
    }

    // 2. FASE PNE - BLOCOS 2 e 3 / B e C
    const pneAp23Shuffled = this.shuffle(pneApBloco23, rng);
    const maxPne23 = Math.min(pneAp23Shuffled.length, pneVagasBloco23.length);
    for (let i = 0; i < maxPne23; i++) {
      const ap = pneAp23Shuffled[i];
      const vaga = pneVagasBloco23[i];
      resultados.push({
        ordem: ordem++,
        apartamento: ap,
        apInfo: this.getApartmentInfo(ap),
        vaga: vaga,
        vagaInfo: this.getVagaInfo(vaga),
        tipo: 'PNE',
        fase: 1,
        observacao: 'Prioridade PNE - Blocos B e C'
      });
    }

    // Conjuntos de exclusão para o sorteio geral
    const apsAlocados = new Set(resultados.map(r => r.apartamento));
    const vagasAlocadas = new Set(resultados.map(r => r.vaga));

    // Apartamentos restantes
    const sortAP = todosApartamentos.filter(ap => !apsAlocados.has(ap));

    // Vagas restantes (inclui vagas normais e eventuais sobras de vagas PNE não utilizadas)
    const sortVagas = todasVagas.filter(vaga => !vagasAlocadas.has(vaga));

    // 3. FASE GERAL
    const apsShuffled = this.shuffle(sortAP, rng);
    const vagasShuffled = this.shuffle(sortVagas, rng);

    const totalGeral = Math.min(apsShuffled.length, vagasShuffled.length);
    for (let i = 0; i < totalGeral; i++) {
      const ap = apsShuffled[i];
      const vaga = vagasShuffled[i];
      resultados.push({
        ordem: ordem++,
        apartamento: ap,
        apInfo: this.getApartmentInfo(ap),
        vaga: vaga,
        vagaInfo: this.getVagaInfo(vaga),
        tipo: 'GERAL',
        fase: 2,
        observacao: 'Sorteio Geral'
      });
    }

    // Hash de integridade para a ata da assembleia
    const auditCode = `${this.seed}-${resultados.length}-${resultados[0]?.vaga || ''}-${resultados[resultados.length - 1]?.vaga || ''}`;

    return {
      seed: this.seed,
      auditCode: auditCode,
      dataHora: new Date().toLocaleString('pt-BR'),
      resultados: resultados,
      resumo: {
        totalSorteados: resultados.length,
        totalPNE: maxPne1 + maxPne23,
        totalGeral: totalGeral,
        apsSemVaga: Math.max(0, sortAP.length - totalGeral),
        vagasSobrando: Math.max(0, sortVagas.length - totalGeral)
      }
    };
  }
}

window.sorteioEngine = new SorteioEngine();
