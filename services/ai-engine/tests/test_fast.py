from types import SimpleNamespace

import numpy as np

from app.engine import ShortUtterance, speech_options


class FakeModel:
    def __init__(self):
        self.widths = []

    def encode(self, features):
        self.widths.append(features.shape[1])
        return object()

    def transcribe(self, samples, **kwargs):
        features = np.ones((80, 3000))
        first = self.encode(features)
        again = self.encode(features)
        assert (first is again) == bool(self.frame_limit)
        segment = SimpleNamespace(tokens=[1], avg_logprob=-0.2,
                                  compression_ratio=3 if self.frame_limit and self.loop else 1)
        return [segment], {}


class Model(ShortUtterance, FakeModel):
    loop = False


def test_short_window_is_scoped_to_one_request_and_falls_back():
    model = Model()
    options = speech_options({'quick': True}, [])
    model.recognize(np.zeros(16000), options)
    assert model.widths == [500] and model._encoded is None
    model.loop = True
    model.recognize(np.zeros(16000), options)
    assert model.widths == [500, 500, 3000, 3000]
    model.recognize(np.zeros(16000), speech_options({'quick': True, 'confidence': True}, []))
    assert model.widths[-2:] == [3000, 3000]
    assert model._encoded is None and not model.frame_limit
