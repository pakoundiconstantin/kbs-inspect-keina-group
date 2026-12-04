$ErrorActionPreference = "Stop"

$mavenCommand = "C:\Tools\apache-maven-3.9.11\bin\mvn.cmd"
if (-not (Test-Path -LiteralPath $mavenCommand)) {
    throw "Maven est introuvable. Maven attendu dans C:\Tools\apache-maven-3.9.11."
}

if ([string]::IsNullOrWhiteSpace($env:DB_PASSWORD)) {
    throw "DB_PASSWORD n'est pas défini. Exemple: `$env:DB_PASSWORD='votre-mot-de-passe-postgresql'"
}

Set-Location $PSScriptRoot
& $mavenCommand "-Dstyle.color=never" spring-boot:run
