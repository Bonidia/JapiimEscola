#requires -Version 5.1
<#
.SYNOPSIS
Reutiliza e verifica o cenário fictício de diagnóstico usando somente a API.
.DESCRIPTION
Solicita a conta PARTICIPANTE via Get-Credential. Só solicita AUTOR/ADMINISTRADOR
quando precisa criar a base ou quando -PrepararSemDiagnostico é informado.
Não apaga, substitui, responde diagnósticos ou conclui unidades. Não acessa o banco.
A API atual não possui endpoint para configurar Avaliacao/DIAGNOSTICO.
.EXAMPLE
.\docs\scripts\preparar-cenario-diagnostico.ps1
.EXAMPLE
.\docs\scripts\preparar-cenario-diagnostico.ps1 -PrepararSemDiagnostico
#>
[CmdletBinding()]
param(
    [string]$ApiBase = 'http://localhost:3000/api/v1',
    [string]$FrontendBase = 'http://localhost:5173',
    [switch]$PrepararSemDiagnostico,
    [switch]$SomenteConsultar
)

$ErrorActionPreference = 'Stop'
$ApiBase = $ApiBase.TrimEnd('/')
$FrontendBase = $FrontendBase.TrimEnd('/')
# Autenticação somente em origens locais: não enviar credenciais a outro servidor.
foreach ($endereco in @($ApiBase, $FrontendBase)) {
    $uriLocal = [uri]$endereco
    if ($uriLocal.Scheme -notin @('http', 'https') -or -not $uriLocal.IsLoopback -or
        $uriLocal.UserInfo -or $uriLocal.Query -or $uriLocal.Fragment) {
        throw 'Use uma URL http(s) local, sem credenciais, query ou fragmento.'
    }
}

function Invoke-Japiim {
    param([string]$Metodo, [string]$Caminho, [hashtable]$Headers = @{}, $Corpo)
    $opcoes = @{
        Uri = "$ApiBase$Caminho"; Method = $Metodo; Headers = $Headers
        ErrorAction = 'Stop'; MaximumRedirection = 0; Verbose = $false; Debug = $false
    }
    try {
        if ($null -ne $Corpo) {
            $json = $Corpo | ConvertTo-Json -Depth 12 -Compress
            $opcoes.ContentType = 'application/json; charset=utf-8'
            $opcoes.Body = [System.Text.Encoding]::UTF8.GetBytes($json)
        }
        $resposta = Invoke-RestMethod @opcoes
        # Arrays JSON podem chegar como um único objeto de coleção no pipeline.
        # Emitir cada item permite filtrar módulos/formações individualmente;
        # objetos de detalhe e login continuam sendo emitidos uma única vez.
        foreach ($item in $resposta) { $item }
    } catch {
        $status = 0
        if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
        $mensagemApi = ''
        try { $mensagemApi = ($_.ErrorDetails.Message | ConvertFrom-Json).message } catch { }
        # Não propagar corpo da requisição, cabeçalhos ou resposta de login.
        $falha = [System.Exception]::new("Falha HTTP $status em $Metodo $Caminho. Confira conexão, autenticação e permissões.")
        $falha.Data['Status'] = $status
        if ($Caminho -ne '/auth/login') { $falha.Data['MensagemApi'] = $mensagemApi }
        throw $falha
    } finally {
        $json = $null
        $opcoes = $null
        $Corpo = $null
        $resposta = $null
    }
}

function Connect-Japiim {
    param([string]$Mensagem, [string[]]$Perfis)
    $credencial = $null
    $sessao = $null
    try {
        $credencial = Get-Credential -Message $Mensagem
        if ($null -eq $credencial) { throw 'Autenticação cancelada.' }
        $sessao = Invoke-Japiim POST '/auth/login' -Corpo @{
            email = $credencial.UserName
            senha = $credencial.GetNetworkCredential().Password
        }
        if (-not $sessao.token -or $sessao.usuario.perfilAcesso -notin $Perfis) {
            throw "Use uma conta com perfil: $($Perfis -join ' ou ')."
        }
        return @{ Authorization = "Bearer $($sessao.token)" }
    } finally {
        $credencial = $null
        $sessao = $null
    }
}

function Get-Diagnostico {
    param([string]$Id)
    try {
        $estado = Invoke-Japiim GET "/micromodulos/$Id/diagnostico" $participanteHeaders
        return [pscustomobject]@{ Configurado = $true; Estado = $estado }
    } catch {
        if ($_.Exception.Data['Status'] -eq 404 -and
            $_.Exception.Data['MensagemApi'] -eq 'Este micromódulo não possui diagnóstico configurado.') {
            return [pscustomobject]@{ Configurado = $false; Estado = $null }
        }
        throw
    }
}

function New-BaseTeste {
    param([string]$Titulo)
    # Só altera recursos que esta invocação acabou de criar.
    $novo = Invoke-Japiim POST '/micromodulos' $autorHeaders @{
        titulo = $Titulo; duracaoEstimadaMinutos = 5
    }
    Write-Host "CRIADO micromódulo: $($novo.id)"
    $script:alteracoes.Add("Criado micromódulo $($novo.id)")
    $rota = "/micromodulos/$($novo.id)"
    $null = Invoke-Japiim POST "$rota/unidades" $autorHeaders @{
        tipoConteudo = 'TEXTO'
        conteudoTexto = "[TESTE FICTÍCIO] Contexto, tarefa e formato compõem um prompt.`nRevise criticamente a resposta da IA."
    }
    $null = Invoke-Japiim POST "$rota/unidades" $autorHeaders @{
        tipoConteudo = 'IMAGEM'; urlMidia = $imagemUrl
        conteudoTexto = '[TESTE FICTÍCIO] Logotipo local usado para verificar a imagem.'
    }
    foreach ($enunciado in @('[TESTE] O que torna um prompt claro?', '[TESTE] É necessário revisar a resposta da IA?')) {
        $null = Invoke-Japiim POST "$rota/questoes" $autorHeaders @{
            enunciado = $enunciado
            alternativas = @(
                @{ texto = 'Contextualizar a tarefa e revisar criticamente.'; isCorreta = $true },
                @{ texto = 'Aceitar respostas sem contexto nem revisão.'; isCorreta = $false }
            )
        }
    }
    $null = Invoke-Japiim PATCH "$rota/status" $autorHeaders @{ status = 'PUBLICADO' }
    $script:alteracoes.Add('Criadas 2 unidades e 2 questões; micromódulo publicado pelas rotas existentes.')
    return Invoke-Japiim GET $rota $participanteHeaders
}

$participanteHeaders = $null
$autorHeaders = $null
$script:alteracoes = [System.Collections.Generic.List[string]]::new()
$imagemUrl = "$FrontendBase/src/assets/logo-page-1.png"
try {
    # Verificar a mídia antes de criar qualquer registro.
    $imagem = Invoke-WebRequest -Uri $imagemUrl -UseBasicParsing -MaximumRedirection 0 -ErrorAction Stop
    if ($imagem.StatusCode -ne 200 -or $imagem.Headers['Content-Type'] -notlike 'image/*') {
        throw 'A fixture de imagem não está disponível no Vite. Nenhum dado foi criado.'
    }
    $imagem = $null
    $participanteHeaders = Connect-Japiim 'Conta PARTICIPANTE de teste: informe e-mail e senha locais' @('PARTICIPANTE')
    $formacoes = @(Invoke-Japiim GET '/formacoes' $participanteHeaders)
    $modulos = @(Invoke-Japiim GET '/micromodulos' $participanteHeaders)
    if ($SomenteConsultar) {
        Write-Host 'CONSULTA: nenhum registro será criado ou alterado; não será solicitada conta de autor.'
        foreach ($resumo in $formacoes) {
            Write-Host "Formação acessível: $($resumo.id) | $($resumo.titulo)"
            $detalheFormacao = Invoke-Japiim GET "/formacoes/$($resumo.id)" $participanteHeaders
            foreach ($vinculo in $detalheFormacao.micromodulos) {
                Write-Host "  Módulo associado: $($vinculo.id) | $($vinculo.titulo)"
            }
        }
        foreach ($resumo in @($modulos | Where-Object { $_.titulo -like '[[]Teste frontend]*' })) {
            $detalhe = Invoke-Japiim GET "/micromodulos/$($resumo.id)" $participanteHeaders
            $estado = Get-Diagnostico $resumo.id
            Write-Host "Micromódulo: $($resumo.id) | $($resumo.titulo)"
            $progressoConsulta = Invoke-Japiim GET "/me/micromodulos/$($resumo.id)/progresso" $participanteHeaders
            Write-Host "  Progresso: $($progressoConsulta.unidadesConcluidas) unidades concluídas; retomada ID=$($progressoConsulta.unidadeRetomada.id); ordem=$($progressoConsulta.unidadeRetomada.ordem)."
            if (-not $estado.Configurado) {
                Write-Host '  Diagnóstico: ausente (404 específico).'
            } elseif ($estado.Estado.jaRealizado) {
                Write-Host '  Diagnóstico: já realizado por esta conta.'
            } else {
                Write-Host "  Diagnóstico: pendente; questões: $(@($estado.Estado.questoes).Count)."
            }
            foreach ($unidade in $detalhe.unidadesConteudo) {
                Write-Host "  Unidade: $($unidade.id) | tipo: $($unidade.tipoConteudo) | ordem: $($unidade.ordem)"
                if ($unidade.tipoConteudo -eq 'IMAGEM') {
                    # Informar a comparação sem imprimir URLs arbitrárias do catálogo.
                    Write-Host "  Imagem corresponde à fixture local esperada: $($unidade.urlMidia -eq $imagemUrl)"
                }
            }
        }
        return
    }
    $candidato = $null
    $diagnostico = $null
    # Não escolher por ausência de erro: confirmar diagnóstico real e unidades.
    foreach ($resumo in @($modulos | Where-Object { $_.titulo -eq '[Teste frontend] com diagnóstico' })) {
        $detalhe = Invoke-Japiim GET "/micromodulos/$($resumo.id)" $participanteHeaders
        $estado = Get-Diagnostico $resumo.id
        $textos = @($detalhe.unidadesConteudo | Where-Object { $_.tipoConteudo -eq 'TEXTO' -and $_.conteudoTexto })
        $imagens = @($detalhe.unidadesConteudo | Where-Object { $_.tipoConteudo -eq 'IMAGEM' -and $_.urlMidia -eq $imagemUrl })
        Write-Host "Candidato $($resumo.id): diagnóstico configurado=$($estado.Configurado); textos=$($textos.Count); imagens da fixture=$($imagens.Count)."
        if ($estado.Configurado -and ($estado.Estado.jaRealizado -or @($estado.Estado.questoes).Count -gt 0) -and
            $textos.Count -gt 0 -and $imagens.Count -gt 0) {
            $candidato = $detalhe
            $diagnostico = $estado
            if (-not $estado.Estado.jaRealizado) { break }
        }
    }

    if (-not $candidato) {
        foreach ($resumo in @($modulos | Where-Object { $_.titulo -eq '[Teste frontend] base aguardando diagnóstico via backend' })) {
            $detalhe = Invoke-Japiim GET "/micromodulos/$($resumo.id)" $participanteHeaders
            $estado = Get-Diagnostico $resumo.id
            if (@($detalhe.unidadesConteudo | Where-Object { $_.tipoConteudo -eq 'TEXTO' -and $_.conteudoTexto }).Count -gt 0 -and
                @($detalhe.unidadesConteudo | Where-Object { $_.tipoConteudo -eq 'IMAGEM' -and $_.urlMidia -eq $imagemUrl }).Count -gt 0) {
                $candidato = $detalhe
                $diagnostico = $estado
                break
            }
        }
    }
    $formacao = $null
    if ($candidato) {
        foreach ($resumo in @($formacoes | Where-Object { $_.titulo -eq '[Teste frontend] Diagnóstico e entrada no estudo' })) {
            $detalhe = Invoke-Japiim GET "/formacoes/$($resumo.id)" $participanteHeaders
            if (@($detalhe.micromodulos | Where-Object { $_.id -eq $candidato.id }).Count -gt 0) {
                $formacao = $detalhe
                break
            }
        }
        $alteracoes.Add("Reutilizado micromódulo publicado $($candidato.id), com unidades de texto/imagem; diagnóstico consultado separadamente.")
    }

    if (-not $candidato -or -not $formacao -or $PrepararSemDiagnostico) {
        if (-not $candidato) { Write-Host 'Motivo da autenticação de autor: nenhum micromódulo de teste atende aos critérios de reutilização.' }
        elseif (-not $formacao) { Write-Host "Motivo da autenticação de autor: nenhuma formação de teste acessível foi encontrada associada ao módulo $($candidato.id)." }
        else { Write-Host 'Motivo da autenticação de autor: foi solicitado preparar o cenário adicional sem diagnóstico.' }
        $autorHeaders = Connect-Japiim 'Conta AUTOR ou ADMINISTRADOR para criar somente dados fictícios' @('AUTOR', 'ADMINISTRADOR')
    }
    if (-not $candidato) {
        # Esta base é válida, mas não será apresentada como diagnóstico configurado.
        $candidato = New-BaseTeste '[Teste frontend] base aguardando diagnóstico via backend'
        $diagnostico = Get-Diagnostico $candidato.id
    }
    if (-not $formacao) {
        # Não publicar nem modificar formação preexistente desconhecida.
        $formacao = Invoke-Japiim POST '/formacoes' $autorHeaders @{
            titulo = '[Teste frontend] Diagnóstico e entrada no estudo'
            descricao = 'Dados fictícios para teste local; não representam material didático validado.'
        }
        Write-Host "CRIADA formação: $($formacao.id)"
        $null = Invoke-Japiim POST "/formacoes/$($formacao.id)/micromodulos" $autorHeaders @{ micromoduloId = $candidato.id }
        $null = Invoke-Japiim PATCH "/formacoes/$($formacao.id)/status" $autorHeaders @{ status = 'PUBLICADO' }
        $alteracoes.Add("Criada e publicada formação $($formacao.id), associada ao módulo publicado.")
    } else {
        $alteracoes.Add("Reutilizada formação publicada $($formacao.id); associações preservadas.")
    }

    if ($PrepararSemDiagnostico) {
        $sem = $null
        foreach ($resumo in @($modulos | Where-Object { $_.titulo -eq '[Teste frontend] sem diagnóstico' })) {
            $detalhe = Invoke-Japiim GET "/micromodulos/$($resumo.id)" $participanteHeaders
            $estado = Get-Diagnostico $resumo.id
            if (-not $estado.Configurado -and
                @($detalhe.unidadesConteudo | Where-Object { $_.tipoConteudo -eq 'TEXTO' -and $_.conteudoTexto }).Count -gt 0 -and
                @($detalhe.unidadesConteudo | Where-Object { $_.tipoConteudo -eq 'IMAGEM' -and $_.urlMidia -eq $imagemUrl }).Count -gt 0) {
                $sem = $detalhe
                $alteracoes.Add("Reutilizado módulo sem diagnóstico $($sem.id).")
                break
            }
        }
        if (-not $sem) { $sem = New-BaseTeste '[Teste frontend] sem diagnóstico' }
        if ((Get-Diagnostico $sem.id).Configurado) { throw 'O módulo adicional possui diagnóstico; não será tratado como ausente.' }
        $atual = Invoke-Japiim GET "/formacoes/$($formacao.id)" $participanteHeaders
        if (@($atual.micromodulos | Where-Object { $_.id -eq $sem.id }).Count -eq 0) {
            $null = Invoke-Japiim POST "/formacoes/$($formacao.id)/micromodulos" $autorHeaders @{ micromoduloId = $sem.id }
            $alteracoes.Add("Associado módulo sem diagnóstico $($sem.id), sem reordenar vínculos existentes.")
        }
        Write-Host "Módulo sem diagnóstico: $($sem.id)"
        Write-Host "$FrontendBase/modulo/$($sem.id)"
    }

    # GETs finais com credenciais do participante, sem consumir sua tentativa.
    $verificada = Invoke-Japiim GET "/formacoes/$($formacao.id)" $participanteHeaders
    $unidades = @(Invoke-Japiim GET "/micromodulos/$($candidato.id)/unidades" $participanteHeaders)
    $progresso = Invoke-Japiim GET "/me/micromodulos/$($candidato.id)/progresso" $participanteHeaders
    if ($verificada.status -ne 'PUBLICADO' -or
        @($verificada.micromodulos | Where-Object { $_.id -eq $candidato.id -and $_.status -eq 'PUBLICADO' }).Count -eq 0) {
        throw 'Não foi possível confirmar o acesso publicado ao cenário.'
    }
    $diagnostico = Get-Diagnostico $candidato.id
    Write-Host ''
    foreach ($acao in $alteracoes) { Write-Host $acao }
    Write-Host "Formação verificada como participante: $($formacao.id)"
    Write-Host "Micromódulo verificado como participante: $($candidato.id)"
    Write-Host "Unidades disponíveis: $($unidades.Count); concluídas por esta conta: $($progresso.unidadesConcluidas)."
    Write-Host "$FrontendBase/modulo/$($candidato.id)/diagnostico"
    Write-Host "$FrontendBase/modulo/$($candidato.id)"
    if (-not $diagnostico.Configurado) {
        Write-Warning 'BLOQUEIO: a API não oferece rota para configurar DIAGNOSTICO. A base foi preparada, mas ainda não é um cenário de diagnóstico funcional. Encaminhar o ID ao backend (card O2ndy61G).'
    } elseif ($diagnostico.Estado.jaRealizado) {
        Write-Warning 'Diagnóstico já realizado por esta conta. Use outra conta fictícia para testar o preenchimento; nenhuma tentativa foi apagada.'
    } elseif (@($diagnostico.Estado.questoes).Count -eq 0) {
        Write-Warning 'BLOQUEIO: diagnóstico configurado sem questões. Não foi liberado conteúdo nem criado estado inválido.'
    } else {
        Write-Host "Diagnóstico pendente verificado: $(@($diagnostico.Estado.questoes).Count) questões com alternativas. Nenhuma resposta enviada."
    }
} finally {
    $participanteHeaders = $null
    $autorHeaders = $null
}
