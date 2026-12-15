"""Fixed Windows APIs only. Dictated text is never a command."""
import ctypes
import sys
import time
from ctypes import wintypes


def media_key(action: str) -> bool:
    key = {'toggle': 0xB3, 'next': 0xB0, 'previous': 0xB1, 'stop': 0xB2}.get(action)
    if not key or sys.platform != 'win32':
        raise ValueError('Unsupported media command')
    ctypes.windll.user32.keybd_event(key, 0, 0, 0)
    ctypes.windll.user32.keybd_event(key, 0, 2, 0)
    return True


def activate_app(target: str) -> str:
    """Find a visible top-level window, restore it once, and respect subsequent focus changes."""
    names = {
        'code': {'code.exe'}, 'whatsapp': {'whatsapp.exe', 'whatsapp.root.exe'},
        'notepad': {'notepad.exe'}, 'calculator': {'calculatorapp.exe', 'calculator.exe'},
        'browser': {'chrome.exe', 'msedge.exe', 'firefox.exe', 'brave.exe', 'opera.exe', 'vivaldi.exe'},
    }
    if target not in names or sys.platform != 'win32':
        return 'unknown'
    user, kernel = ctypes.windll.user32, ctypes.windll.kernel32
    kernel.OpenProcess.restype = wintypes.HANDLE
    user.GetForegroundWindow.restype = wintypes.HWND
    found = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def check(handle, _):
        hwnd = wintypes.HWND(handle)
        if not user.IsWindowVisible(hwnd) or not user.GetWindowTextLengthW(hwnd):
            return True
        pid = wintypes.DWORD()
        user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        proc = kernel.OpenProcess(0x1000, False, pid.value)
        if proc:
            try:
                buf = ctypes.create_unicode_buffer(1024)
                size = wintypes.DWORD(len(buf))
                if kernel.QueryFullProcessImageNameW(wintypes.HANDLE(proc), 0, buf, ctypes.byref(size)):
                    if buf.value.lower().split('\\')[-1] in names[target]:
                        found.append(handle)
                        return False
            finally:
                kernel.CloseHandle(wintypes.HANDLE(proc))
        return True

    for _ in range(24):
        time.sleep(0.18)
        user.EnumWindows(check, 0)
        if found:
            hwnd = wintypes.HWND(found[0])
            if user.IsIconic(hwnd):
                user.ShowWindowAsync(hwnd, 9)
            if user.GetForegroundWindow() != found[0] and target != 'browser':
                user.SetForegroundWindow(hwnd)
            time.sleep(0.35)
            if user.GetForegroundWindow() == found[0]:
                return 'active'
            if user.IsWindow(hwnd):
                user.FlashWindow(hwnd, True)
                return 'background'
            found.clear()
    return 'unknown'


def clipboard_sequence() -> int:
    return int(ctypes.windll.user32.GetClipboardSequenceNumber()) if sys.platform == 'win32' else 0


def foreground(rules=None, caret=False) -> dict[str, int | bool | str]:
    if sys.platform != 'win32':
        return {'handle': 0, 'pid': 0}
    user = ctypes.windll.user32
    user.GetForegroundWindow.restype = wintypes.HWND
    hwnd = user.GetForegroundWindow()
    pid = wintypes.DWORD()
    user.GetWindowThreadProcessId(wintypes.HWND(hwnd), ctypes.byref(pid))
    window_class = ctypes.create_unicode_buffer(256)
    user.GetClassNameW(wintypes.HWND(hwnd), window_class, len(window_class))
    terminal = window_class.value in {'ConsoleWindowClass', 'CASCADIA_HOSTING_WINDOW_CLASS', 'mintty', 'VirtualConsoleClass'}
    executable = ''
    if pid.value:
        kernel = ctypes.windll.kernel32
        kernel.OpenProcess.restype = wintypes.HANDLE
        proc = kernel.OpenProcess(0x1000, False, pid.value)
        if proc:
            try:
                buf = ctypes.create_unicode_buffer(1024)
                size = wintypes.DWORD(len(buf))
                if kernel.QueryFullProcessImageNameW(wintypes.HANDLE(proc), 0, buf, ctypes.byref(size)):
                    executable = buf.value.lower().split('\\')[-1]
            finally:
                kernel.CloseHandle(wintypes.HANDLE(proc))
    result = {'handle': int(hwnd or 0), 'pid': pid.value, 'terminal': terminal, 'executable': executable}
    if rules and executable in ('chrome.exe', 'msedge.exe', 'brave.exe', 'firefox.exe', 'vivaldi.exe'):
        title = ctypes.create_unicode_buffer(512)
        user.GetWindowTextW(wintypes.HWND(hwnd), title, len(title))
        result['site'] = next((r for r in rules[:40] if isinstance(r, str) and r.strip()
                               and r.casefold() in title.value.casefold()), '')
    if hwnd and not terminal:
        class InputInfo(ctypes.Structure):
            _fields_ = [('size', wintypes.DWORD), ('flags', wintypes.DWORD),
                        ('windows', wintypes.HWND * 6), ('rect', wintypes.RECT)]
        info = InputInfo()
        info.size = ctypes.sizeof(info)
        valid = user.GetGUIThreadInfo(0, ctypes.byref(info))
        if valid and info.windows[1]:
            focus = wintypes.HWND(info.windows[1])
            result['focus'] = int(info.windows[1])
            field = ctypes.create_unicode_buffer(128)
            user.GetClassNameW(focus, field, len(field))
            if field.value.lower().startswith(('edit', 'richedit')):
                result['password'] = bool(user.GetWindowLongW(focus, -16) & 0x20)
        if caret and valid and info.windows[5]:
            point = wintypes.POINT(info.rect.left, info.rect.bottom)
            if user.ClientToScreen(wintypes.HWND(info.windows[5]), ctypes.byref(point)):
                result.update(caretX=point.x, caretY=point.y)
    return result


def paste(handle: int, expected_pid: int, sequence: int | None = None, text: str | None = None, restore: bool = False, erase: bool = False, focus: int | None = None) -> dict[str, bool]:
    if sys.platform != 'win32' or not handle:
        return {'inserted': False}
    user = ctypes.windll.user32
    hwnd = wintypes.HWND(handle)
    pid = wintypes.DWORD()
    if not user.IsWindow(hwnd):
        return {'inserted': False}
    user.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    if pid.value != expected_pid:
        return {'inserted': False}
    if restore and not erase and foreground()['handle'] != handle:
        if user.IsIconic(hwnd):
            user.ShowWindow(hwnd, 9)
        user.SetForegroundWindow(hwnd)
        time.sleep(0.08)
    if foreground()['handle'] != handle:
        return {'inserted': False}
    # Wait for the user to release shortcut modifiers; do not release their keys.
    for _ in range(40):
        if not any(user.GetAsyncKeyState(key) & 0x8000 for key in (0x10, 0x11, 0x12, 0x5B, 0x5C)):
            break
        time.sleep(0.025)
    else:
        return {'inserted': False}
    if foreground()['handle'] != handle:
        return {'inserted': False}

    class Key(ctypes.Structure):
        _fields_ = [('vk', wintypes.WORD), ('scan', wintypes.WORD), ('flags', wintypes.DWORD),
                    ('time', wintypes.DWORD), ('extra', ctypes.c_size_t)]

    class Mouse(ctypes.Structure):
        _fields_ = [('dx', wintypes.LONG), ('dy', wintypes.LONG), ('data', wintypes.DWORD),
                    ('flags', wintypes.DWORD), ('time', wintypes.DWORD), ('extra', ctypes.c_size_t)]

    class Union(ctypes.Union):
        _fields_ = [('ki', Key), ('mi', Mouse)]

    class Input(ctypes.Structure):
        _fields_ = [('type', wintypes.DWORD), ('u', Union)]

    if erase:
        events = (Input * 2)(*[Input(1, Union(ki=Key(8, 0, flags, 0, 0))) for flags in (0, 2)])
    elif text is not None:
        # KEYEVENTF_UNICODE uses UTF-16 code units, including surrogate pairs.
        if not text or len(text) > 2000 or any(ord(ch) < 32 or ord(ch) == 127 for ch in text):
            return {'inserted': False}
        units = memoryview(text.encode('utf-16-le')).cast('H')
        events = (Input * (2 * len(units)))(*[Input(1, Union(ki=Key(0, unit, flags, 0, 0)))
                                              for unit in units for flags in (4, 6)])
    else:
        events = (Input * 4)(*[Input(1, Union(ki=Key(vk, 0, flags, 0, 0)))
                              for vk, flags in ((0x11, 0), (0x56, 0), (0x56, 2), (0x11, 2))])
    if sequence is not None and clipboard_sequence() != sequence:
        return {'inserted': False}
    current = foreground()
    if (current['handle'] != handle or current.get('password') or current.get('terminal')
            or (focus and current.get('focus') != focus)):
        return {'inserted': False}
    count = user.SendInput(len(events), events, ctypes.sizeof(Input))
    return {'inserted': count == len(events)}

def shortcut_released(keys: list[int]) -> bool:
    """Wait briefly for a registered push-to-talk chord to break.

    Check only the requested chord during a held recording. The caller renews
    this short wait while the same recording is active. No key events are stored.
    """
    modifiers = {0x10, 0x11, 0x12}
    if (not isinstance(keys, list) or not 2 <= len(keys) <= 4
            or any(type(k) is not int for k in keys)
            or not set(keys[:-1]).issubset(modifiers)
            or len(set(keys)) != len(keys)
            or keys[-1] not in {32, *range(48, 58), *range(65, 91), *range(112, 136)}):
        raise ValueError('Invalid push-to-talk shortcut.')
    if sys.platform != 'win32':
        raise ValueError('Push-to-talk requires Windows.')
    pressed = ctypes.windll.user32.GetAsyncKeyState
    deadline = time.monotonic() + 0.32
    while True:
        if not all(pressed(key) & 0x8000 for key in keys):
            return True
        if time.monotonic() >= deadline:
            return False
        time.sleep(0.012)

def adjust_volume(direction: str) -> bool:
    if sys.platform != 'win32' or direction not in ('up', 'down', 'mute'):
        raise ValueError('Unsupported volume action.')
    key = {'up': 0xAF, 'down': 0xAE, 'mute': 0xAD}[direction]
    for _ in range(1 if direction == 'mute' else 3):
        ctypes.windll.user32.keybd_event(key, 0, 0, 0)
        ctypes.windll.user32.keybd_event(key, 0, 2, 0)
    return True
