"""Display language for the cabinet, catalogue and documents written by Martin Forest."""
from contextlib import contextmanager
from contextvars import ContextVar
from functools import lru_cache
import json
from pathlib import Path
import re
from typing import Literal, get_args


Language = Literal['ru', 'lt', 'en', 'pl']
LANGUAGES = get_args(Language)
DEFAULT_LANGUAGE: Language = 'ru'
LANGUAGE_COOKIE = 'mf_language'
DICTIONARIES = Path(__file__).with_name('locales')
current_language = ContextVar('martin_forest_language', default=DEFAULT_LANGUAGE)

_CYRILLIC = re.compile(r'[А-Яа-яЁё]')
_SPACE = re.compile(r'\s+')
_WORD = re.compile(r'[^\W\d_]+', re.UNICODE)
_TOKEN = re.compile(r'[^\W_]+', re.UNICODE)
_JOINED_MEASURE = re.compile(r'\b(?:ЛДСП|ДСП|МДФ|ХДФ|ДВП|до)(?=\d)|\d(?=(?:мм|см|кг|шт|тыс|пог)\b)', re.I)
_TAIL = frozenset('.,!?;:°»)]')
_SLOT = re.compile(r'\{(\d+)\}')


def language(value: str | None) -> Language:
    return value if value in LANGUAGES else DEFAULT_LANGUAGE


@contextmanager
def document_language(value: str | None):
    token = current_language.set(language(value))
    try:
        yield
    finally:
        current_language.reset(token)


def set_language_cookie(response, selected: Language) -> None:
    response.set_cookie(LANGUAGE_COOKIE, selected, path='/', max_age=31536000,
                        secure=True, samesite='lax')


@lru_cache(maxsize=3)
def dictionary(selected: Language) -> dict:
    if selected == DEFAULT_LANGUAGE:
        return {'messages': {}, 'templates': {}}
    from .album_terms import extend
    return extend(json.loads((DICTIONARIES / f'{selected}.json').read_text(encoding='utf-8')), selected)


def _case(value: str, original: str) -> str:
    if original.isupper():
        return value.upper()
    if original.islower() and value and not value.isupper():
        return value[0].lower() + value[1:]
    return value


@lru_cache(maxsize=3)
def _index(selected: Language):
    data = dictionary(selected)
    messages = data['messages']
    lowercase = {}
    for original, translated in messages.items():
        lowercase.setdefault(original.lower(), translated)

    templates = {}
    for original, translated in data['templates'].items():
        parts = _SLOT.split(original)
        prefix = _WORD.search(parts[0])
        key = prefix.group() if prefix else ''
        parts_with_text = parts[0::2]
        anchor = max(parts_with_text, key=len).strip()
        if not _CYRILLIC.search(anchor) or len(anchor) < 3 or len(parts) > 9:
            continue
        expression = ''.join(re.escape(part) if i % 2 == 0 else '(.{1,160}?)'
                             for i, part in enumerate(parts))
        order = tuple(int(n) for n in parts[1::2])
        templates.setdefault(key, []).append((len(anchor), anchor, re.compile(expression), order, translated))
    for group in templates.values():
        group.sort(key=lambda entry: -entry[0])
    return messages, lowercase, templates


def _presentation_phrase(value, messages, lowercase):
    exact = messages.get(value)
    if exact:
        return exact
    translated = lowercase.get(value.lower())
    return _case(translated, value) if translated else None


def _parts(value, messages, lowercase):
    words = list(_TOKEN.finditer(value))
    result, start, i = [], 0, 0
    while i < len(words):
        word = words[i]
        if not _CYRILLIC.search(word.group()):
            i += 1
            continue
        for end in range(min(i + 23, len(words) - 1), i - 1, -1):
            finish = words[end].end()
            if finish - word.start() > 270:
                continue
            with_punctuation = finish
            while with_punctuation < len(value) and value[with_punctuation] in _TAIL:
                with_punctuation += 1
            match = _presentation_phrase(value[word.start():with_punctuation], messages, lowercase)
            if match is None and finish != with_punctuation:
                match = _presentation_phrase(value[word.start():finish], messages, lowercase)
            else:
                finish = with_punctuation
            if match is not None and not _SLOT.search(match):
                result.extend((value[start:word.start()], match))
                start = finish
                i = end
                break
        i += 1
    return ''.join(result) + value[start:]


@lru_cache(maxsize=32768)
def _translate(value: str, selected: Language, interpolate: bool = True) -> str:
    plain = _SPACE.sub(' ', value.strip())
    messages, lowercase, templates = _index(selected)
    translated = _presentation_phrase(plain, messages, lowercase)
    if translated is None and ' · ' in plain:
        translated = ' · '.join(text(part, selected) for part in plain.split(' · '))
    if translated is None and interpolate and len(plain) <= 460:
        prefix = _WORD.search(plain)
        entries = templates.get(prefix.group() if prefix else '', ())
        for group in (entries, templates.get('', ())):
            for _, anchor, pattern, order, target in group:
                if anchor not in plain:
                    continue
                match = pattern.fullmatch(plain)
                if match:
                    values = dict(zip(order, match.groups()))
                    translated = _SLOT.sub(lambda m: _translate(values[int(m.group(1))], selected, False)
                                           if _CYRILLIC.search(values[int(m.group(1))]) else values[int(m.group(1))], target)
                    break
            if translated is not None:
                break
    if translated is None:
        separated = _JOINED_MEASURE.sub(r'\g<0> ', plain)
        translated = _parts(separated, messages, lowercase)
    if translated == plain:
        return value
    return value[:len(value) - len(value.lstrip())] + translated + value[len(value.rstrip()):]


def text(value, selected: Language | None = None):
    selected = language(selected if selected is not None else current_language.get())
    if not isinstance(value, str) or selected == DEFAULT_LANGUAGE or not _CYRILLIC.search(value):
        return value
    return _translate(value, selected)
