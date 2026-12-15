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


def download_with_retry(fetch):
    """Retry only transient errors during an explicitly requested model download."""
    for attempt in range(3):
        try:
            return fetch()
        except Exception as error:
            cause = error
            transient = False
            for _ in range(5):
                if cause is None:
                    break
                status = getattr(getattr(cause, 'response', None), 'status_code', None)
                if status is not None:
                    transient = status in (408, 429, 500, 502, 503, 504)
                    break
                if isinstance(cause, (ConnectionError, TimeoutError)) or type(cause).__name__ in (
                    'ConnectTimeout', 'ReadTimeout', 'ReadError', 'ConnectError', 'RemoteProtocolError',
                ):
                    transient = True
                    break
                cause = cause.__cause__ or cause.__context__
            if not transient or attempt == 2:
                raise
            time.sleep(1 << attempt)


def speech_options(options: dict[str, Any], vocabulary: list[dict[str, str]]) -> dict[str, Any]:
    profile = options.get('byteInput')
    mixed = profile == 'hinglish'
    # Keep assistant hints out of ordinary dictation and avoid prompting the wake phrase.
    return dict(
        language=('hi' if mixed else profile if profile in ('hi', 'en') else
                  None if options.get('language') == 'auto' else options.get('language')),
        task='translate' if options.get('translate') else 'transcribe',
        beam_size=options.get('beamSize', 5),
        temperature=options.get('temperature', 0),
        vad_filter=options.get('vad', True),
        condition_on_previous_text=False,
        word_timestamps=bool(options.get('confidence') or options.get('stream')),
        without_timestamps=bool(options.get('quick') and not options.get('confidence') and not options.get('stream')),
        initial_prompt=', '.join([*options.get('terms', [])[:64], *[w['preferred'] for w in vocabulary]])[:1500] or None,
        hotwords=('VS Code, WhatsApp, Google, Gmail, YouTube, Python, JavaScript, GitHub, '
                  'खोलो, सर्च करो, समझाओ' if mixed else None),
    )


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


class ShortUtterance:
    """One inference under Engine.lock. Never keep microphone features between requests."""
    frame_limit = 0
    _encoded = None

    def encode(self, features):
        if not self.frame_limit:
            return super().encode(features)
        # For a single short segment, language detection sees the same audio as
        # generation, plus the last padding frame. Reuse only this first pair.
        if self._encoded is not None:
            previous, encoded = self._encoded
            self._encoded = None
            if previous.shape == features.shape and np.count_nonzero(np.any(previous != features, axis=0)) <= 1:
                return encoded
        encoded = super().encode(np.ascontiguousarray(features[..., :self.frame_limit]))
        self._encoded = (features, encoded)
        return encoded

    def recognize(self, samples, options):
        seconds = len(samples) / 16000
        if options['without_timestamps'] and 0.2 <= seconds < 26:
            self.frame_limit = max(500, int(seconds * 50 + 101) * 2)
            tokens = int(seconds * 12) + 24
            try:
                segments, info = self.transcribe(samples, max_new_tokens=tokens, **options)
                parts = list(segments)
                # Fall back on truncation, low confidence or looping output.
                if parts and all(len(p.tokens) < tokens - 1 and p.avg_logprob > -1.0
                                 and p.compression_ratio < 2.2 for p in parts):
                    return parts, info
            except (ValueError, RuntimeError):
                # Some runtimes require the full encoder width.
                pass
            finally:
                self._encoded = None
                self.frame_limit = 0
        segments, info = self.transcribe(samples, **options)
        return list(segments), info


def whisper_factory(*args, **kwargs):
    from faster_whisper import WhisperModel

    class LocalWhisper(ShortUtterance, WhisperModel):
        pass

    return LocalWhisper(*args, **kwargs)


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
                files = [f for f in download_with_retry(lambda: HfApi().list_repo_files(repo)) if f in
                         ('config.json', 'model.bin', 'tokenizer.json', 'vocabulary.json', 'vocabulary.txt', 'preprocessor_config.json')]
                if not {'config.json', 'model.bin', 'tokenizer.json'}.issubset(files):
                    raise ValueError('Model listing incomplete')
                self.download['total'] = len(files)
                for index, filename in enumerate(files):
                    download_with_retry(lambda f=filename: hf_hub_download(repo, f, local_dir=self.directory / name))
                    self.download['files'] = index + 1
                if not all((self.directory / name / f).stat().st_size for f in files):
                    raise ValueError('Empty model file')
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

    def warm(self, options):
        """Load local weights without opening a microphone or downloading anything."""
        name = options.get('localModel', 'small')
        if name not in self.MODELS or not (self.directory / name / '.complete').exists():
            return False
        with self.lock:
            device = 'cuda' if self.gpus and not self.gpu_failed and options.get('device') != 'cpu' else 'cpu'
            if self.loaded != (name, device):
                self._load(name, device, whisper_factory)
                # Prime native kernels and the voice detector without accessing a microphone.
                from faster_whisper.vad import get_vad_model
                get_vad_model()
                self.model.recognize(np.zeros(16000, dtype=np.float32),
                                     speech_options({'language': 'en', 'quick': True,
                                                     'vad': False, 'beamSize': 1}, []))
            return True

    def _load(self, name, device, factory):
        if self.loaded == (name, device):
            return
        self.loading = True
        self.loaded = None
        self.model = None
        self.device = 'unloaded'
        try:
            if device == 'cuda':
                load_cuda_dependencies()
            gc.collect()
            self.model = factory(str(self.directory / name), device=device,
                                 compute_type='float16' if device == 'cuda' else 'int8',
                                 cpu_threads=min(6, max(2, (os.cpu_count() or 8) // 2)), num_workers=1, local_files_only=True)
            self.loaded = (name, device)
            self.device = device
        finally:
            self.loading = False

    def transcribe(self, audio: bytes, options: dict[str, Any], vocabulary: list[dict[str, str]]) -> dict[str, Any]:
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
                if not 0.1 <= wav.getnframes() / wav.getframerate() <= 600:
                    raise ValueError('Record between 0.1 and 600 seconds.')
        except (wave.Error, EOFError):
            raise ValueError('Invalid WAV recording.') from None
        if wav.getframerate() == 16000 and wav.getnchannels() == 1 and len(audio) == 44 + wav.getnframes() * 2 and audio[36:40] == b'data':
            samples = np.frombuffer(audio, dtype='<i2', offset=44).astype(np.float32) / 32768
        else:
            samples = decode_audio(io.BytesIO(audio), sampling_rate=16000)
        if samples.size < 1600 or samples.size > 16000 * 600:
            raise ValueError('Record between 0.1 and 600 seconds.')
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
                    self._load(name, device, whisper_factory)
                    parts, info = self.model.recognize(samples, speech_options(options, vocabulary))
                    text = ''.join(s.text for s in parts).strip()
                    words = [w for part in parts for w in (part.words or [])]
                    uncertain = [w.word.strip() for w in words if w.probability < 0.62 and w.word.strip()]
                    timeline = [{'word': w.word, 'end': float(w.end)} for w in words] if options.get('stream') else []
                    return {'text': text, 'uncertain': uncertain, 'timeline': timeline, 'language': info.language, 'duration': len(samples) / 16000,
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
