"""Measure real local inference, or score saved cloud hypotheses against the same fixtures."""
import argparse
import ctypes
import json
import sys
import threading
import time
from pathlib import Path

import psutil

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/ai-engine'))
from app.engine import Engine  # noqa: E402


def gpu_memory_sampler():
    """Read the first GPU's total used VRAM. NVML may be unavailable on CPU systems."""
    try:
        lib = ctypes.CDLL("nvml.dll" if sys.platform == "win32" else "libnvidia-ml.so.1")
        device = ctypes.c_void_p()
        if lib.nvmlInit_v2() or lib.nvmlDeviceGetHandleByIndex_v2(0, ctypes.byref(device)):
            return None

        def read() -> int | None:
            values = (ctypes.c_ulonglong * 3)()
            return None if lib.nvmlDeviceGetMemoryInfo(device, values) else int(values[2])

        return read
    except (OSError, AttributeError):
        return None


def distance(reference: list[str], hypothesis: list[str]) -> int:
    previous = list(range(len(hypothesis) + 1))
    for i, left in enumerate(reference, 1):
        current = [i]
        for j, right in enumerate(hypothesis, 1):
            current.append(min(current[-1] + 1, previous[j] + 1, previous[j - 1] + (left != right)))
        previous = current
    return previous[-1]


def score(reference: str, hypothesis: str) -> dict[str, float]:
    ref_words, hyp_words = reference.casefold().split(), hypothesis.casefold().split()
    return {'wer': distance(ref_words, hyp_words) / max(1, len(ref_words)),
            'cer': distance(list(reference), list(hypothesis)) / max(1, len(reference))}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('--model-dir', type=Path, default=Path('.local/model-validation/models'))
    parser.add_argument('--models', nargs='+', default=['small'])
    parser.add_argument('--device', choices=['auto', 'cpu'], default='auto')
    parser.add_argument('--repeat', type=int, default=1, help='Repeat the same manifest for a warm-session check')
    parser.add_argument('--hypotheses', type=Path, help='Optional cloud results JSON: id → {text, latency, provider}')
    parser.add_argument('--output', type=Path, default=Path('.local/benchmark-results.json'))
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text(encoding='utf8'))
    engine = Engine(args.model_dir)
    hypotheses = json.loads(args.hypotheses.read_text(encoding='utf8')) if args.hypotheses else None
    results = []
    process = psutil.Process()
    sample_gpu = gpu_memory_sampler()
    for item in manifest * args.repeat:
        audio = (args.manifest.parent / item['audio']).read_bytes()
        for model in (['cloud-results'] if hypotheses is not None else args.models):
            peak = [process.memory_info().rss]
            vram = [sample_gpu() if sample_gpu else None]
            done = threading.Event()

            def sample(done=done, peak=peak, vram=vram) -> None:
                while not done.wait(0.05):
                    peak[0] = max(peak[0], process.memory_info().rss)
                    if sample_gpu:
                        measured = sample_gpu()
                        if measured is not None:
                            vram[0] = max(vram[0] or 0, measured)

            sampler = threading.Thread(target=sample, daemon=True)
            sampler.start()
            started = time.perf_counter()
            try:
                if hypotheses is not None:
                    output = hypotheses[item['id']]
                    duration = float(item['duration'])
                    latency = float(output['latency'])
                else:
                    output = engine.transcribe(audio, {'localModel': model, 'device': args.device,
                                               'language': item.get('language', 'auto'), 'vad': True}, [])
                    duration = output['duration']
                    latency = time.perf_counter() - started
                terms = item.get('technical_terms', [])
                results.append({'id': item['id'], 'language': item.get('language', 'auto'),
                                'provider': output.get('provider', model), 'hypothesis': output['text'],
                                **score(item['reference'], output['text']), 'latency_seconds': latency,
                                'audio_seconds': duration, 'real_time_factor': latency / max(duration, 0.001),
                                'peak_process_ram_mib': peak[0] / 1024 ** 2 if hypotheses is None else None,
                                'device': output.get('device'),
                                'peak_vram_mib': vram[0] / 1024 ** 2 if hypotheses is None and vram[0] is not None else None,
                                'vram_note': 'Device-wide usage including other apps, sampled via NVML. Null when unavailable.',
                                'technical_term_recall': sum(term.casefold() in output['text'].casefold() for term in terms) / len(terms) if terms else None})
            finally:
                done.set()
                sampler.join()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf8')
    print(f'Wrote {len(results)} measured results to {args.output}')
    engine.unload()


if __name__ == '__main__':
    main()
