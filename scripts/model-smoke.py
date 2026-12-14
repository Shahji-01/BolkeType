"""Explicit network download + synthetic fixture inference; not an accuracy benchmark."""
import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/ai-engine'))
from app.engine import Engine  # noqa: E402

os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
directory = Path('.local/model-validation')
engine = Engine(directory / 'models')
if 'small' not in engine.status()['available']:
    engine.start_download('small')
    previous = ''
    while engine.download['state'] == 'downloading':
        current = json.dumps(engine.download)
        if current != previous:
            print(current, flush=True)
            previous = current
        time.sleep(1)
    if engine.download['state'] != 'complete':
        raise SystemExit(engine.download['error'])
result = engine.transcribe(Path('.local/fixture.wav').read_bytes(), {
    'localModel': 'small', 'device': 'auto', 'language': 'en', 'beamSize': 5, 'vad': True,
}, [])
print(json.dumps(result, ensure_ascii=False), flush=True)
directory.mkdir(parents=True, exist_ok=True)
(directory / 'smoke-result.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf8')
engine.unload()
