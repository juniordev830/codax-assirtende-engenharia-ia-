"""Expõe somente resumos estáticos da documentação pública do Codax."""

from mcp.server import MCPServer

_FONTE = (
    "https://github.com/juniordev830/codax-assirtende-engenharia-ia-/blob/"
    "65c3f04f03d85f6f4677c37ab815452685ff3e91/README.md"
)
servidor = MCPServer("Codax — documentação pública")


@servidor.resource("codax://ajuda/inicio", mime_type="text/markdown")
def inicio() -> str:
    """Visão geral do modo local e dos pontos de entrada do Codax."""
    return (
        "# Primeiros passos\n\n"
        "O Codax tem frontend React e backend FastAPI. Sem chave de API, "
        "o chat usa respostas locais determinísticas e não consulta um modelo. "
        "A saúde do backend é indicada por GET /api/health.\n\n"
        f"Fonte pública: {_FONTE}#estado-atual\n"
    )


@servidor.resource("codax://ajuda/privacidade", mime_type="text/markdown")
def privacidade() -> str:
    """Escopo dos dados e limites da integração externa no Codax."""
    return (
        "# Privacidade no Codax\n\n"
        "O histórico do chat no navegador é opcional. A integração com IA "
        "externa é opcional, exige uma chave no backend e pode gerar custos. "
        "Este servidor MCP não usa essa integração, não lê arquivos indicados "
        "pelo cliente e não oferece comandos nem ferramentas.\n\n"
        f"Fonte pública: {_FONTE}#configuração\n"
    )


if __name__ == "__main__":
    servidor.run(transport="stdio")
