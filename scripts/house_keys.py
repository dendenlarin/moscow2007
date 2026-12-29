"""Ключ адреса. Тип улицы, номер, корпус, дробь и строение обязательны к совпадению."""
import re
from collections import defaultdict
import orjson
from register import ROWS

TYPE = {
    'ул': 'улица', 'пр': 'проезд', 'пер': 'переулок', 'просп': 'проспект',
    'пр-т': 'проспект', 'бульв': 'бульвар', 'наб': 'набережная', 'ш': 'шоссе',
    'пл': 'площадь', 'алл': 'аллея', 'туп': 'тупик', 'проезд': 'проезд',
    'б': 'больш', 'большой': 'больш', 'большая': 'больш', 'м': 'мал',
    'малый': 'мал', 'малая': 'мал', 'верхн': 'верхн', 'верхняя': 'верхн',
    'верхний': 'верхн', 'нижн': 'нижн', 'нижний': 'нижн', 'нижняя': 'нижн'
}
SUFFIX = re.compile(r'\s+(?:д\.\s*)?(\d+(?:[/\-]\d+)*[а-я]?(?:\s*(?:к|с|стр|корп)\.?\s*\d+(?:-\d+)?[а-я]?)*)$')
DIGITS = re.compile(r'(?<!\d)(1\d{3}|20[0-2]\d)(?!\d)')


def plain(s):
    return s.strip().lower().replace('ё','е').replace('\xa0',' ')


def key(street, number):
    number = plain(number).replace('корпус','к').replace('строение','с')
    number = re.sub(r'[.\s]','',number.replace('корп','к').replace('стр','с'))
    tokens = re.findall(r'[0-9а-я-]+',plain(street))
    return ' '.join(sorted(TYPE.get(k,k) for k in tokens)), number


def full(t):
    return key(t.get('addr:street',''),t.get('addr:housenumber',''))


def register():
    by_address = defaultdict(list)
    for row,_,name,year in orjson.loads(ROWS.read_bytes()):
        address = plain(name).split('(подъезд')[0].strip()
        # В выгрузке пропущен пробел в «60-летия Октябряпросп.».
        address = address.replace('октябряпросп.', 'октября просп.')
        match = SUFFIX.search(address)
        if not match:
            continue
        by_address[key(address[:match.start()],match[1])].append((year,row))
    # Один и тот же номер мог быть у нескольких секций разных лет.
    return {k:v[0] for k,v in by_address.items() if len(set(y for y,_ in v))==1}


def dated(t):
    for name in ('start_date','building:year','year_built'):
        if name not in t:
            continue
        s = t[name]
        found = DIGITS.findall(s)
        if found and not s.startswith(('before','after','~')) and not s.endswith('s'):
            # При диапазоне 1900..1902 берём последний возможный год.
            return max(map(int,found))
    return 0
