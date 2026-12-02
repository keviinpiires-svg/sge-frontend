import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { obterTabelaGeral } from '../services/tabelaGeral';
import { Paginas, Cabecalho } from '../components/RelatorioFolha';

// Documento "Classificação por etapa de ensino" (só ADMIN): as escolas de cada etapa
// na ordem dos pontos da Tabela Geral (a mesma rota e o mesmo desempate da tela), com
// a posição recontada dentro da etapa. Mesmo formato A4 do PDF da classificação geral.
// Sem dado de aluno.

// Escolas de cada etapa e até que posição aparecem. Para mudar, é só editar aqui: o
// nome é comparado sem acento e sem diferença de maiúscula. Escola fora das listas não
// entra neste documento.
const ETAPAS = [
  { titulo: 'ANOS INICIAIS', ate: 5, escolas: ['ADELIETA RAMALHO', 'MARIA DA GLORIA', 'MARLENE SANTANA', 'ACM', 'FRANCISCO AMORIM'] },
  { titulo: 'ANOS FINAIS', ate: 3, escolas: ['CEJA', 'CEBC', 'JOSE DIAS', 'CEBN', 'Conveniada'] },
  { titulo: 'ENSINO MÉDIO', ate: 3, escolas: ['CETI', 'LUCIA ROCHA', 'VITORIA LIMA'] }
];

const normalizar = (texto) => String(texto || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

// Empatadas em tudo pelo critério da Tabela Geral: mesma soma e mesmos 1º, 2º e 3º lugares
const empatadas = (a, b) => a.pontos === b.pontos && a.primeiros === b.primeiros
  && a.segundos === b.segundos && a.terceiros === b.terceiros;

// As escolas da etapa na ordem da Tabela Geral (que já vem desempatada), com a posição
// recontada: empate em tudo divide a posição (1, 1, 3), como na tela
const montarEtapa = (geral, etapa) => {
  const nomes = new Set(etapa.escolas.map(normalizar));
  const daEtapa = geral.filter((e) => nomes.has(normalizar(e.escola_nome)));
  const linhas = [];
  daEtapa.forEach((escola, i) => {
    const anterior = linhas[i - 1];
    const posicao = anterior && empatadas(anterior, escola) ? anterior.posicao_etapa : i + 1;
    linhas.push({ ...escola, posicao_etapa: posicao });
  });
  const achadas = new Set(daEtapa.map((e) => normalizar(e.escola_nome)));
  return {
    ...etapa,
    linhas: linhas.filter((l) => l.posicao_etapa <= etapa.ate),
    nao_encontradas: etapa.escolas.filter((n) => !achadas.has(normalizar(n))),
    empates: linhas.filter((l, i) => i > 0 && l.posicao_etapa === linhas[i - 1].posicao_etapa && l.posicao_etapa <= etapa.ate)
  };
};

function TabelaGeralEtapasPdf() {
  const [carga, setCarga] = useState(null);
  const [tentativa, setTentativa] = useState(0);
  const folhaRef = useRef(null);

  useEffect(() => {
    let ativo = true;
    obterTabelaGeral()
      .then((dados) => { if (ativo) setCarga({ tentativa, dados, erro: '' }); })
      .catch((falha) => { if (ativo) setCarga({ tentativa, dados: null, erro: falha.mensagem }); });
    return () => { ativo = false; };
  }, [tentativa]);

  const pronto = carga?.tentativa === tentativa;
  const dados = pronto ? carga.dados : null;
  const erro = pronto ? carga.erro : '';

  const imprimir = useReactToPrint({
    contentRef: folhaRef,
    documentTitle: 'Classificacao_por_Etapa_Jogos_Estudantis_2026',
    pageStyle: `
      @page { size: A4 portrait; margin: 0; }
      html, body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    `
  });

  if (!pronto) {
    return (
      <div className="page"><div className="container-lg">
        <div className="card"><div className="state">
          <div className="spinner" />
          <p className="state-text">Montando a classificação… o servidor pode levar até um minuto para acordar.</p>
        </div></div>
      </div></div>
    );
  }

  if (erro) {
    return (
      <div className="page"><div className="container-lg">
        <div className="card"><div className="state state-error">
          <div className="state-icon">⚠️</div>
          <p className="state-title">Não foi possível montar a classificação</p>
          <p className="state-text">{erro}</p>
          <button type="button" className="btn btn-primary" onClick={() => setTentativa((t) => t + 1)}>Tentar novamente</button>
        </div></div>
      </div></div>
    );
  }

  const etapas = ETAPAS.map((etapa) => montarEtapa(dados.geral, etapa));
  const naoEncontradas = etapas.flatMap((e) => e.nao_encontradas);
  const comEmpate = etapas.filter((e) => e.empates.length > 0);

  return (
    <div className="page">
      <div className="container-lg">
        <header className="page-header no-print">
          <p className="eyebrow">Documento para as escolas</p>
          <h1 className="page-title">Classificação por etapa de ensino (PDF)</h1>
          <p className="page-subtitle">
            As escolas de cada etapa na ordem dos pontos da Tabela Geral, com a posição contada dentro da etapa.
            {' '}Use "Imprimir / salvar PDF" e, na janela do navegador, escolha "Salvar como PDF".
          </p>
          <div className="btn-group" style={{ justifyContent: 'flex-start', marginTop: 12 }}>
            <Link to="/tabela-geral" className="btn btn-secondary">← Voltar</Link>
            <button type="button" className="btn btn-primary" onClick={imprimir}>🖨️ Imprimir / salvar PDF</button>
          </div>
        </header>

        {naoEncontradas.length > 0 && (
          <p className="alert alert-aviso no-print">
            Escola da lista não encontrada na Tabela Geral (confira o nome): {naoEncontradas.join(', ')}.
          </p>
        )}
        {comEmpate.length > 0 && (
          <p className="alert alert-aviso no-print">
            Empate em tudo dentro da etapa (mesma posição): {comEmpate.map((e) => e.titulo).join(', ')}.
          </p>
        )}

        <p className="folha-dica no-print">
          A folha está no tamanho do papel (A4). Arraste para o lado para ver a folha inteira.
        </p>
        <div className="folha-rolagem">
          <div ref={folhaRef} className="folha-sumula relatorio-escola relatorio-geral print-area">
            <Paginas>
              <Cabecalho
                evento="JOGOS ESTUDANTIS 2026 – CLASSIFICAÇÃO POR ETAPA DE ENSINO"
                subtitulo="Barra do Choça, 18 a 21 de novembro de 2026"
              />
              {etapas.map((etapa) => (
                <section className="relatorio-etapa" key={etapa.titulo}>
                  <h2 className="relatorio-equipe-titulo">{etapa.titulo}</h2>
                  <table className="relatorio-tabela relatorio-classificacao">
                    <colgroup>
                      <col className="rc-pos" /><col className="rc-escola" /><col className="rc-pontos" />
                      <col className="rc-col" /><col className="rc-col" /><col className="rc-col" /><col className="rc-col" /><col className="rc-col" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>Posição</th>
                        <th className="esquerda">Escola</th>
                        <th>Pontos</th>
                        <th>1º lugares</th>
                        <th>2º lugares</th>
                        <th>3º lugares</th>
                        <th>4º lugares</th>
                        <th>5º lugares</th>
                      </tr>
                    </thead>
                    <tbody>
                      {etapa.linhas.length === 0 && (
                        <tr><td className="relatorio-sem-atletas" colSpan={8}>Nenhuma escola desta etapa na Tabela Geral.</td></tr>
                      )}
                      {etapa.linhas.map((escola) => (
                        <tr key={escola.escola_id}>
                          <td className="centro forte">{escola.posicao_etapa}º</td>
                          <td className="esquerda forte">{escola.escola_nome}</td>
                          <td className="centro forte">{escola.pontos}</td>
                          <td className="centro">{escola.primeiros}</td>
                          <td className="centro">{escola.segundos}</td>
                          <td className="centro">{escola.terceiros}</td>
                          <td className="centro">{escola.quartos ?? 0}</td>
                          <td className="centro">{escola.quintos ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              ))}
              <div className="relatorio-legenda">
                <p>
                  Ordem e pontos da Tabela Geral dos Jogos Estudantis 2026 (10/8/6/4/2 pontos do 1º ao 5º lugar, nas
                  modalidades coletivas, no atletismo e no tabuleiro). Mesma soma: desempata quem tem mais 1º lugares,
                  depois mais 2º e mais 3º; empatadas em tudo, dividem a posição. A posição é contada dentro de cada etapa.
                </p>
              </div>
            </Paginas>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TabelaGeralEtapasPdf;
