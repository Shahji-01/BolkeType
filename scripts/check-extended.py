"""Verify a ten-minute synthetic file with speech at the end and reject one extra sample."""
import io
import sys
import wave
from pathlib import Path

import numpy as np
from faster_whisper.audio import decode_audio

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'services/ai-engine'))
from app.engine import Engine  # noqa: E402


def example(extra):
    clip = decode_audio(str(root / '.local/fixture.wav'), sampling_rate=16000)
    samples = np.zeros(600 * 16000 + extra, dtype='<i2')
    samples[-len(clip):] = np.clip(clip * 32767, -32768, 32767).astype('<i2')
    data = io.BytesIO()
    with wave.open(data, 'wb') as file:
        file.setparams((1, 2, 16000, 0, 'NONE', ''))
        file.writeframes(samples.tobytes())
    return data.getvalue()


if __name__ == '__main__':
    engine = Engine(root / '.local/model-validation/models')
    options = {'localModel': 'small', 'language': 'en', 'device': 'cpu', 'vad': True}
    try:
        engine.transcribe(example(1), options, [])
    except ValueError as exc:
        assert '600' in str(exc)
    else:
        raise AssertionError('Length limit missing')
    result = engine.transcribe(example(0), options, [])
    assert result['duration'] == 600
    assert 'local dictation test' in result['text'].lower()
    print('Ten-minute ending and upper bound verified')
