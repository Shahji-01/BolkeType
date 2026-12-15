"""Target only an isolated, uniquely named test document. No user windows are logged."""
import ctypes
import re
import sys
import time
from pathlib import Path
import psutil
from ctypes import wintypes

marker, operation = sys.argv[1:]
if not re.fullmatch(r'gupshup-fixture-[a-f0-9]{16}', marker):
    raise SystemExit('Missing test document marker.')
user = ctypes.windll.user32
user.GetForegroundWindow.restype = wintypes.HWND
windows = []
profile = Path('.local', marker, 'profile').resolve()
lock = profile / 'code.lock'


@ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
def inspect_window(hwnd: int, _param: int) -> bool:
    title = ctypes.create_unicode_buffer(512)
    user.GetWindowTextW(wintypes.HWND(hwnd), title, 512)
    if profile.exists():
        if not lock.exists():
            return True
        pid = wintypes.DWORD()
        user.GetWindowThreadProcessId(wintypes.HWND(hwnd), ctypes.byref(pid))
        if str(pid.value) != lock.read_text().strip():
            return True
        proc = psutil.Process(pid.value)
        if proc.name().lower() not in ('code.exe', 'cursor.exe', 'kiro.exe') or not any(str(profile).lower() in arg.lower() for arg in proc.cmdline()):
            return True
        class_name = ctypes.create_unicode_buffer(256)
        user.GetClassNameW(wintypes.HWND(hwnd), class_name, 256)
        if class_name.value != 'Chrome_WidgetWin_1':
            return True
        if operation == 'inspect' and title.value:
            print('Fixture window', user.IsWindowVisible(wintypes.HWND(hwnd)), title.value[:100])
    if (marker in title.value or (profile.exists() and 'Visual Studio Code' in title.value)) and (operation == 'close' or user.IsWindowVisible(wintypes.HWND(hwnd))):
        windows.append(hwnd)
    return True


for _ in range(1 if operation in ('close','inspect') else 100):
    user.EnumWindows(inspect_window, 0)
    if operation == 'inspect':
        sys.exit(0)
    if windows:
        break
    time.sleep(0.15)
if len(windows) != 1:
    raise SystemExit(f'Expected one isolated window, found {len(windows)}.')
handle = wintypes.HWND(windows[0])
if operation == 'close':
    user.PostMessageW(handle, 0x0010, 0, 0)
    sys.exit(0)
user.SetForegroundWindow(handle)
time.sleep(0.3)
if user.GetForegroundWindow() != handle.value:
    raise SystemExit('The test target is not focused. No shortcut sent.')
if operation == 'hold':
    if any(user.GetAsyncKeyState(v) & 0x8000 for v in (16, 17, 18, 119, 91, 92)):
        raise SystemExit('Modifier currently held. No shortcut sent.')
    try:
        for key in (17, 16, 119):
            user.keybd_event(key, 0, 0, 0)
        for _ in range(90):
            time.sleep(.1)
            if user.GetForegroundWindow() != handle.value:
                active = wintypes.DWORD()
                user.GetWindowThreadProcessId(wintypes.HWND(user.GetForegroundWindow()), ctypes.byref(active))
                owner = 'another application'
                if active.value:
                    try:
                        name = psutil.Process(active.value).name().lower()
                        if name in ('bolke type.exe', 'electron.exe', 'gupshup-engine.exe', 'chrome.exe', 'code.exe'):
                            owner = name
                    except psutil.Error:
                        pass
                raise SystemExit(f'The isolated test lost focus to {owner}.')
    finally:
        for key in (119, 16, 17):
            user.keybd_event(key, 0, 2, 0)
if operation == 'shortcut':
    if any(user.GetAsyncKeyState(v) & 0x8000 for v in (16, 17, 18, 120, 91, 92)):
        raise SystemExit('Modifier currently held. No shortcut sent.')
    for key in (17, 16, 120):
        user.keybd_event(key, 0, 0, 0)
    for key in (120, 16, 17):
        user.keybd_event(key, 0, 2, 0)
