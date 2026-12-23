from datetime import date
from math import isfinite
import re


def valid_safety(data):
    def strings(row, size):
        return isinstance(row, list) and len(row) == size and all(isinstance(x, str) for x in row)

    def valid_day(day):
        if not day:
            return True
        try:
            return date.fromisoformat(day).isoformat() == day
        except ValueError:
            return False

    if not isinstance(data, dict) or set(data) != {'plan', 'gear', 'stock'}:
        return False
    plan = data['plan']
    if not strings(plan, 9) or not valid_day(plan[8]) or (plan[0] and not re.fullmatch('[1-9][0-9]{0,3}', plan[0])):
        return False
    if not isinstance(data['gear'], list) or not isinstance(data['stock'], list):
        return False
    for g in data['gear']:
        if not (strings(g, 8) and g[0] in ('Smoke alarm', 'Carbon monoxide (CO) alarm',
                'Carbon dioxide (CO₂) sensor', 'Fire extinguisher', 'Combination smoke / CO alarm', 'Other')
                and g[2] and g[3] and all(valid_day(g[i]) for i in (4, 6, 7))
                and re.fullmatch('[0-9]{1,4}', g[5]) and int(g[5]) <= 1200):
            return False
    for b in data['stock']:
        if not (strings(b, 6) and b[0] in ('Home', 'Evacuation') and valid_day(b[4])
                and b[1] in ('Water (US gal)', 'Shelf-stable food (person-days)', 'Flashlight + spare batteries',
                             'Battery or crank radio', 'First aid kit', 'Hygiene kit', 'Warm blanket',
                             'Phone charger / power bank', 'Manual can opener', 'Other')):
            return False
        try:
            if not isfinite(float(b[2])) or float(b[2]) <= 0:
                return False
        except ValueError:
            return False
    return True
