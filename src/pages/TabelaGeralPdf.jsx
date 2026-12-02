import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { obterTabelaGeral } from '../services/tabelaGeral';
import { hojeNoEvento, partesDaData } from '../services/datas';

// Documento "Classificação Geral" (só ADMIN), para enviar às escolas: a página 1
// com a classificação e, depois, uma página por escola (na ordem da
// classificação) com a abertura dos pontos dela. Mesmo esquema do PDF de atletas
// da escola: folha A4 na tela, impressa pelo navegador ("Salvar como PDF"), com as
// logos de impressão das súmulas. Os números saem da mesma rota da tela
// (GET /api/tabela-geral), então batem com ela. Nenhum dado de aluno: o nome de
// atleta que a rota traz no atletismo e no tabuleiro não é mostrado.

const ROTULO_GENERO = { MASCULINO: 'M', FEMININO: 'F', MISTO: '' };
const ROTULO_POSICAO = { 1: '1º lugar', 2: '2º lugar', 3: '3º lugar', 4: '4º lugar', 5: '5º lugar' };

const dataDeGeracao = () => {
  const [dia, mes, ano] = partesDaData(hojeNoEvento());
  return `${dia}/${mes}/${ano}`;
};

const pontosTexto = (n) => `${n} ${Math.abs(n) === 1 ? 'ponto' : 'pontos'}`;

// "Futsal Sub 13 M", "Atletismo – Anos Finais", "Tabuleiro – Ensino Médio"
const nomeDaOrigem = (origem) => {
  const genero = ROTULO_GENERO[origem.genero] ?? origem.genero ?? '';
  if (origem.atletismo || origem.tabuleiro || origem.lancado) {
    const partes = [origem.modalidade_nome, origem.categoria_nome];
    const prova = origem.prova && origem.prova !== origem.modalidade_nome ? origem.prova : null;
    return `${partes.filter(Boolean).join(' – ')}${prova ? ` – ${prova}` : ''}${genero ? ` ${genero}` : ''}`;
  }
  // nas coletivas o misto aparece ("Vôlei Sub 15 Misto"); no atletismo e no tabuleiro, não
  return [origem.modalidade_nome, origem.categoria_nome, origem.genero === 'MISTO' ? 'Misto' : genero].filter(Boolean).join(' ');
};

const posicaoDaOrigem = (origem) => origem.posicao ?? origem.colocacao ?? null;

// Uma folha impressa com o espaçador que se repete no topo e no pé de cada página
// (a página tem margem 0, o que tira o cabeçalho e o rodapé do navegador)
function Paginas({ className = '', children }) {
  return (
    <table className={`relatorio-paginas ${className}`}>
      <thead><tr><td><div className="relatorio-margem" /></td></tr></thead>
      <tfoot><tr><td><div className="relatorio-margem" /></td></tr></tfoot>
      <tbody><tr><td>{children}</td></tr></tbody>
    </table>
  );
}

function Cabecalho({ titulo, subtitulo }) {
  return (
    <>
      <header className="relatorio-cabecalho">
        <img src="/logo-jogos-estudantis.png" alt="" />
        <div className="relatorio-titulo">
          <span className="relatorio-evento">JOGOS ESTUDANTIS 2026 – CLASSIFICAÇÃO GERAL</span>
          <span className="relatorio-escola-nome">{titulo}</span>
          <span className="relatorio-subtitulo">{subtitulo}</span>
        </div>
        <img src="/logo-barra-do-choca.png" alt="" />
      </header>
      <p className="relatorio-gerado">Gerado em {dataDeGeracao()}</p>
    </>
  );
}

function TabelaGeralPdf() {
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
    documentTitle: 'Classificacao_Geral_Jogos_Estudantis_2026',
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

  const { geral, ajustes = [], regras } = dados;
  const pontuacao = (regras?.pontuacao || [])
    .filter((p) => (regras.posicoes_que_pontuam || []).includes(p.posicao))
    .map((p) => p.pontos)
    .join('/');
  const ajustesDaEscola = (escolaId) => ajustes.filter((a) => a.escola_id === escolaId);
  const temAjuste = geral.some((e) => e.ajustes);

  return (
    <div className="page">
      <div className="container-lg">
        <header className="page-header no-print">
          <p className="eyebrow">Documento para as escolas</p>
          <h1 className="page-title">Classificação Geral (PDF)</h1>
          <p className="page-subtitle">
            Página 1 com a classificação e, depois, uma página por escola com a origem dos pontos.
            {' '}Use "Imprimir / salvar PDF" e, na janela do navegador, escolha "Salvar como PDF".
          </p>
          <div className="btn-group" style={{ justifyContent: 'flex-start', marginTop: 12 }}>
            <Link to="/tabela-geral" className="btn btn-secondary">← Voltar</Link>
            <button type="button" className="btn btn-primary" onClick={imprimir}>🖨️ Imprimir / salvar PDF</button>
          </div>
        </header>

        <p className="folha-dica no-print">
          A folha está no tamanho do papel (A4). Arraste para o lado para ver a folha inteira.
        </p>
        <div className="folha-rolagem">
          <div ref={folhaRef} className="folha-sumula relatorio-escola relatorio-geral print-area">
            <Paginas className="relatorio-pagina-classificacao">
              <Cabecalho titulo="Classificação das escolas" subtitulo="Barra do Choça, 18 a 21 de novembro de 2026" />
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
                    <th>1º (ouro)</th>
                    <th>2º (prata)</th>
                    <th>3º (bronze)</th>
                    <th>4º</th>
                    <th>5º</th>
                  </tr>
                </thead>
                <tbody>
                  {geral.map((escola) => (
                    <tr key={escola.escola_id}>
                      <td className="centro forte">{escola.posicao}º</td>
                      <td className="esquerda forte">{escola.escola_nome}{escola.ajustes ? ' *' : ''}</td>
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
              <div className="relatorio-legenda">
                <p>
                  Pontuação por colocação: {pontuacao} pontos do 1º ao 5º lugar, nas modalidades coletivas,
                  no atletismo e no tabuleiro.
                  {' '}Escolas com a mesma soma desempatam por mais 1º lugares, depois mais 2º e mais 3º; empatadas em tudo, dividem a posição.
                </p>
                {temAjuste && (
                  <p>* Escola com ajuste de pontos (punição da Comissão Disciplinar), já descontado do total; o motivo está na página da escola.</p>
                )}
              </div>
            </Paginas>

            {geral.map((escola) => {
              const origens = escola.origens || [];
              const ajustesEscola = ajustesDaEscola(escola.escola_id);
              return (
                <Paginas key={escola.escola_id} className="relatorio-pagina-escola">
                  <Cabecalho titulo={escola.escola_nome} subtitulo="Barra do Choça, 18 a 21 de novembro de 2026" />
                  <div className="relatorio-destaque">
                    <span><strong>{escola.posicao}º lugar</strong> na classificação geral</span>
                    <span><strong>{pontosTexto(escola.pontos)}</strong></span>
                  </div>
                  <table className="relatorio-tabela relatorio-origens">
                    <colgroup><col className="ro-comp" /><col className="ro-col" /><col className="ro-pontos" /></colgroup>
                    <thead>
                      <tr>
                        <th className="esquerda">Modalidade / Competição</th>
                        <th>Colocação</th>
                        <th>Pontos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {origens.length === 0 && ajustesEscola.length === 0 && (
                        <tr><td className="relatorio-sem-atletas" colSpan={3}>A escola não pontuou nesta edição.</td></tr>
                      )}
                      {origens.map((origem, i) => (
                        <tr key={`${origem.competicao_id ?? 'i'}-${i}`}>
                          <td className="esquerda">{nomeDaOrigem(origem)}</td>
                          <td className="centro">{ROTULO_POSICAO[posicaoDaOrigem(origem)] || (origem.lancado ? 'pontos lançados' : '')}</td>
                          <td className="centro">{origem.pontos}</td>
                        </tr>
                      ))}
                      {ajustesEscola.map((ajuste) => (
                        <tr key={`ajuste-${ajuste.id}`}>
                          <td className="esquerda">Ajuste da Comissão Disciplinar{ajuste.motivo ? ` – ${ajuste.motivo}` : ''}</td>
                          <td className="centro">punição</td>
                          <td className="centro">{ajuste.pontos}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td className="esquerda forte">Total</td>
                        <td />
                        <td className="centro forte">{escola.pontos}</td>
                      </tr>
                    </tfoot>
                  </table>
                </Paginas>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TabelaGeralPdf;
