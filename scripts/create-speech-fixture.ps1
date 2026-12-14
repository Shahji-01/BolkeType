$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$fixtureDirectory = Join-Path $PSScriptRoot '..\.local'
[System.IO.Directory]::CreateDirectory($fixtureDirectory) | Out-Null
$fixturePath = [System.IO.Path]::GetFullPath((Join-Path $fixtureDirectory 'fixture.wav'))
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $speaker.SetOutputToWaveFile($fixturePath)
    $speaker.Speak('Hello. This is a local dictation test. Implement refresh token rotation in the Express authentication middleware.')
} finally {
    $speaker.Dispose()
}
Write-Output "Synthetic speech fixture written to $fixturePath"
