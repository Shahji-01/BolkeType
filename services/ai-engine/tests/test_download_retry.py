from unittest.mock import Mock
import pytest
from app.engine import download_with_retry


def test_retries_interrupted_transfer(monkeypatch):
    pause = Mock()
    monkeypatch.setattr('app.engine.time.sleep', pause)
    fetch = Mock(side_effect=[ConnectionResetError(), TimeoutError(), 'ok'])
    assert download_with_retry(fetch) == 'ok'
    assert [call.args[0] for call in pause.call_args_list] == [1, 2]


@pytest.mark.parametrize('error, attempts', [(TimeoutError(), 3), (PermissionError(), 1), (OSError(28, 'disk full'), 1)])
def test_download_failures_are_bounded(monkeypatch, error, attempts):
    monkeypatch.setattr('app.engine.time.sleep', Mock())
    fetch = Mock(side_effect=error)
    with pytest.raises(type(error)):
        download_with_retry(fetch)
    assert fetch.call_count == attempts
