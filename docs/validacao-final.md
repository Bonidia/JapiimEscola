# Validação final do MVP — Japiim Educadores

**Data de referência:** 1º de dezembro de 2026\
**Versão funcional validada:** `7a106f6`\
**Disciplina:** Oficina de Integração 1 — UTFPR, Campus Cornélio Procópio

## 1. Objetivo

Consolidar os resultados das verificações realizadas na versão final do MVP do Japiim Educadores, considerando sua instalação, funcionamento, integração, desempenho e principais fluxos de utilização.

## 2. Testes automatizados

| Verificação          | Resultado registrado |
| -------------------- | -------------------- |
| Testes de front-end  | 40 aprovados         |
| Testes de back-end   | 157 aprovados        |
| Lint do front-end    | Aprovado             |
| Build do front-end   | Aprovado             |
| Build do back-end    | Aprovado             |
| Verificação de tipos | Aprovada             |
| Integração contínua  | Aprovada             |

A execução da integração contínua pode ser consultada no [GitHub Actions](https://github.com/Bonidia/JapiimEscola/actions/runs/46638993767).

## 3. Validação funcional

A validação do MVP em ambiente local contemplou:

- Instalação limpa e aplicação das migrations;
- Carregamento da formação piloto;
- Jornada de aprendizagem do participante;
- Diagnóstico, unidades de conteúdo, atividade e avaliação final;
- Emissão e validação pública de certificados;
- Acesso administrativo;
- Exportação dos quatro conjuntos de dados em CSV e JSON.

Os testes utilizaram dados fictícios.

## 4. Teste de carga

No cenário documentado de chegadas escalonadas, os 50 participantes permaneceram simultaneamente no fluxo principal e concluíram a jornada sem erros nas quatro execuções.

Na execução de referência, foram realizadas 1.100 requisições, com percentil 95 geral de 71 ms.

Os procedimentos, parâmetros, resultados do cenário extremo e limitações estão disponíveis no relatório de teste de carga.

## 5. Verificação das interfaces

Foram realizadas verificações locais em larguras de 320, 390 e 1366 pixels, contemplando a apresentação das unidades e da atividade de aprendizagem.

Também foram verificadas a impressão do certificado em formato A4 horizontal e a validação pública de códigos existentes e inexistentes.

## 6. Escopo da validação

Os resultados demonstram a viabilidade do MVP em ambiente local. A implantação institucional deverá incluir a configuração da infraestrutura, a homologação do serviço de e-mail, o tratamento dos alertas de segurança das dependências e a reavaliação dos requisitos não funcionais no ambiente de destino.

Os registros históricos de desenvolvimento permanecem disponíveis no diretório `docs/`.
