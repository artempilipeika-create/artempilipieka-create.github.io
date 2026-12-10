"""Build the downloadable package from the exact checked-in native sources."""
from pathlib import Path
import hashlib
import json
import zipfile

from .wardrobe_aks import IMPORTER_NAME

ROOT=Path(__file__).parent/'cabinet_assets'/'planner'
def build_archive(root=ROOT):
    variants=json.loads((root/'modern-cabinet-variants.json').read_text(encoding='utf-8'))
    target=root/'modern-cabinet-sources.zip'
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as archive:
        for variant in variants:
            if variant['family']=='horizontal_lift':
                continue  # ВШГД uses the workshop's local originals.
            source=root/'modern-cabinet-sources'/variant['source_file']
            assert hashlib.sha256(source.read_bytes()).hexdigest()==variant['source_sha256']
            archive.write(source,'Модули Martin Forest/'+source.name)
        archive.write(root/'bazis-drawers-import.js',IMPORTER_NAME)
        archive.writestr('Инструкция.txt',READ_ME)
    return target

READ_ME=f'Новые модули Martin Forest.\n1. Скопируйте папку Модули Martin Forest в вашу общую библиотеку FR3D.\n2. Скачайте экспорт проекта с сайта и запустите {IMPORTER_NAME} в БАЗИС.\n3. Укажите общую родительскую папку библиотеки: поиск включает вложенные папки.\n4. Вариант газлифтов без ручек имеет исходник 720 мм; импортёр эластично перестраивает его до выбранных на сайте 450 мм. После импорта проверьте ход фасада и крепления.\nНе переименовывайте и не изменяйте исходники: импорт проверяет их SHA-256.\n'
if __name__=='__main__':build_archive()
