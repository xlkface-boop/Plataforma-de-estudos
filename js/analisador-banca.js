// js/analisador-banca.js
const AnalisadorBanca = (() => {
  function limparTexto(str = "") {
    return str
      .replace(/---\s*P[ÁA]GINA\s*\d+\s*---/gi, " ")
      // Junta palavras quebradas por hífen no PDF: "or - ganizações" -> "organizações"
      .replace(/([A-Za-zÀ-ÿ]{2,})\s*-\s+([a-zà-ÿ]{2,})/g, "$1$2")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
  }

  function removerInstrucoesIniciais(texto) {
    // Se houver menção clara a capa/instruções antes da primeira questão com alternativas, corta até o primeiro bloco com A) ou (A)
    const idxCapa = texto.search(/\b(caderno de quest[õo]es|cart[ãa]o-resposta|caneta esferogr[áa]fica|instru[çc][õo]es gerais)\b/i);
    if (idxCapa !== -1) {
      const aposCapa = texto.slice(idxCapa);
      const matchPrimeiraQuestaoReal = aposCapa.match(/(?:^|\s)(?:quest[aã]o\s*)?0?1[\s.\)\-]+(.{40,}?[\(\[]?A[\)\]]\s+.+?[\(\[]?B[\)\]]\s+.+?[\(\[]?C[\)\]]\s+.+?[\(\[]?D[\)\]]\s+.+?[\(\[]?E[\)\]]\s+.+?)(?=(?:\s(?:quest[aã]o\s*)?0?2[\s.\)\-]+)|$)/i);
      if (matchPrimeiraQuestaoReal) {
        const posQ1 = idxCapa + matchPrimeiraQuestaoReal.index;
        return texto.slice(posQ1);
      }
    }
    return texto;
  }

  function ehFalsoPositivoInstrucao(enunciado, alternativas) {
    const temAlternativas = Object.keys(alternativas).length >= 4;
    if (temAlternativas) return false;

    return /\b(caderno de quest[õo]es|cart[ãa]o-resposta|caneta esferogr[áa]fica|fiscal|assinatura do candidato|dura[çc][ãa]o da prova|folha de respostas)\b/i.test(enunciado);
  }

  function detectarArea(texto) {
    const t = texto.toLowerCase();

    if (
      /\b(língua inglesa|idioma inglês|inglês|english|according to the text|the author|paragraph|which of the following)\b/.test(t) &&
      !/\b(língua portuguesa|olavo bilac|soneto|crase|sujeito|predicado)\b/.test(t)
    ) {
      return "INGLES";
    }

    if (
      /\b(língua portuguesa|português|portugues|texto|soneto|poema|verso|estrofe|autor|narrador|palavra|expressão|expressao|sentido|significado|oração|oracao|sujeito|predicado|vírgula|virgula|crase|concordância|concordancia|regência|regencia|coesão|coesao|coerência|coerencia|pronome|verbo|conjunção|conjuncao|preposição|preposicao|advérbio|adverbio|pontuação|pontuacao|trecho|leitura|redação|redacao)\b/.test(t)
    ) {
      return "PORTUGUES";
    }

    if (
      /\b(estoque|logística|logistica|armazen|armazenagem|transporte|frete|supply|curva abc|peps|ueps|fifo|lifo|ponto de pedido|modal|carga|expedição|expedicao|separação|separacao|inventário|inventario|avaria|shelf|lead time|picking|packing)\b/.test(t)
    ) {
      return "LOGISTICA";
    }

    if (
      /\b(gestão|gestao|administra|controle|auditoria|orçamento|orcamento|governança|governanca|indicador|processo|liderança|lideranca|punic|disciplin|colaborador|equipe|setor|empresa|organização|organizacao|públicos de interesse|stakeholder|decisão|decisao|planejamento|estratégico|estrategico|marketing|mercado|swot|bsc|fluxograma|qualidade|compliance)\b/.test(t)
    ) {
      return "ADMINISTRACAO_CONTROLE";
    }

    if (
      /\b(porcentagem|%|juros|razão|razao|proporção|proporcao|média|media|probabilidade|equação|equacao|função|funcao|logaritmo|matriz|combinatória|combinatoria|progressão|progressao|fração|fracao|raiz|estatística|estatistica)\b/.test(t)
    ) {
      return "MATEMATICA";
    }

    return "GERAL";
  }

  function detectarConectivos(texto) {
    const lista = [
      "exceto", "incorreto", "incorreta", "não", "nao",
      "porém", "porem", "todavia", "entretanto", "contudo", "mas",
      "portanto", "logo", "assim", "consequentemente",
      "caso", "se", "desde que", "a menos que", "embora", "ainda que"
    ];
    const t = texto.toLowerCase();
    return lista.filter(c => new RegExp(`\\b${c}\\b`, "i").test(t));
  }

  function detectarModelosMatematicos(texto) {
    const modelos = [];
    const t = texto.toLowerCase();

    if (/%|porcento|por cento|desconto|acréscimo|acrescimo|taxa percentual/.test(t)) {
      modelos.push("PORCENTAGEM_VARIACAO");
    }
    if (/proporcional|razão|razao|regra de três|regra de tres|diretamente|inversamente/.test(t)) {
      modelos.push("PROPORCAO_REGRA_DE_TRES");
    }
    if (/juros|capital|montante|parcela|amortização|amortizacao|taxa de juros|valor presente|fluxo de caixa/.test(t)) {
      modelos.push("MATEMATICA_FINANCEIRA_JUROS");
    }
    if (/média|media|mediana|moda|desvio|variância|variancia|probabilidade|estatística|estatistica/.test(t)) {
      modelos.push("ESTATISTICA_PROBABILIDADE");
    }
    if (/estoque|giro|lote econômico|lote economico|capacidade|tempo de ciclo|lead time/.test(t)) {
      modelos.push("CALCULO_LOGISTICO_OPERACIONAL");
    }
    if (!modelos.length && /\b(calcule|valor|percentual|total|quantidade|custo|preço|preco|taxa)\b/i.test(t) && /\d/.test(t)) {
      modelos.push("CALCULO_GERAL_NUMERICO");
    }
    return modelos;
  }

  function analisarEnunciado(enunciado, area) {
    const conectivos = detectarConectivos(enunciado);
    const modelosMat = detectarModelosMatematicos(enunciado);
    const temNegacao = /\b(exceto|incorreto|incorreta|errado|errada|falso|falsa|não está correto|nao esta correto|não se aplica|nao se aplica|não fazem parte|nao fazem parte)\b/i.test(enunciado);
    const temCenarioGestao = /\b(gestor|gerente|diretor|colaborador|funcionário|funcionario|equipe|setor|empresa|organização|organizacao|decisão|decisao|medida disciplinar|punição|punicao|método|metodo|processo|marketing)\b/i.test(enunciado);
    const temMatematica =
      area === "MATEMATICA" ||
      modelosMat.some(m => m !== "CALCULO_GERAL_NUMERICO") ||
      (/\b(calcule|valor|percentual|total|quantidade|custo|preço|preco|taxa|média|media)\b/i.test(enunciado) && /\d/.test(enunciado));

    let tipoComando = "INTERPRETACAO_DIRETA";
    if (temNegacao) {
      tipoComando = "NEGACAO_EXCETO_INCORRETO";
    } else if (temMatematica) {
      tipoComando = "CALCULO_OPERACAO";
    } else if (temCenarioGestao) {
      tipoComando = "CENARIO_GESTAO_DECISAO";
    }

    return {
      tipo_comando: tipoComando,
      tem_negacao: temNegacao,
      conectivos_chave: conectivos,
      tem_matematica: temMatematica,
      modelos_matematicos: temMatematica ? modelosMat : []
    };
  }

  function separarAlternativas(corpo) {
    // Suporta A) ... E) e (A) ... (E) e A. ... E.
    const alt5 = corpo.match(/^(.*?)\s+[\(\[]?([Aa])[\)\.\]]\s+(.*?)\s+[\(\[]?([Bb])[\)\.\]]\s+(.*?)\s+[\(\[]?([Cc])[\)\.\]]\s+(.*?)\s+[\(\[]?([Dd])[\)\.\]]\s+(.*?)\s+[\(\[]?([Ee])[\)\.\]]\s+(.*)$/);
    if (alt5) {
      return {
        enunciado: limparTexto(alt5[1]),
        alternativas: {
          A: limparTexto(alt5[3]),
          B: limparTexto(alt5[5]),
          C: limparTexto(alt5[7]),
          D: limparTexto(alt5[9]),
          E: limparTexto(alt5[11])
        }
      };
    }

    const alt4 = corpo.match(/^(.*?)\s+[\(\[]?([Aa])[\)\.\]]\s+(.*?)\s+[\(\[]?([Bb])[\)\.\]]\s+(.*?)\s+[\(\[]?([Cc])[\)\.\]]\s+(.*?)\s+[\(\[]?([Dd])[\)\.\]]\s+(.*)$/);
    if (alt4) {
      return {
        enunciado: limparTexto(alt4[1]),
        alternativas: {
          A: limparTexto(alt4[3]),
          B: limparTexto(alt4[5]),
          C: limparTexto(alt4[7]),
          D: limparTexto(alt4[9])
        }
      };
    }

    return {
      enunciado: limparTexto(corpo),
      alternativas: {}
    };
  }

  function extrairQuestoes(doc) {
    const textoBruto = limparTexto(doc.texto || "");
    const textoSemCapa = removerInstrucoesIniciais(textoBruto);
    const regexQuestao = /(?:^|\s)(?:quest[aã]o\s*)?(\d{1,3})[\s.\)\-]+(.+?)(?=(?:\s(?:quest[aã]o\s*)?\d{1,3}[\s.\)\-]+)|$)/gi;
    const questoes = [];
    const vistos = new Set();
    let match;

    while ((match = regexQuestao.exec(textoSemCapa)) !== null) {
      const numRaw = Number(match[1]);
      if (!numRaw || numRaw > 120) continue;

      const numero = String(numRaw).padStart(2, "0");
      const { enunciado, alternativas } = separarAlternativas(match[2].trim());

      if (!enunciado || enunciado.length < 25) continue;
      if (ehFalsoPositivoInstrucao(enunciado, alternativas)) continue;
      if (vistos.has(numero)) continue;
      vistos.add(numero);

      const area = detectarArea(`${enunciado} ${Object.values(alternativas).join(" ")}`);
      const analiseBanca = analisarEnunciado(enunciado, area);

      questoes.push({
        id_questao: `${doc.orgao}_${doc.ano}_${doc.arquivo.replace(/[^a-zA-Z0-9]/g, "").slice(0, 12)}_Q${numero}`,
        banca: doc.banca || "CESGRANRIO",
        orgao: doc.orgao,
        ano: doc.ano,
        arquivo_origem: doc.arquivo,
        numero_questao: numRaw,
        area,
        subtopico: "A_CLASSIFICAR_EDITAL",
        enunciado,
        alternativas,
        gabarito: null,
        analise_banca: analiseBanca,
        stats_usuario: {
          vezes_feita: 0,
          acertos: 0,
          erros: 0,
          motivo_ultimo_erro: null,
          ultima_tentativa: null
        }
      });
    }

    return questoes;
  }

  return { extrairQuestoes };
})();
