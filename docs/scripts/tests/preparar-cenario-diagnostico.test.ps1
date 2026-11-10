# Testes de orquestração em memória: não fazem HTTP nem acessam banco/credenciais reais.
# Executar da raiz: pwsh -NoProfile -File docs/scripts/tests/preparar-cenario-diagnostico.test.ps1
$ErrorActionPreference = 'Stop'
$alvo = Join-Path $PSScriptRoot '../preparar-cenario-diagnostico.ps1'

function Assert-Teste($Condicao, [string]$Mensagem) {
    if (-not $Condicao) { throw "Falhou: $Mensagem" }
}

function Get-Credential {
    param($Message)
    $global:JapiimTestelogins++
    # SecureString vazio é suficiente para o mock de login; não é uma senha real.
    [pscredential]::new('fixture@example.test', [securestring]::new())
}

function Invoke-WebRequest {
    param($Uri, [switch]$UseBasicParsing, $MaximumRedirection, $ErrorAction)
    [pscustomobject]@{ StatusCode = 200; Headers = @{ 'Content-Type' = 'image/png' } }
}

function Throw-HttpTeste([int]$Status, [string]$Message) {
    $response = [System.Net.Http.HttpResponseMessage]::new([System.Net.HttpStatusCode]$Status)
    $exception = [Microsoft.PowerShell.Commands.HttpResponseException]::new('Falha simulada', $response)
    $record = [System.Management.Automation.ErrorRecord]::new($exception, 'HttpTeste', 'InvalidOperation', $null)
    $record.ErrorDetails = [System.Management.Automation.ErrorDetails]::new((@{ message = $Message } | ConvertTo-Json))
    throw $record
}

function Invoke-RestMethod {
    param($Uri, $Method, $Headers, $ErrorAction, $MaximumRedirection, $Verbose, $Debug, $ContentType, $Body)
    $path = ([uri]$Uri).AbsolutePath.Replace('/api/v1', '')
    $global:JapiimTestechamadas.Add("$Method $path")
    $dados = $null
    if ($Body) { $dados = [System.Text.Encoding]::UTF8.GetString($Body) | ConvertFrom-Json }
    if ($path -eq '/auth/login') {
        $perfil = if ($global:JapiimTestelogins -eq 1) { 'PARTICIPANTE' } else { 'ADMINISTRADOR' }
        if ($global:JapiimTestemodo -eq 'perfil-invalido') { $perfil = 'AUTOR' }
        return @{ token = 'TOKEN-SIMULADO-NAO-EXIBIR'; usuario = @{ perfilAcesso = $perfil } }
    }
    Assert-Teste ($Headers.Authorization -eq 'Bearer TOKEN-SIMULADO-NAO-EXIBIR') 'cabeçalho só em memória'
    # Invoke-RestMethod entrega o array JSON como um objeto de coleção no pipeline.
    if ($Method -eq 'GET' -and $path -eq '/micromodulos') { return ,@($global:JapiimTestemodulos) }
    if ($Method -eq 'GET' -and $path -eq '/formacoes') { return ,@($global:JapiimTesteformacoes) }
    if ($Method -eq 'POST' -and $path -eq '/micromodulos') {
        Assert-Teste (-not $dados.status) 'não envia publicação no POST de módulo'
        $novo = [pscustomobject]@{ id = "m$($global:JapiimTestemodulos.Count + 1)"; titulo = $dados.titulo; status = 'RASCUNHO'; unidadesConteudo = @() }
        $global:JapiimTestemodulos += $novo
        return $novo
    }
    if ($Method -eq 'POST' -and $path -eq '/formacoes') {
        $nova = [pscustomobject]@{ id = 'f1'; titulo = $dados.titulo; status = 'RASCUNHO'; micromodulos = @() }
        $global:JapiimTesteformacoes += $nova
        return $nova
    }
    if ($path -match '^/micromodulos/([^/]+)(.*)$') {
        $id = $Matches[1]; $sufixo = $Matches[2]
        $m = @($global:JapiimTestemodulos | Where-Object id -eq $id)[0]
        if ($sufixo -eq '/diagnostico') {
            if ($global:JapiimTestemodo -eq '404-generico') { Throw-HttpTeste 404 'Rota não encontrada.' }
            if ($global:JapiimTestesemDiagnostico -contains $id) { Throw-HttpTeste 404 'Este micromódulo não possui diagnóstico configurado.' }
            return @{ jaRealizado = ($global:JapiimTestemodo -eq 'realizado'); questoes = @(@{ id = 'q1'; alternativas = @(@{ id = 'a1' }, @{ id = 'a2' }) }) }
        }
        if ($sufixo -eq '/unidades' -and $Method -eq 'POST') {
            $m.unidadesConteudo += $dados
            return @{ id = 'u' }
        }
        if ($sufixo -eq '/questoes' -and $Method -eq 'POST') {
            Assert-Teste (@($dados.alternativas).Count -eq 2) 'duas alternativas'
            Assert-Teste (@($dados.alternativas | Where-Object isCorreta).Count -eq 1) 'uma alternativa correta'
            return @{ id = 'q' }
        }
        if ($sufixo -eq '/status') {
            Assert-Teste ($m.unidadesConteudo.Count -ge 2) 'unidades antes de publicar módulo'
            $m.status = $dados.status
            $global:JapiimTestesemDiagnostico += $m.id
            return $m
        }
        if ($sufixo -eq '/unidades') { return ,@($m.unidadesConteudo) }
        if (-not $sufixo) { return $m }
    }
    if ($path -match '^/formacoes/([^/]+)(.*)$') {
        $id = $Matches[1]; $sufixo = $Matches[2]
        $f = @($global:JapiimTesteformacoes | Where-Object id -eq $id)[0]
        if ($sufixo -eq '/micromodulos') {
            $m = @($global:JapiimTestemodulos | Where-Object id -eq $dados.micromoduloId)[0]
            Assert-Teste ($m.status -eq 'PUBLICADO') 'publicação antes da associação'
            $f.micromodulos += $m
            return $f
        }
        if ($sufixo -eq '/status') {
            Assert-Teste ($f.micromodulos.Count -gt 0) 'associação antes de publicar formação'
            $f.status = $dados.status
        }
        return $f
    }
    if ($path -like '/me/micromodulos/*/progresso') { return @{ unidadesConcluidas = 0; unidadeRetomada = @{ id = 'u-retomada'; ordem = 1 } } }
    throw "Consulta não prevista: $Method $path"
}

function Reset-Teste([string]$Modo) {
    $global:JapiimTestemodo = $Modo
    $global:JapiimTestelogins = 0
    $global:JapiimTestechamadas = [System.Collections.Generic.List[string]]::new()
    $global:JapiimTestesemDiagnostico = @()
    $global:JapiimTestemodulos = @()
    $global:JapiimTesteformacoes = @()
    if ($Modo -ne 'criar') {
        $m = [pscustomobject]@{
            id = 'm1'; titulo = '[Teste frontend] com diagnóstico'; status = 'PUBLICADO'
            unidadesConteudo = @(
                @{ tipoConteudo = 'TEXTO'; conteudoTexto = 'Fictício' },
                @{ tipoConteudo = 'IMAGEM'; urlMidia = 'http://localhost:5173/src/assets/logo-page-1.png' }
            )
        }
        $global:JapiimTestemodulos = @($m)
        $global:JapiimTesteformacoes = @([pscustomobject]@{ id = 'f1'; titulo = '[Teste frontend] Diagnóstico e entrada no estudo'; status = 'PUBLICADO'; micromodulos = @($m) })
    }
}

Reset-Teste 'reutilizar'
$global:JapiimTestemodulos += [pscustomobject]@{ id = 'm2'; titulo = '[Teste frontend] diagnóstico vazio'; status = 'PUBLICADO' }
$global:JapiimTestemodulos += [pscustomobject]@{ id = 'm3'; titulo = '[Teste frontend] sem diagnóstico'; status = 'PUBLICADO' }
$global:JapiimTesteformacoes += [pscustomobject]@{ id = 'f2'; titulo = 'Outra formação'; status = 'PUBLICADO' }
$saida = (& $alvo 6>&1 3>&1 | Out-String)
Assert-Teste ($global:JapiimTestelogins -eq 1) 'reuso só solicita participante'
Assert-Teste (@($global:JapiimTestechamadas | Where-Object { $_ -notlike 'GET *' -and $_ -ne 'POST /auth/login' }).Count -eq 0) 'reuso não escreve registros'
Assert-Teste ($saida -match 'Diagnóstico pendente verificado') 'confirma diagnóstico real'
Assert-Teste ($saida -notmatch 'TOKEN-SIMULADO') 'não imprime token'
Assert-Teste ($global:JapiimTestechamadas -contains 'GET /micromodulos/m1') 'consulta um único ID após filtrar coleção JSON'
Assert-Teste (@($global:JapiimTestechamadas | Where-Object { $_ -match '/micromodulos/m1 ' }).Count -eq 0) 'não concatena IDs'
Assert-Teste ($saida -match 'Unidades disponíveis: 2;') 'enumera as unidades retornadas como coleção'
Write-Host 'PASSOU: coleções JSON com vários módulos/formações, reutilização sem escrita e sem exposição do token.'

Reset-Teste 'criar'
$saida = (& $alvo -PrepararSemDiagnostico 6>&1 3>&1 | Out-String)
Assert-Teste ($saida -match 'BLOQUEIO') 'não afirma ter configurado diagnóstico'
Assert-Teste ($global:JapiimTestemodulos.Count -eq 2) 'base e módulo sem diagnóstico criados'
Assert-Teste (@($global:JapiimTestechamadas | Where-Object { $_ -like 'DELETE *' -or $_ -like 'PUT *' }).Count -eq 0) 'sem exclusão/substituição'
$antes = $global:JapiimTestemodulos.Count
$global:JapiimTestelogins = 0
$null = & $alvo -PrepararSemDiagnostico 6>&1 3>&1
Assert-Teste ($global:JapiimTestemodulos.Count -eq $antes) 'segunda execução reutiliza a base e o adicional'
Write-Host 'PASSOU: criação válida em ordem, bloqueio explícito e reexecução sem duplicar.'

Reset-Teste '404-generico'
$falhou = $false
try { $null = & $alvo 6>&1 3>&1 } catch { $falhou = $true }
Assert-Teste $falhou '404 genérico não autoriza criar cenário ausente'
Assert-Teste (@($global:JapiimTestechamadas | Where-Object { $_ -like 'PATCH *' }).Count -eq 0) 'erro não altera publicação'
Write-Host 'PASSOU: 404 genérico preservado como erro.'

Reset-Teste 'realizado'
$saida = (& $alvo 6>&1 3>&1 | Out-String)
Assert-Teste ($saida -match 'já realizado') 'informa que precisa de outro participante'
Assert-Teste (@($global:JapiimTestechamadas | Where-Object { $_ -like 'POST */diagnostico' -or $_ -like 'POST */concluir' }).Count -eq 0) 'não consome tentativas/progresso'
Write-Host 'PASSOU: diagnóstico realizado é preservado.'

Reset-Teste 'perfil-invalido'
$falhou = $false
try { $null = & $alvo 6>&1 3>&1 } catch { $falhou = $true }
Assert-Teste $falhou 'recusa perfil diferente de participante'
Write-Host 'PASSOU: perfil incompatível é recusado.'

foreach ($modoConsulta in @('reutilizar', 'criar')) {
    Reset-Teste $modoConsulta
    $saida = (& $alvo -SomenteConsultar -PrepararSemDiagnostico 6>&1 3>&1 | Out-String)
    Assert-Teste ($global:JapiimTestelogins -eq 1) 'consulta não solicita conta de autor, mesmo sem cenário'
    Assert-Teste (@($global:JapiimTestechamadas | Where-Object { $_ -notlike 'GET *' -and $_ -ne 'POST /auth/login' }).Count -eq 0) 'consulta não escreve no catálogo'
    Assert-Teste ($saida -match 'CONSULTA:') 'modo de consulta identificado'
    Assert-Teste ($saida -notmatch 'TOKEN-SIMULADO') 'consulta não expõe token'
    if ($modoConsulta -eq 'reutilizar') { Assert-Teste ($saida -match 'retomada ID=u-retomada; ordem=1') 'consulta expõe ID real de retomada retornado pelo endpoint' }
}
Write-Host 'PASSOU: consulta com ou sem cenário exige só participante e não escreve registros.'
