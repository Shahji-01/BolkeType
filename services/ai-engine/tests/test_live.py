import ctypes
import os
import sys
from ctypes import wintypes

import pytest

from app import live


@pytest.mark.skipif(sys.platform != 'win32', reason='Windows edit controls')
def test_isolated_unicode_edit(monkeypatch):
    # Real hidden control, synthetic foreground report. Never focus a user app.
    user = ctypes.windll.user32
    user.CreateWindowExW.restype = wintypes.HWND
    hwnd = user.CreateWindowExW(0, 'EDIT', '', 0, 0, 0, 400, 100, None, None, None, None)
    assert hwnd
    target = {'handle': hwnd, 'focus': hwnd, 'pid': os.getpid()}
    monkeypatch.setattr(live, 'foreground', lambda: target)
    handle = wintypes.HWND(hwnd)
    try:
        assert live.live_input(target) == {'state': 'ready', 'caret': 0}
        result = live.live_input(dict(target, text='Hello', caret=0))
        assert result == {'state': 'inserted', 'caret': 5}
        assert live.live_input(dict(target, text='duplicate', caret=0))['state'] == 'blocked'
        assert live.live_input(dict(target, text=' नमस्ते 🚀', caret=5))['state'] == 'inserted'
        assert live.live_input(dict(target, text='\n', caret=5))['state'] == 'blocked'
        value = ctypes.create_unicode_buffer(128)
        user.GetWindowTextW(handle, value, len(value))
        assert value.value == 'Hello नमस्ते 🚀'
        live._message(handle, 0x00B1, 0, 3)
        assert live.live_input(target)['state'] == 'unsupported'
        live._message(handle, 0x00B1, 0, 0)
        live._message(handle, 0x00CC, 42)
        assert live.live_input(target)['state'] == 'unsupported'
    finally:
        user.DestroyWindow(handle)
