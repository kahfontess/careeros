$ErrorActionPreference = 'Stop'
$careerRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$careerUrl = 'http://127.0.0.1:4317'
try { $careerResponse = Invoke-WebRequest -Uri "$careerUrl/api/state" -TimeoutSec 2 -UseBasicParsing } catch { $careerResponse = $null }
if (-not $careerResponse) {
    $careerNode = (Get-Command node -ErrorAction Stop).Source
    Start-Process -FilePath $careerNode -ArgumentList 'server.mjs' -WorkingDirectory $careerRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $careerRoot 'server.log') -RedirectStandardError (Join-Path $careerRoot 'server-error.log')
    for ($careerAttempt=0; $careerAttempt -lt 25; $careerAttempt++) {
        Start-Sleep -Milliseconds 200
        try { $careerResponse = Invoke-WebRequest -Uri "$careerUrl/api/state" -TimeoutSec 1 -UseBasicParsing; break } catch {}
    }
}
if (-not $careerResponse) { throw 'Não foi possível abrir o CareerOS. Verifique os arquivos server.log e server-error.log.' }
Start-Process $careerUrl
