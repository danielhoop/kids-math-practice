"""Refresh bundled messages from the Android source, without a runtime dependency."""
import json
from pathlib import Path
import xml.etree.ElementTree as ET

web = Path(__file__).resolve().parents[1]
res = web.parent / 'android/app/src/main/res'
locales = ['en-US', 'de-CH', 'de-DE', 'de-AT', 'es-ES', 'fr-FR', 'it-IT', 'nl-NL']
catalogs = {}
for locale in locales:
    directory = 'values' if locale == 'en-US' else 'values-' + locale.replace('-', '-r')
    catalogs[locale] = {node.attrib['name']: ''.join(node.itertext())
                        for node in ET.parse(res / directory / 'strings.xml').findall('string')}
(web / 'src/i18n/android.json').write_text(json.dumps(catalogs, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
