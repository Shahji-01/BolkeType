"""Parameterized SQLite persistence; no audio or credentials."""
import json
import sqlite3
import threading
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any


class Storage:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA secure_delete=ON")
        self.db.executescript("""
            CREATE TABLE IF NOT EXISTS migrations(version INTEGER PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS dictations(
                id TEXT PRIMARY KEY, original TEXT NOT NULL, final TEXT NOT NULL,
                mode TEXT NOT NULL, provider TEXT NOT NULL, enhancement TEXT NOT NULL,
                language TEXT NOT NULL, duration REAL NOT NULL, words INTEGER NOT NULL,
                created TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS dictations_created ON dictations(created);
            CREATE TABLE IF NOT EXISTS vocabulary(
                id TEXT PRIMARY KEY, term TEXT NOT NULL UNIQUE, preferred TEXT NOT NULL,
                category TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '');
            CREATE TABLE IF NOT EXISTS corrections(
                id INTEGER PRIMARY KEY, dictation_id TEXT NOT NULL, original TEXT NOT NULL,
                corrected TEXT NOT NULL, created TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS usage(
                id INTEGER PRIMARY KEY, provider TEXT NOT NULL, operation TEXT NOT NULL,
                seconds REAL NOT NULL, input_tokens INTEGER NOT NULL,
                output_tokens INTEGER NOT NULL, cost REAL, created TEXT NOT NULL);
            INSERT OR IGNORE INTO migrations(version) VALUES(1);
        """)
        self.db.commit()

    def settings(self) -> dict[str, Any]:
        with self.lock:
            return {r['key']: json.loads(r['value']) for r in self.db.execute('SELECT * FROM settings')}

    def save_settings(self, values: dict[str, Any]) -> None:
        with self.lock, self.db:
            self.db.executemany('INSERT OR REPLACE INTO settings VALUES(?,?)',
                                [(k, json.dumps(v, ensure_ascii=False)) for k, v in values.items()])

    def history(self) -> list[dict[str, Any]]:
        with self.lock:
            return [dict(r) for r in self.db.execute('SELECT * FROM dictations ORDER BY created DESC')]

    def save_dictation(self, item: dict[str, Any]) -> dict[str, Any]:
        item = {**item, 'id': str(uuid.uuid4()), 'created': datetime.now(timezone.utc).isoformat(),
                'words': len(item['final'].split())}
        fields = ('id', 'original', 'final', 'mode', 'provider', 'enhancement', 'language', 'duration', 'words', 'created')
        with self.lock, self.db:
            self.db.execute(f"INSERT INTO dictations VALUES({','.join('?' for _ in fields)})",
                            tuple(item[k] for k in fields))
        return item

    def revisions(self, ident: str) -> list[dict[str, Any]]:
        with self.lock:
            return [dict(row) for row in self.db.execute(
                'SELECT original,created FROM corrections WHERE dictation_id=? ORDER BY id DESC LIMIT 50', (ident,))]

    def edit(self, ident: str, text: str) -> None:
        with self.lock, self.db:
            row = self.db.execute('SELECT final FROM dictations WHERE id=?', (ident,)).fetchone()
            if row:
                self.db.execute('INSERT INTO corrections(dictation_id,original,corrected,created) VALUES(?,?,?,?)',
                                (ident, row['final'], text, datetime.now(timezone.utc).isoformat()))
                self.db.execute('UPDATE dictations SET final=?, words=? WHERE id=?', (text, len(text.split()), ident))

    def delete_history(self, ident: str | None = None) -> None:
        with self.lock, self.db:
            if ident:
                self.db.execute('DELETE FROM dictations WHERE id=?', (ident,))
                self.db.execute('DELETE FROM corrections WHERE dictation_id=?', (ident,))
            else:
                self.db.execute('DELETE FROM dictations')
                self.db.execute('DELETE FROM corrections')
        self.db.execute('PRAGMA wal_checkpoint(TRUNCATE)')

    def expire(self, days: int) -> None:
        if days:
            cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
            with self.lock, self.db:
                self.db.execute('DELETE FROM corrections WHERE dictation_id IN (SELECT id FROM dictations WHERE created < ?)', (cutoff,))
                self.db.execute('DELETE FROM dictations WHERE created < ?', (cutoff,))

    def vocabulary(self) -> list[dict[str, str]]:
        with self.lock:
            return [dict(r) for r in self.db.execute('SELECT * FROM vocabulary ORDER BY term COLLATE NOCASE')]

    def save_word(self, word: dict[str, str]) -> None:
        with self.lock, self.db:
            self.db.execute('INSERT INTO vocabulary VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET term=excluded.term, preferred=excluded.preferred, category=excluded.category, notes=excluded.notes',
                            (word.get('id') or str(uuid.uuid4()), word['term'], word['preferred'], word['category'], word.get('notes', '')))

    def delete_word(self, ident: str) -> None:
        with self.lock, self.db:
            self.db.execute('DELETE FROM vocabulary WHERE id=?', (ident,))

    def add_usage(self, item: dict[str, Any]) -> None:
        with self.lock, self.db:
            self.db.execute('INSERT INTO usage(provider,operation,seconds,input_tokens,output_tokens,cost,created) VALUES(?,?,?,?,?,?,?)',
                            (item['provider'], item['operation'], item.get('seconds', 0), item.get('inputTokens', 0),
                             item.get('outputTokens', 0), item.get('cost'), datetime.now(timezone.utc).isoformat()))

    def usage(self) -> list[dict[str, Any]]:
        with self.lock:
            return [dict(r) for r in self.db.execute('SELECT * FROM usage ORDER BY created DESC')]

    def export(self) -> dict[str, Any]:
        with self.lock:
            settings = self.settings()
            self.expire(int(settings.get('retentionDays', 0)))
            corrections = [dict(r) for r in self.db.execute('SELECT * FROM corrections ORDER BY created')]
            return {'version': 1, 'settings': settings, 'history': self.history(), 'corrections': corrections,
                    'vocabulary': self.vocabulary(), 'usage': self.usage()}

    def close(self) -> None:
        self.db.close()
