import io
import wave

import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.engine import Engine
from app.storage import Storage
from main import create_app


@pytest.fixture
def client(tmp_path):
    app = create_app(tmp_path, 'test-token-with-at-least-32-characters')
    with TestClient(app, headers={'Authorization': 'Bearer test-token-with-at-least-32-characters'}) as client:
        yield client
    app.state.db.close()


def test_auth_and_browser_origin_rejected(client):
    assert client.post('/rpc', json={'action': 'health'}, headers={'Authorization': ''}).status_code == 401
    assert client.post('/rpc', json={'action': 'health'}, headers={'Origin': 'https://evil.example'}).status_code == 403
    assert client.post('/rpc', json={'action': 'health'}).json()['database'] == 'ok'
    assert client.post('/rpc', json={'action': 'shell.execute'}).status_code == 404


def test_settings_and_vocabulary_persist(client):
    assert client.post('/rpc', json={'action': 'settings.save', 'data': {'historyEnabled': False}}).status_code == 200
    assert client.post('/rpc', json={'action': 'settings.get'}).json()['historyEnabled'] is False
    word = {'term': 'use effect', 'preferred': 'useEffect', 'category': 'technical'}
    assert client.post('/rpc', json={'action': 'vocabulary.save', 'data': word}).status_code == 200
    words = client.post('/rpc', json={'action': 'vocabulary.list'}).json()
    assert words[0]['preferred'] == 'useEffect'
    assert client.post('/rpc', json={'action': 'vocabulary.delete', 'data': {'id': words[0]['id']}}).status_code == 200
    assert client.post('/rpc', json={'action': 'vocabulary.list'}).json() == []


def test_history_unicode_corrections_and_deletion(tmp_path):
    path = tmp_path / 'db.sqlite'
    db = Storage(path)
    item = db.save_dictation({'original': 'नमस्ते useEffect', 'final': 'नमस्ते useEffect', 'mode': 'developer', 'provider': 'local', 'enhancement': 'none', 'language': 'hi', 'duration': 2})
    db.close()
    db = Storage(path)
    assert db.history()[0]['original'] == 'नमस्ते useEffect'
    db.edit(item['id'], 'नमस्ते React')
    assert db.history()[0]['final'] == 'नमस्ते React'
    assert db.db.execute('SELECT COUNT(*) FROM corrections').fetchone()[0] == 1
    db.delete_history(item['id'])
    assert not db.history()
    assert db.db.execute('SELECT COUNT(*) FROM corrections').fetchone()[0] == 0
    db.close()


def test_model_paths_and_missing_model(client):
    assert client.post('/rpc', json={'action': 'model.remove', 'data': {'name': '../escape'}}).status_code == 400
    assert client.post('/rpc', json={'action': 'transcribe', 'data': {'audio': 'bad-base64', 'options': {}}}).status_code == 400


def test_silence_is_rejected(tmp_path):
    directory = tmp_path / 'models'
    (directory / 'small').mkdir(parents=True)
    (directory / 'small' / '.complete').write_text('1')
    audio = io.BytesIO()
    with wave.open(audio, 'wb') as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(16000)
        wav.writeframes(np.zeros(16000, dtype=np.int16).tobytes())
    with pytest.raises(ValueError, match='No audible input'):
        Engine(directory).transcribe(audio.getvalue(), {'localModel': 'small'}, [])

@pytest.mark.parametrize('keys', [[], [65], [65, 66], [17, 17, 32], [17, 256], [16, 'x']])
def test_release_check_rejects_invalid_chords(client, keys):
    result = client.post('/rpc', json={'action': 'native.wait-release', 'data': {'keys': keys}})
    assert result.status_code == 400


def test_release_check_returns_when_modifier_lifted(monkeypatch):
    from app import native
    calls = []
    def pressed(key):
        calls.append(key)
        return 0 if len(calls) == 4 else 0x8000
    monkeypatch.setattr(native.ctypes.windll.user32, 'GetAsyncKeyState', pressed)
    assert native.shortcut_released([17, 18, 32])
    assert calls == [17, 18, 32, 17]
