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

$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$commands = @{
    'end22.wav' = 'End the conversation.'
    'question23.wav' = 'What is the capital of France?'
}
foreach ($file in $commands.Keys) {
    $voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
    try {
        $voice.SetOutputToWaveFile((Join-Path $fixtureDirectory $file), $format)
        $prompt = New-Object System.Speech.Synthesis.PromptBuilder
        $prompt.AppendBreak([TimeSpan]::FromMilliseconds(500))
        $prompt.AppendText($commands[$file])
        $prompt.AppendBreak([TimeSpan]::FromMilliseconds(1500))
        $voice.Speak($prompt)
    } finally {
        $voice.Dispose()
    }
}
