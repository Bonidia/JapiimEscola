$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Write-Step {
    param([string]$Message)

    Write-Host ""
    Write-Host "==> $Message"
}

function Assert-Command {
    param(
        [string]$Command,
        [string]$InstallMessage
    )

    if (-not (Get-Command $Command -ErrorAction SilentlyContinue)) {
        throw "$Command não foi encontrado. $InstallMessage"
    }
}

$scriptDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDirectory

Set-Location $projectRoot

Write-Host ""
Write-Host "Japiim Educadores - Configuração do ambiente"
Write-Host "Raiz do projeto: $projectRoot"

Write-Step "Verificando pré-requisitos"

Assert-Command "git" "Instale o Git antes de continuar."
Assert-Command "node" "Instale a versão do Node indicada em .nvmrc."
Assert-Command "npm" "O npm deve estar disponível junto com o Node.js."
Assert-Command "docker" "Instale e inicie o Docker Desktop antes de continuar."

if (-not (Test-Path ".nvmrc")) {
    throw "O arquivo .nvmrc não foi encontrado."
}

$expectedNodeVersion = (Get-Content ".nvmrc" -Raw).Trim()
$installedNodeVersion = ((& node --version).Trim() -replace '^v', '')

Write-Host "Node esperado:   $expectedNodeVersion"
Write-Host "Node instalado:  $installedNodeVersion"
Write-Host "npm instalado:   $(& npm --version)"
Write-Host "Docker:           $(& docker --version)"
Write-Host "Docker Compose:   $(& docker compose version)"

if ($installedNodeVersion -ne $expectedNodeVersion) {
    throw "Versão incorreta do Node.js. Esperado: $expectedNodeVersion. Instalado: $installedNodeVersion."
}

Write-Step "Verificando Docker Engine"

& docker info *> $null

if ($LASTEXITCODE -ne 0) {
    throw "O Docker está instalado, mas o Docker Engine não está disponível. Inicie o Docker Desktop e execute o script novamente."
}

Write-Step "Verificando variáveis de ambiente"

if (-not (Test-Path ".env.example")) {
    throw "O arquivo .env.example não foi encontrado."
}

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"

    Write-Host ""
    Write-Warning "O arquivo .env foi criado a partir de .env.example."
    Write-Warning "Edite .env, substitua os valores de exemplo e execute este script novamente."
    exit 1
}

Write-Host ".env encontrado."

$envContent = Get-Content ".env" -Raw

$requiredVariables = @(
    "POSTGRES_DB",
    "POSTGRES_USER",
    "POSTGRES_PASSWORD",
    "POSTGRES_PORT",
    "DATABASE_URL"
)

foreach ($variable in $requiredVariables) {
    if ($envContent -notmatch "(?m)^$variable=.+$") {
        throw "A variável $variable não está definida corretamente no arquivo .env."
    }
}

if ($envContent -match "change_me") {
    throw "O arquivo .env ainda contém valores de exemplo. Substitua 'change_me' antes de continuar."
}

$postgresPortMatch = [regex]::Match(
    $envContent,
    "(?m)^POSTGRES_PORT=(.+)$"
)

$postgresPort = $postgresPortMatch.Groups[1].Value.Trim()

Write-Step "Validando Docker Compose"

& docker compose config --quiet

if ($LASTEXITCODE -ne 0) {
    throw "A configuração do Docker Compose é inválida."
}

Write-Step "Instalando dependências do frontend"

Push-Location "frontend"

try {
    & npm ci

    if ($LASTEXITCODE -ne 0) {
        throw "Falha ao instalar as dependências do frontend."
    }
}
finally {
    Pop-Location
}

Write-Step "Instalando dependências do backend"

Push-Location "backend"

try {
    & npm ci

    if ($LASTEXITCODE -ne 0) {
        throw "Falha ao instalar as dependências do backend."
    }
}
finally {
    Pop-Location
}

Write-Step "Inicializando PostgreSQL"

& docker compose up -d

if ($LASTEXITCODE -ne 0) {
    throw "Não foi possível iniciar os serviços Docker."
}

Write-Step "Localizando o container PostgreSQL"

$databaseContainerId = (& docker compose ps -q database).Trim()

if (-not $databaseContainerId) {
    throw "Não foi possível localizar o container do serviço database."
}

Write-Host "Container: $databaseContainerId"

Write-Step "Aguardando PostgreSQL ficar saudável"

$maxAttempts = 30
$databaseHealthy = $false

for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    $healthStatus = (& docker inspect --format "{{.State.Health.Status}}" $databaseContainerId 2>$null).Trim()

    if ($healthStatus -eq "healthy") {
        $databaseHealthy = $true
        break
    }

    Write-Host "Tentativa $attempt/$maxAttempts - status: $healthStatus"
    Start-Sleep -Seconds 2
}

if (-not $databaseHealthy) {
    Write-Host ""
    & docker compose logs database

    throw "O PostgreSQL não ficou saudável no tempo esperado."
}

Write-Host "PostgreSQL saudável."

Write-Step "Gerando e validando Prisma"

Push-Location "backend"

try {
    & npm run prisma:generate

    if ($LASTEXITCODE -ne 0) {
        throw "Falha ao gerar o Prisma Client."
    }

    & npm run prisma:validate

    if ($LASTEXITCODE -ne 0) {
        throw "O schema Prisma é inválido."
    }

    Write-Step "Testando conexão backend -> PostgreSQL"

    & npm run db:check

    if ($LASTEXITCODE -ne 0) {
        throw "O backend não conseguiu conectar ao PostgreSQL."
    }

    Write-Step "Executando typecheck do backend"

    & npm run typecheck

    if ($LASTEXITCODE -ne 0) {
        throw "O typecheck do backend falhou."
    }

    Write-Step "Compilando backend"

    & npm run build

    if ($LASTEXITCODE -ne 0) {
        throw "O build do backend falhou."
    }
}
finally {
    Pop-Location
}

Write-Step "Validando frontend"

Push-Location "frontend"

try {
    & npm run lint

    if ($LASTEXITCODE -ne 0) {
        throw "O lint do frontend falhou."
    }

    & npm run build

    if ($LASTEXITCODE -ne 0) {
        throw "O build do frontend falhou."
    }
}
finally {
    Pop-Location
}

Write-Step "Verificando estado do Git"

$gitChanges = & git status --porcelain

if ($gitChanges) {
    Write-Warning "Existem alterações versionáveis no repositório:"
    $gitChanges | ForEach-Object {
        Write-Host $_
    }
}
else {
    Write-Host "Nenhuma alteração versionável foi criada pelo setup."
}

Write-Host ""
Write-Host "============================================"
Write-Host " Ambiente do Japiim configurado com sucesso "
Write-Host "============================================"
Write-Host ""
Write-Host "Frontend:"
Write-Host "  cd frontend"
Write-Host "  npm run dev"
Write-Host ""
Write-Host "Backend:"
Write-Host "  cd backend"
Write-Host "  npm run dev"
Write-Host ""
Write-Host "PostgreSQL:"
Write-Host "  localhost:$postgresPort"
Write-Host ""
Write-Host "Para parar os serviços Docker:"
Write-Host "  docker compose down"
Write-Host ""
