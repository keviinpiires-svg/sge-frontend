import { hojeNoEvento, partesDaData } from '../services/datas';

// Peças comuns dos documentos A4 da Tabela Geral (classificação geral e por etapa):
// a folha com margem repetida em cada página e o cabeçalho com as logos das súmulas.

const dataDeGeracao = () => {
  const [dia, mes, ano] = partesDaData(hojeNoEvento());
  return `${dia}/${mes}/${ano}`;
};

// Uma folha impressa com o espaçador que se repete no topo e no pé de cada página
// (a página tem margem 0, o que tira o cabeçalho e o rodapé do navegador)
export function Paginas({ className = '', children }) {
  return (
    <table className={`relatorio-paginas ${className}`}>
      <thead><tr><td><div className="relatorio-margem" /></td></tr></thead>
      <tfoot><tr><td><div className="relatorio-margem" /></td></tr></tfoot>
      <tbody><tr><td>{children}</td></tr></tbody>
    </table>
  );
}

export function Cabecalho({ evento = 'JOGOS ESTUDANTIS 2026 – CLASSIFICAÇÃO GERAL', titulo, subtitulo }) {
  return (
    <>
      <header className="relatorio-cabecalho">
        <img src="/logo-jogos-estudantis.png" alt="" />
        <div className="relatorio-titulo">
          <span className="relatorio-evento">{evento}</span>
          {titulo && <span className="relatorio-escola-nome">{titulo}</span>}
          <span className="relatorio-subtitulo">{subtitulo}</span>
        </div>
        <img src="/logo-barra-do-choca.png" alt="" />
      </header>
      <p className="relatorio-gerado">Gerado em {dataDeGeracao()}</p>
    </>
  );
}
