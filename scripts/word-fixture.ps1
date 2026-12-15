# Operate only on a new, unsaved test document. Never attach to a running instance.
param([Parameter(Mandatory)][ValidatePattern('^gupshup-fixture-[a-f0-9]{16}$')][string]$Marker)
$ErrorActionPreference = 'Stop'
$folder = Join-Path (Join-Path $PSScriptRoot '..\.local') $Marker
if (-not (Test-Path -LiteralPath $folder -PathType Container)) { throw 'Missing test folder.' }
$word = New-Object -ComObject Word.Application
try {
    if ($word.Documents.Count -ne 0) { throw 'Expected an isolated Word instance.' }
    $document = $word.Documents.Add()
    $word.Visible = $true
    $document.ActiveWindow.Caption = $Marker
    $document.Activate()
    $word.Activate()
    $deadline = (Get-Date).AddSeconds(65)
    while ((Get-Date) -lt $deadline -and -not (Test-Path -LiteralPath (Join-Path $folder 'done'))) {
        $value = $document.Content.Text.Trim()
        if ($value -match 'local dictation test') {
            [System.IO.File]::WriteAllText((Join-Path $folder 'word-result.txt'), $value)
        }
        Start-Sleep -Milliseconds 200
    }
} finally {
    if ($document) { $document.Close(0) }
    if ($word.Documents.Count -eq 0) { $word.Quit(0) }
}
