"""Time local preview and final decoding of a synthetic recording. No audio leaves the PC."""
import io
import json
import sys
import time
import wave
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'services/ai-engine'))
from app.engine import Engine  # noqa: E402


def main():
    engine = Engine(root / '.local/model-validation/models')
    with wave.open(str(root / '.local/fixture.wav'), 'rb') as src:
        params = src.getparams()
        audio = src.readframes(src.getnframes())

    for run in ('cold', 'warm'):
        for seconds, preview in [(0.8, True), (2, True), (4, True), (4, False)]:
            buf = io.BytesIO()
            with wave.open(buf, 'wb') as dest:
                dest.setparams(params)
                dest.writeframes(audio[:int(seconds * params.framerate) * params.sampwidth * params.nchannels])
            options = dict(localModel='small', language='en', beamSize=1 if preview else 5,
                           stream=preview and seconds >= 9, quick=preview, confidence=not preview)
            start = time.perf_counter()
            result = engine.transcribe(buf.getvalue(), options, [])
            print(json.dumps(dict(run=run, preview=preview, audio_seconds=seconds,
                                  elapsed_ms=round((time.perf_counter()-start)*1000),
                                  device=result['device'], words=len(result['text'].split()))))


if __name__ == '__main__':
    main()
