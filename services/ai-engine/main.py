import asyncio
import base64
import hmac
import json
import os
import platform
import socket
import sqlite3
import threading
from pathlib import Path
from typing import Any

import uvicorn
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field

from app.engine import Engine
from app.live import live_input
from app.native import activate_app, adjust_volume, clipboard_sequence, foreground, media_key, paste, shortcut_released
from app.storage import Storage


class Rpc(BaseModel):
    model_config = ConfigDict(extra='forbid')
    action: str = Field(max_length=64)
    data: dict[str, Any] = Field(default_factory=dict)


def create_app(directory: Path, token: str) -> FastAPI:
    api = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    db = Storage(directory / 'gupshup.sqlite')
    engine = Engine(directory / 'models')
    api.state.db = db
    api.state.engine = engine
    inference = asyncio.Lock()

    @api.middleware('http')
    async def guard(request: Request, call_next):
        from starlette.responses import JSONResponse
        if not hmac.compare_digest(request.headers.get('authorization', ''), f'Bearer {token}'):
            return JSONResponse({'detail': 'Unauthorized'}, status_code=401)
        if request.headers.get('origin'):
            return JSONResponse({'detail': 'Browser access denied'}, status_code=403)
        length = request.headers.get('content-length', '')
        if not length.isdigit() or int(length) > 34_000_000:
            return JSONResponse({'detail': 'Payload too large or missing length'}, status_code=413)
        return await call_next(request)

    @api.post('/rpc')
    async def rpc(body: Rpc):
        a, d = body.action, body.data
        try:
            if a == 'health':
                return {'ok': True, 'python': platform.python_version(), 'database': 'ok', 'model': engine.status()}
            if a == 'settings.get':
                return db.settings()
            if a == 'settings.save':
                db.save_settings(d)
                db.expire(int(d.get('retentionDays', 0)))
                return True
            if a == 'history.list':
                db.expire(int(db.settings().get('retentionDays', 0)))
                return db.history()
            if a == 'history.revisions':
                db.expire(int(db.settings().get('retentionDays', 0)))
                return db.revisions(str(d['id']))
            if a == 'history.add':
                return db.save_dictation(d)
            if a == 'history.edit':
                db.edit(str(d['id']), str(d['text'])[:100000])
                return True
            if a == 'history.delete':
                db.delete_history(d.get('id'))
                return True
            if a == 'vocabulary.list':
                return db.vocabulary()
            if a == 'vocabulary.save':
                if not all(isinstance(d.get(k), str) and 0 < len(d[k]) <= 200 for k in ('term', 'preferred', 'category')):
                    raise ValueError('Invalid vocabulary entry')
                if len(db.vocabulary()) >= 5000 and not d.get('id'):
                    raise ValueError('Vocabulary limit reached')
                db.save_word(d)
                return True
            if a == 'vocabulary.delete':
                db.delete_word(str(d['id']))
                return True
            if a == 'usage.add':
                db.add_usage(d)
                return True
            if a == 'usage.list':
                return db.usage()
            if a == 'data.export':
                return db.export()
            if a == 'model.download':
                engine.start_download(d['name'])
                return True
            if a == 'model.warm':
                if inference.locked():
                    return False
                async with inference:
                    return await asyncio.to_thread(engine.warm, d)
            if a == 'model.unload':
                await asyncio.to_thread(engine.unload)
                return True
            if a == 'model.remove':
                await asyncio.to_thread(engine.remove, d['name'])
                return True
            if a in ('transcribe', 'preview'):
                if a == 'preview' and inference.locked():
                    raise HTTPException(409, 'Inference is finishing a previous recording. Retry shortly.')
                async with inference:
                    audio = base64.b64decode(d['audio'], validate=True)
                    return await asyncio.to_thread(engine.transcribe, audio, d['options'], db.vocabulary())
            if a == 'native.wait-release':
                return await asyncio.to_thread(shortcut_released, d['keys'])
            if a == 'native.volume':
                return adjust_volume(d['direction'])
            if a == 'native.media':
                return media_key(d['action'])
            if a == 'native.activate':
                return await asyncio.to_thread(activate_app, d['target'])
            if a == 'native.capture':
                return foreground(d.get('sites'), d.get('caret'))
            if a == 'native.live':
                return await asyncio.to_thread(live_input, d)
            if a == 'native.clipboard-sequence':
                return clipboard_sequence()
            if a == 'native.paste':
                return await asyncio.to_thread(paste, int(d['handle']), int(d['pid']), int(d['sequence']), d.get('text'), d.get('restore', False), d.get('erase', False), d.get('focus'))
            raise HTTPException(404, 'Unknown operation')
        except (ValueError, KeyError, TypeError) as error:
            raise HTTPException(400, str(error)[:200]) from None
        except sqlite3.IntegrityError:
            raise HTTPException(409, 'This vocabulary term already exists. Edit the existing entry.') from None

    return api


if __name__ == '__main__':
    # A parent process handle prevents orphaned engines if Electron crashes.
    if os.name == 'nt' and os.environ.get('GUPSHUP_PARENT_PID'):
        def watch_parent() -> None:
            import ctypes
            from ctypes import wintypes
            kernel = ctypes.windll.kernel32
            kernel.OpenProcess.restype = wintypes.HANDLE
            parent = kernel.OpenProcess(0x00100000, False, int(os.environ['GUPSHUP_PARENT_PID']))
            if not parent:
                os._exit(0)
            kernel.WaitForSingleObject(wintypes.HANDLE(parent), 0xFFFFFFFF)
            kernel.CloseHandle(wintypes.HANDLE(parent))
            os._exit(0)
        threading.Thread(target=watch_parent, daemon=True).start()
    secret = os.environ.pop('GUPSHUP_SESSION_TOKEN', '')
    if len(secret) < 32:
        raise SystemExit('A session token is required')
    root = Path(os.environ['GUPSHUP_DATA_DIR']).resolve()
    root.mkdir(parents=True, exist_ok=True)
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(('127.0.0.1', 0))
    sock.listen(128)
    application = create_app(root, secret)
    print(json.dumps({'event': 'ready', 'port': sock.getsockname()[1]}), flush=True)
    uvicorn.Server(uvicorn.Config(application, log_level='error', access_log=False)).run(sockets=[sock])
