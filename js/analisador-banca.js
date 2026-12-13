// js/analisador-banca.js
const AnalisadorBanca = (() => {
  function limparTexto(str = "") {
    return str
      .replace(/([A-Za-zÀ-ÿ]{2,})\s*-\s+([a-zà-ÿ]{2,})/g, "$1$2")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/\s+/g, " ")
      .trim();
  }

  function ignorarPrimeiraPagina(textoBruto = "") {
    const matchPag2 = textoBruto.match(/---\s*P[ÁA]GINA\s*2\s*---/i);
    if (matchPag2 && typeof matchPag2.index === "number") {
      return textoBruto.slice(matchPag2.index);
    }
    return textoBruto;
  }

  function ehTextoDeInstrucao(texto = "") {
    return /\b(ser[áa] eliminado|processo seletivo p[úu]blico|funda[çc][ãa]o cesgranrio|cesgranrio\.org\.br|caderno de quest[õo]es|cart[ãa]o-resposta|caneta esferogr[áa]fica|lista de presen[çc]a|dura[çc][ãa]o das provas|fiscal|edital n[ºo]?)\b/i.test(texto);
  }

  function detectarArea(texto) {
    const t = texto.toLowerCase();

    // Se tem estrutura/perguntas típicas de prova de Inglês e não é questão de gramática/literatura em Português
    const pistasIngles = (t.match(/\b(the|and|of|to|in|for|with|that|from|which|according to|paragraph|author|text|word|refers to|means|correct)\b/g) || []).length;
    const temPortuguesExpl = /\b(língua portuguesa|português|portugues|olavo bilac|soneto|crase|sujeito|predicado|vírgula|virgula|concordância|concordancia|regência|regencia)\b/.test(t);

    if (!temPortuguesExpl && (/\b(língua inglesa|idioma inglês|inglês|which refers to|according to the text|in the fragment)\b/.test(t) || pistasIngles >= 6)) {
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
      /\b(gestão|gestao|administra|controle|auditoria|orçamento|orcamento|governança|governanca|indicador|processo|liderança|lideranca|punic|disciplin|colaborador|equipe|setor|empresa|organização|organizacao|públicos de interesse|stakeholder|decisão|decisao|planejamento|estratégico|estrategico|marketing|mercado|swot|bsc|fluxograma|qualidade|compliance|vpl|viabilidade econômica|viabilidade economica)\b/.test(t)
    ) {
      return "ADMINISTRACAO_CONTROLE";
    }

    if (
      /\b(porcentagem|juros|razão|razao|proporção|proporcao|média|media|probabilidade|equação|equacao|função|funcao|logaritmo|matriz|combinatória|combinatoria|progressão|progressao|fração|fracao|raiz|estatística|estatistica)\b/.test(t)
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

  function detectarModelosMatematicos(enunciado, area) {
    // Em questões de Inglês ou Português, não marca modelo matemático salvo comando explícito de cálculo
    if (area === "INGLES" || area === "PORTUGUES") {
      return [];
    }

    const modelos = [];
    const t = enunciado.toLowerCase();
    const pedeCalculo = /\b(calcule|calcular|determine|quanto|qual o valor|qual é o valor|lucro|prejuízo|prejuizo|juros|desconto|acréscimo|acrescimo|taxa|percentual|média|media|probabilidade|total|saldo|vpl|viabilidade)\b/.test(t);

    if (!pedeCalculo && area !== "MATEMATICA") {
      return [];
    }

    if (/(%|porcento|por cento|desconto|acréscimo|acrescimo|taxa percentual|percentual)/.test(t) && pedeCalculo) {
      modelos.push("PORCENTAGEM_VARIACAO");
    }
    if (/\b(proporcional|razão|razao|regra de três|regra de tres|diretamente|inversamente)\b/.test(t)) {
      modelos.push("PROPORCAO_REGRA_DE_TRES");
    }
    if (/\b(juros|capital|montante|parcela|amortização|amortizacao|taxa de juros|valor presente|fluxo de caixa|vpl)\b/.test(t)) {
      modelos.push("MATEMATICA_FINANCEIRA_JUROS");
    }
    if (/\b(média|media|mediana|moda|desvio|variância|variancia|probabilidade|estatística|estatistica)\b/.test(t)) {
      modelos.push("ESTATISTICA_PROBABILIDADE");
    }
    if (/\b(estoque|giro|lote econômico|lote economico|capacidade|tempo de ciclo|lead time)\b/.test(t) && pedeCalculo) {
      modelos.push("CALCULO_LOGISTICO_OPERACIONAL");
    }
    if (!modelos.length && (area === "MATEMATICA" || pedeCalculo)) {
      modelos.push("CALCULO_GERAL_NUMERICO");
    }

    return modelos;
  }

  function analisarEnunciado(enunciado, area) {
    const conectivos = detectarConectivos(enunciado);
    const modelosMat = detectarModelosMatematicos(enunciado, area);
    const temNegacao = area !== "INGLES" && /\b(exceto|incorreto|incorreta|errado|errada|falso|falsa|não está correto|nao esta correto|não se aplica|nao se aplica|não fazem parte|nao fazem parte)\b/i.test(enunciado);
    const temCenarioGestao = area !== "INGLES" && area !== "PORTUGUES" && /\b(gestor|gerente|diretor|colaborador|funcionário|funcionario|equipe|setor|empresa|organização|organizacao|decisão|decisao|medida disciplinar|punição|punicao|método|metodo|processo|marketing)\b/i.test(enunciado);
    const temMatematica = modelosMat.length > 0;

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
      modelos_matematicos: modelosMat
    };
  }

  function separarAlternativas(corpo) {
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
    const textoSemPag1 = ignorarPrimeiraPagina(doc.texto || "");
    const textoLimpo = limparTexto(
      textoSemPag1.replace(/---\s*P[ÁA]GINA\s*\d+\s*---/gi, " ")
    );

    const regexQuestao = /(?:^|\s)(?:quest[aã]o\s*)?(\d{1,3})[\s.\)\-]+(.+?)(?=(?:\s(?:quest[aã]o\s*)?\d{1,3}[\s.\)\-]+)|$)/gi;
    const questoes = [];
    const vistos = new Set();
    let match;

    while ((match = regexQuestao.exec(textoLimpo)) !== null) {
      const numRaw = Number(match[1]);
      if (!numRaw || numRaw > 100) continue;

      const numero = String(numRaw).padStart(2, "0");
      const { enunciado, alternativas } = separarAlternativas(match[2].trim());
      const blocoCompleto = `${enunciado} ${Object.values(alternativas).join(" ")}`;

      if (!enunciado || enunciado.length < 25) continue;
      if (ehTextoDeInstrucao(blocoCompleto)) continue;
      if (vistos.has(numero)) continue;
      vistos.add(numero);

      const area = detectarArea(blocoCompleto);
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
