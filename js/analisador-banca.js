// js/analisador-banca.js
const AnalisadorBanca = (() => {
  function limparTexto(str = "") {
    return str
      .replace(/---\s*P[ÁA]GINA\s*\d+\s*---/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function detectarArea(texto) {
    const t = texto.toLowerCase();

    // Inglês (textos/questões em inglês ou referência explícita a língua inglesa)
    if (
      /\b(língua inglesa|idioma inglês|inglês|english|the |and |of |to |in |for |with |that |from |which |according to the text|the author|paragraph)\b/.test(t) &&
      !/\b(língua portuguesa|olavo bilac|soneto|crase|sujeito|predicado)\b/.test(t)
    ) {
      return "INGLES";
    }

    // Português
    if (
      /\b(língua portuguesa|português|portugues|texto|soneto|poema|verso|estrofe|autor|narrador|palavra|expressão|expressao|sentido|significado|oração|oracao|sujeito|predicado|vírgula|virgula|crase|concordância|concordancia|regência|regencia|coesão|coesao|coerência|coerencia|pronome|verbo|conjunção|conjuncao|preposição|preposicao|advérbio|adverbio|pontuação|pontuacao|trecho|leitura)\b/.test(t)
    ) {
      return "PORTUGUES";
    }

    // Logística
    if (
      /\b(estoque|logística|logistica|armazen|armazenagem|transporte|frete|supply|curva abc|peps|ueps|fifo|lifo|ponto de pedido|modal|carga|expedição|expedicao|separação|separacao|inventário|inventario|avaria|shelf)\b/.test(t)
    ) {
      return "LOGISTICA";
    }

    // Administração e Controle
    if (
      /\b(gestão|gestao|administra|controle|auditoria|orçamento|orcamento|governança|governanca|indicador|processo|liderança|lideranca|punic|disciplin|colaborador|equipe|planejamento|estratégico|estrategico|swot|bsc|fluxograma|qualidade|compliance)\b/.test(t)
    ) {
      return "ADMINISTRACAO_CONTROLE";
    }

    // Matemática
    if (
      /\b(porcentagem|%|juros|razão|razao|proporção|proporcao|média|media|probabilidade|equação|equacao|função|funcao|logaritmo|matriz|combinatória|combinatoria|progressão|progressao|fração|fracao|raiz|log)\b/.test(t)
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
    if (!modelos.length && /\d+/.test(t)) {
      modelos.push("CALCULO_GERAL_NUMERICO");
    }
    return modelos;
  }

  function analisarEnunciado(enunciado, area) {
    const conectivos = detectarConectivos(enunciado);
    const modelosMat = detectarModelosMatematicos(enunciado);
    const temNegacao = /\b(exceto|incorreto|incorreta|errado|errada|falso|falsa|não está correto|nao esta correto|não se aplica|nao se aplica)\b/i.test(enunciado);
    const temCenarioGestao = /\b(gestor|gerente|colaborador|funcionário|funcionario|equipe|setor|empresa|organização|organizacao|decisão|decisao|medida disciplinar|punição|punicao|método|metodo|processo)\b/i.test(enunciado);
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
    const alt5 = corpo.match(/^(.*?)\s+(?:A[\)\.\-]|a\))\s+(.*?)\s+(?:B[\)\.\-]|b\))\s+(.*?)\s+(?:C[\)\.\-]|c\))\s+(.*?)\s+(?:D[\)\.\-]|d\))\s+(.*?)\s+(?:E[\)\.\-]|e\))\s+(.*)$/);
    if (alt5) {
      return {
        enunciado: limparTexto(alt5[1]),
        alternativas: {
          A: limparTexto(alt5[2]),
          B: limparTexto(alt5[3]),
          C: limparTexto(alt5[4]),
          D: limparTexto(alt5[5]),
          E: limparTexto(alt5[6])
        }
      };
    }

    const alt4 = corpo.match(/^(.*?)\s+(?:A[\)\.\-]|a\))\s+(.*?)\s+(?:B[\)\.\-]|b\))\s+(.*?)\s+(?:C[\)\.\-]|c\))\s+(.*?)\s+(?:D[\)\.\-]|d\))\s+(.*)$/);
    if (alt4) {
      return {
        enunciado: limparTexto(alt4[1]),
        alternativas: {
          A: limparTexto(alt4[2]),
          B: limparTexto(alt4[3]),
          C: limparTexto(alt4[4]),
          D: limparTexto(alt4[5])
        }
      };
    }

    return {
      enunciado: limparTexto(corpo),
      alternativas: {}
    };
  }

  function extrairQuestoes(doc) {
    const textoLimpo = limparTexto(doc.texto || "");
    const regexQuestao = /(?:^|\s)(?:quest[aã]o\s*)?(\d{1,3})[\s.\)\-]+(.+?)(?=(?:\s(?:quest[aã]o\s*)?\d{1,3}[\s.\)\-]+)|$)/gi;
    const questoes = [];
    const vistos = new Set();
    let match;

    while ((match = regexQuestao.exec(textoLimpo)) !== null) {
      const numRaw = Number(match[1]);
      if (!numRaw || numRaw > 200) continue;

      const numero = String(numRaw).padStart(2, "0");
      const { enunciado, alternativas } = separarAlternativas(match[2].trim());

      if (!enunciado || enunciado.length < 20) continue;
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
