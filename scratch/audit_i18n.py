import re
import glob
import json

with open('data/translations.json', 'r', encoding='utf-8') as f:
    translations = json.load(f)

en_keys = set(translations['en'].keys())
hi_keys = set(translations.get('hi', {}).keys())
mr_keys = set(translations.get('mr', {}).keys())

html_files = glob.glob('*.html')
missing = {}

for fname in html_files:
    with open(fname, 'r', encoding='utf-8') as f:
        content = f.read()
    
    found_keys = re.findall(r'data-i18n="([^"]+)"', content)
    found_placeholders = re.findall(r'data-i18n-placeholder="([^"]+)"', content)
    
    for k in found_keys + found_placeholders:
        is_missing_en = k not in en_keys
        is_missing_hi = k not in hi_keys
        is_missing_mr = k not in mr_keys
        if is_missing_en or is_missing_hi or is_missing_mr:
            if k not in missing:
                missing[k] = {'files': [], 'missing_langs': []}
            missing[k]['files'].append(fname)
            if is_missing_en: missing[k]['missing_langs'].append('en')
            if is_missing_hi: missing[k]['missing_langs'].append('hi')
            if is_missing_mr: missing[k]['missing_langs'].append('mr')

print(f"Total Missing or Incomplete Translation Keys: {len(missing)}")
for k, info in missing.items():
    print(f"  Key: '{k}' | Files: {set(info['files'])} | Missing in: {set(info['missing_langs'])}")
