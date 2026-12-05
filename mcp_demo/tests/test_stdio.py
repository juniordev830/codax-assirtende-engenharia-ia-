"""Verifica o contrato MCP entre dois processos, por stdio."""

import sys
import unittest
from pathlib import Path

from mcp import Client, StdioServerParameters
from mcp.shared.exceptions import MCPError
from mcp.types import TextResourceContents


def cliente_local() -> Client:
    return Client(
        StdioServerParameters(
            command=sys.executable,
            args=["-m", "mcp_demo.server"],
            cwd=Path(__file__).resolve().parents[2],
        )
    )


class ContratoMcpTest(unittest.IsolatedAsyncioTestCase):
    async def test_lista_e_le_as_duas_paginas_publicas(self):
        paginas = {
            "codax://ajuda/inicio": "# Primeiros passos",
            "codax://ajuda/privacidade": "# Privacidade no Codax",
        }
        async with cliente_local() as cliente:
            lista = await cliente.list_resources()
            self.assertEqual(
                {str(item.uri): item.mime_type for item in lista.resources},
                dict.fromkeys(paginas, "text/markdown"),
            )
            self.assertIsNone(lista.next_cursor)
            for uri, titulo in paginas.items():
                with self.subTest(uri=uri):
                    resultado = await cliente.read_resource(uri)
                    self.assertEqual(len(resultado.contents), 1)
                    conteudo = resultado.contents[0]
                    self.assertIsInstance(conteudo, TextResourceContents)
                    self.assertEqual(str(conteudo.uri), uri)
                    self.assertTrue(conteudo.text.startswith(titulo))
                    self.assertIn(
                        "Fonte pública: https://github.com/juniordev830/"
                        "codax-assirtende-engenharia-ia-/blob/",
                        conteudo.text,
                    )

    async def test_nao_publica_ferramentas_prompts_ou_templates(self):
        async with cliente_local() as cliente:
            self.assertEqual((await cliente.list_tools()).tools, [])
            self.assertEqual((await cliente.list_prompts()).prompts, [])
            self.assertEqual(
                (await cliente.list_resource_templates()).resource_templates, []
            )

    async def test_rejeita_uri_desconhecida_e_mantem_a_conexao(self):
        async with cliente_local() as cliente:
            with self.assertRaises(MCPError):
                await cliente.read_resource("codax://ajuda/nao-cadastrado")
            self.assertEqual(len((await cliente.list_resources()).resources), 2)
