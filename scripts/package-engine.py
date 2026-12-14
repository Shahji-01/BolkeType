"""Bundle the tested local runtime; Whisper weights remain external."""
from pathlib import Path
import json
import PyInstaller.__main__
import sys

root = Path(__file__).resolve().parents[1]
version = json.loads((root / 'package.json').read_text(encoding='utf-8'))['version']
site = Path(sys.prefix) / 'Lib/site-packages'
cublas = site / 'nvidia/cublas/bin'
license_file = next(site.glob('nvidia_cublas_cu12-*.dist-info/licenses/License.txt'))
PyInstaller.__main__.run([
    str(root / 'services/ai-engine/main.py'), '--name=gupshup-engine', '--onedir', '--noconfirm',
    f'--distpath={root / "runtime" / version}', f'--workpath={root / ".local/pyinstaller"}',
    f'--specpath={root / ".local"}',
    '--collect-all=faster_whisper', '--collect-all=ctranslate2', '--collect-all=tokenizers',
    '--collect-all=onnxruntime', '--collect-all=av', '--collect-all=huggingface_hub',
    '--collect-submodules=uvicorn', '--hidden-import=app.native', '--hidden-import=app.storage',
    *[f'--add-binary={cublas / name}:nvidia/cublas/bin' for name in ('cublas64_12.dll', 'cublasLt64_12.dll')],
    f'--add-data={license_file}:nvidia/cublas',
    '--exclude-module=pytest', '--exclude-module=pip_audit', '--exclude-module=tkinter',
])
