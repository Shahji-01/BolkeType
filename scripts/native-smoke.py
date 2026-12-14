"""Send Unicode only to a controlled, uniquely identified test window."""
import json
import os
import sys
import tkinter as tk
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/ai-engine'))
from app.native import foreground, paste

root = tk.Tk()
root.title('GupShup Likho — controlled insertion test')
root.geometry('450x180')
field = tk.Text(root)
field.pack(fill='both', expand=True)
result = {}


def check() -> None:
    text = field.get('1.0', 'end-1c')
    result['text'] = text
    result['matches'] = text == 'नमस्ते React'
    root.destroy()


def insert() -> None:
    target = foreground()
    if target['pid'] != os.getpid():
        result['error'] = 'Controlled test window could not take focus; no input sent.'
        root.destroy()
        return
    result['target'] = target
    result['wrong_pid_rejected'] = not paste(target['handle'], target['pid'] + 1)['inserted']
    result['controls_rejected'] = not paste(target['handle'], target['pid'], text='\n')['inserted']
    result['dispatch'] = paste(target['handle'], target['pid'], text='नमस्ते React')['inserted']
    root.after(400, check)


root.after(100, lambda: (root.lift(), root.focus_force(), field.focus_set()))
root.after(400, insert)
root.after(10000, root.destroy)
root.mainloop()
if 'target' in result:
    result['closed_target_rejected'] = not paste(result['target']['handle'], result['target']['pid'])['inserted']
print(json.dumps(result, ensure_ascii=True), flush=True)
if not result.get('matches'):
    sys.exit(1)
