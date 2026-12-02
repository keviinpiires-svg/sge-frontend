import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { obterTabelaGeral } from '../services/tabelaGeral';
import { Paginas, Cabecalho } from '../components/RelatorioFolha';

// Documento "Classificação por etapa de ensino" (só ADMIN): a classificação OFICIAL de
// cada etapa, definida pela organização, com os pontos e as colocações (1º a 5º lugares)
// de cada escola tirados da Tabela Geral (a mesma rota da tela). Mesmo formato A4 do
// PDF da classificação geral. Sem dado de aluno.

// Classificação oficial por etapa: a posição é a ordem da lista (1º, 2º, 3º…) e NÃO é
// recalculada pelos pontos. Para mudar, é só editar aqui. O nome é comparado com a
// Tabela Geral sem acento e sem diferença de maiúscula; escola fora das listas não entra.
const ETAPAS = [
  {
    titulo: 'ANOS INICIAIS',
    escolas: ['ADELIETA RAMALHO', 'MARIA DA GLORIA', 'MARLENE SANTANA', 'ACM', 'FRANCISCO AMORIM', 'TEODULO LEITE', 'PORTAL DO SABER']
  },
  {
    titulo: 'ANOS FINAIS',
    escolas: ['CEJA', 'CEBC', 'JOSE DIAS', 'CEBN', 'Conveniada', 'EMILIANO ZAPATA', 'MANOEL RAMOS', 'JOSENILDO LEITE']
  },
  {
    titulo: 'ENSINO MÉDIO',
    escolas: ['CETI', 'LUCIA ROCHA', 'VITORIA LIMA']
  }
];

const normalizar = (texto) => String(texto || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

// Cada escola da lista oficial, na ordem dela, com os números da Tabela Geral
const montarEtapa = (geral, etapa) => {
  const linhas = etapa.escolas.map((nome, i) => ({
    posicao_etapa: i + 1,
    nome,
    dados: geral.find((e) => normalizar(e.escola_nome) === normalizar(nome)) || null
  }));
  return { ...etapa, linhas, nao_encontradas: linhas.filter((l) => !l.dados).map((l) => l.nome) };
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

  return (
    <div className="page">
      <div className="container-lg">
        <header className="page-header no-print">
          <p className="eyebrow">Documento para as escolas</p>
          <h1 className="page-title">Classificação por etapa de ensino (PDF)</h1>
          <p className="page-subtitle">
            A classificação oficial de cada etapa, com os pontos e as colocações da Tabela Geral.
            {' '}Use "Imprimir / salvar PDF" e, na janela do navegador, escolha "Salvar como PDF".
          </p>
          <div className="btn-group" style={{ justifyContent: 'flex-start', marginTop: 12 }}>
            <Link to="/tabela-geral" className="btn btn-secondary">← Voltar</Link>
            <button type="button" className="btn btn-primary" onClick={imprimir}>🖨️ Imprimir / salvar PDF</button>
          </div>
        </header>

        {naoEncontradas.length > 0 && (
          <p className="alert alert-aviso no-print">
            Escola da lista oficial não encontrada na Tabela Geral (confira o nome; sai sem pontos): {naoEncontradas.join(', ')}.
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
                      {etapa.linhas.map(({ posicao_etapa: posicao, nome, dados: escola }) => (
                        <tr key={nome}>
                          <td className="centro forte">{posicao}º</td>
                          <td className="esquerda forte">{escola?.escola_nome ?? nome}</td>
                          <td className="centro forte">{escola ? escola.pontos : '–'}</td>
                          <td className="centro">{escola?.primeiros ?? 0}</td>
                          <td className="centro">{escola?.segundos ?? 0}</td>
                          <td className="centro">{escola?.terceiros ?? 0}</td>
                          <td className="centro">{escola?.quartos ?? 0}</td>
                          <td className="centro">{escola?.quintos ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              ))}
              <div className="relatorio-legenda">
                <p>
                  Classificação oficial de cada etapa de ensino, definida pela organização. Pontos e colocações da
                  Tabela Geral dos Jogos Estudantis 2026 (10/8/6/4/2 pontos do 1º ao 5º lugar, nas modalidades
                  coletivas, no atletismo e no tabuleiro).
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
