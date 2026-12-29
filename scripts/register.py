"""Год многоквартирного дома из приложения 2 к постановлению № 832-ПП.

Идентификаторы строк из исходной публикации 29.12.2014 сохраняются
для проверки. Используем адрес и год, без сведений о дальнейшем ремонте.
Извлечение по координатам столбцов, включая двухстрочные ячейки.
"""
import hashlib
import html
import re
import subprocess
import sys
from pathlib import Path
import orjson

DIGEST = '37e7ac66dde4a56d54dc69cb644e072fa0238ae28077cccae4ef34c75491fe49'
WORD = re.compile(r'<word xMin="([\d.]+)" yMin="([\d.]+)".*?>(.*?)</word>')
ROWS = Path('.cache/register.json')


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('Ожидается исходная редакция приложения 2 к 832-ПП от 29.12.2014')
    command = ['pdftotext', '-f', '6', '-l', '863', '-bbox', str(path), '-']
    with subprocess.Popen(command, stdout=subprocess.PIPE, text=True) as pdf:
        for line in pdf.stdout:
            if '<page ' in line:
                cells = []
            elif '<word ' in line:
                match = WORD.search(line)
                if match and float(match[1]) < 191:
                    cells.append((float(match[2]),float(match[1]),html.unescape(match[3])))
            elif '</page>' in line:
                cells.sort()
                for y,x,key in cells:
                    if x>=27.5 or x<12 or y<61 or not key.isdecimal() or key=='1' and y<191:
                        continue
                    fields = [(u,a,s) for u,a,s in cells if abs(y-u) < 5.95]
                    def column(left,right):
                        return ' '.join(s for u,a,s in fields if left <= a < right)
                    year = column(177.5,191)
                    street = column(112,177.5)
                    area = column(69.7,112)
                    yield int(key),area,street,int(year) if year.isdecimal() else 0
        if pdf.wait() != 0:
            raise OSError('Не прочитана таблица')


if __name__ == '__main__':
    rows=list(extract(Path(sys.argv[1])))
    ids = {k for k,*_ in rows}
    missed = set(range(1,31729)) - ids
    print(len(rows), 'строк.', len(missed), 'пропущено', sorted(missed)[:12])
    incorrect = [r for r in rows if not r[2] or not (1400 < r[3] < 2015)]
    print('Проверить',len(incorrect),incorrect[:10])
    print('Улица Тверская', [r[2:] for r in rows if 'Тверская ул.' in r[2]][:17])
    if len(rows) != len(ids) or missed or incorrect:
        raise ValueError('Нарушена нумерация или разметка таблицы')
    ROWS.write_bytes(orjson.dumps(rows))
