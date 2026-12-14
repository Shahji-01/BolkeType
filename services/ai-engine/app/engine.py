import gc
import io
import os
import shutil
import sys
import threading
import time
import wave
from pathlib import Path
from typing import Any

import numpy as np


def load_cuda_dependencies() -> None:
    """Preload only the optional libraries inside the installed application or virtual environment."""
    if os.name != 'nt':
        return
    import ctypes
    package_dir = Path(sys._MEIPASS) if getattr(sys, 'frozen', False) else Path(sys.prefix) / 'Lib/site-packages'
    directory = package_dir / 'nvidia/cublas/bin'
    if directory.is_dir():
        for name in ('cublasLt64_12.dll', 'cublas64_12.dll'):
            ctypes.WinDLL(str(directory / name))


class Engine:
    MODELS = ('tiny', 'base', 'small', 'medium')

    def __init__(self, directory: Path):
        self.directory = directory
        directory.mkdir(parents=True, exist_ok=True)
        self.lock = threading.Lock()
        self.model: Any = None
        self.loaded: tuple[str, str] | None = None
        self.device = 'unloaded'
        self.gpu_failed = False
        self.loading = False
        try:
            import ctranslate2
            self.gpus = ctranslate2.get_cuda_device_count()
        except (RuntimeError, OSError, ImportError):
            self.gpus = 0
        self.download: dict[str, Any] = {'state': 'idle', 'model': '', 'files': 0, 'total': 0, 'error': ''}

    def status(self) -> dict[str, Any]:
        return {'available': [m for m in self.MODELS if (self.directory / m / '.complete').exists()],
                'loaded': self.loaded[0] if self.loaded else None, 'device': self.device,
                'loading': self.loading, 'gpuCount': self.gpus, 'gpuFailed': self.gpu_failed,
                'download': dict(self.download)}

    def start_download(self, name: str) -> None:
        if name not in self.MODELS:
            raise ValueError('Unsupported model')
        if self.download['state'] == 'downloading':
            raise ValueError('A model download is already running')
        self.download = {'state': 'downloading', 'model': name, 'files': 0, 'total': 0, 'error': ''}

        def run() -> None:
            try:
                from huggingface_hub import HfApi, hf_hub_download
                repo = f'Systran/faster-whisper-{name}'
                files = [f for f in HfApi().list_repo_files(repo) if f in
                         ('config.json', 'model.bin', 'tokenizer.json', 'vocabulary.json', 'vocabulary.txt', 'preprocessor_config.json')]
                self.download['total'] = len(files)
                for index, filename in enumerate(files):
                    hf_hub_download(repo, filename, local_dir=self.directory / name)
                    self.download['files'] = index + 1
                if not (self.directory / name / 'model.bin').exists():
                    raise ValueError('Missing model weights')
                (self.directory / name / '.complete').write_text('1')
                self.download['state'] = 'complete'
            except Exception:
                self.download.update(state='failed', error='Download failed. Check your connection and available disk space, then retry.')

        threading.Thread(target=run, daemon=True).start()

    def unload(self) -> None:
        with self.lock:
            self.model = None
            self.loaded = None
            self.device = 'unloaded'
            self.gpu_failed = False
            gc.collect()

    def remove(self, name: str) -> None:
        if name not in self.MODELS:
            raise ValueError('Unsupported model')
        if self.download['state'] == 'downloading':
            raise ValueError('Wait for the model download to finish')
        self.unload()
        target = (self.directory / name).resolve()
        if target.parent != self.directory.resolve():
            raise ValueError('Invalid model path')
        if target.exists():
            shutil.rmtree(target)

    def transcribe(self, audio: bytes, options: dict[str, Any], vocabulary: list[dict[str, str]]) -> dict[str, Any]:
        from faster_whisper import WhisperModel
        from faster_whisper.audio import decode_audio
        name = options.get('localModel', 'small')
        if name not in self.MODELS or not (self.directory / name / '.complete').exists():
            raise ValueError('Download the selected Whisper model in Settings first.')
        if len(audio) > 24_000_000:
            raise ValueError('Recording is too large. Record a shorter passage.')
        try:
            with wave.open(io.BytesIO(audio), 'rb') as wav:
                if wav.getsampwidth() != 2 or wav.getnchannels() not in (1, 2) or not 8000 <= wav.getframerate() <= 96000:
                    raise ValueError('Expected 16-bit mono or stereo PCM WAV audio.')
                if not 0.1 <= wav.getnframes() / wav.getframerate() <= 180:
                    raise ValueError('Record between 0.1 and 180 seconds.')
        except (wave.Error, EOFError):
            raise ValueError('Invalid WAV recording.') from None
        samples = decode_audio(io.BytesIO(audio), sampling_rate=16000)
        if samples.size < 1600 or samples.size > 16000 * 180:
            raise ValueError('Record between 0.1 and 180 seconds.')
        if not np.isfinite(samples).all() or np.max(np.abs(samples)) < 0.0005:
            raise ValueError('No audible input. Check the microphone and try again.')
        started = time.monotonic()
        with self.lock:
            requested = options.get('device', 'auto')
            warning = ''
            devices = ['cpu'] if requested == 'cpu' or self.gpu_failed or not self.gpus else ['cuda', 'cpu']
            if (self.gpu_failed or not self.gpus) and requested != 'cpu':
                warning = 'GPU inference unavailable; used CPU INT8.'
            for device in devices:
                try:
                    if self.loaded != (name, device):
                        self.loading = True
                        if device == 'cuda':
                            load_cuda_dependencies()
                        self.model = None
                        gc.collect()
                        self.model = WhisperModel(str(self.directory / name), device=device,
                                                  compute_type='float16' if device == 'cuda' else 'int8',
                                                  cpu_threads=4, num_workers=1, local_files_only=True)
                        self.loaded = (name, device)
                        self.device = device
                        self.loading = False
                    segments, info = self.model.transcribe(
                        samples, language=options.get('language') if options.get('language') != 'auto' else None,
                        beam_size=options.get('beamSize', 5), temperature=options.get('temperature', 0),
                        vad_filter=options.get('vad', True), condition_on_previous_text=False,
                        initial_prompt=', '.join(w['preferred'] for w in vocabulary)[:1500] or None)
                    text = ''.join(s.text for s in segments).strip()
                    return {'text': text, 'language': info.language, 'duration': len(samples) / 16000,
                            'latency': time.monotonic() - started, 'device': device, 'warning': warning}
                except Exception:
                    self.loading = False
                    self.model = None
                    self.loaded = None
                    self.device = 'unloaded'
                    if device == 'cpu':
                        raise ValueError('Whisper could not process this recording. Check the model files and retry.') from None
                    warning = 'GPU inference unavailable; used CPU INT8.'
                    self.gpu_failed = True
            raise ValueError('No inference device available')
