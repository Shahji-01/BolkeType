"""Bounded insertion into standard Windows edit controls. No key events or clipboard."""
import ctypes
import sys
from ctypes import wintypes

from app.native import foreground


def _message(hwnd, code, wp=0, lp=0):
    result = ctypes.c_size_t()
    ok = ctypes.windll.user32.SendMessageTimeoutW(
        hwnd, code, wp, lp, 0x0002, 150, ctypes.byref(result))
    if not ok:
        raise OSError('Editor is not responding')
    return result.value


def _caret(target):
    active = foreground()
    if active.get('password') or active.get('terminal') or any(
            not active.get(k) or active[k] != target.get(k) for k in ('handle', 'pid', 'focus')):
        return None
    user = ctypes.windll.user32
    hwnd = wintypes.HWND(active['focus'])
    pid = wintypes.DWORD()
    user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    name = ctypes.create_unicode_buffer(80)
    user.GetClassNameW(hwnd, name, len(name))
    if pid.value != active['pid'] or name.value.lower() not in (
            'edit', 'richedit20w', 'richedit50w', 'richeditd2dpt', 'richeditd2d'):
        return None
    if user.GetWindowLongW(hwnd, -16) & (0x20 | 0x800) or not user.IsWindowEnabled(hwnd):
        return None
    if _message(hwnd, 0x00D2):  # EM_GETPASSWORDCHAR
        return None
    start, end = wintypes.DWORD(), wintypes.DWORD()
    _message(hwnd, 0x00B0, ctypes.byref(start), ctypes.byref(end))  # EM_GETSEL
    return start.value if start.value == end.value else None


def live_input(data):
    if sys.platform != 'win32':
        return {'state': 'unsupported'}
    text = data.get('text', '')
    if not isinstance(text, str) or len(text) > 2000 or any(ord(x) < 32 or ord(x) == 127 for x in text):
        return {'state': 'blocked'}
    try:
        caret = _caret(data)
    except OSError:
        caret = None
    if caret is None:
        return {'state': 'unsupported'}
    if not text:
        return {'state': 'ready', 'caret': caret}
    if caret != data.get('caret'):
        return {'state': 'blocked'}
    try:
        _message(wintypes.HWND(data['focus']), 0x00C2, 1, ctypes.c_wchar_p(text))  # EM_REPLACESEL
        after = _caret(data)
        if after == caret + len(text.encode('utf-16-le')) // 2:
            return {'state': 'inserted', 'caret': after}
    except OSError:
        pass
    # Never retry an ambiguous write.
    return {'state': 'uncertain'}
