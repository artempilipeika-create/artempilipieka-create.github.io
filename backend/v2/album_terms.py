"""Shared interface and print terms for the A3 documents. Columns are LT, EN and PL."""
COLUMNS={'lt':0,'en':1,'pl':2}
TERMS={
    'Альбомы и фоторендер · A3': ('Albumai ir vizualizacija · A3','Albums and rendering · A3','Albumy i wizualizacja · A3'),
    'Закупка и фурнитура · PDF': ('Pirkimas ir furnitūra · PDF','Purchases and fittings · PDF','Zakupy i okucia · PDF'),
    'Документы проекта': ('Projekto dokumentai','Project documents','Dokumenty projektu'),
    '01 · Для заказчика': ('01 · Klientui','01 · Customer','01 · Dla klienta'),
    '02 · Сборка': ('02 · Surinkimas','02 · Assembly','02 · Montaż'),
    '03 · Прозрачные 2D': ('03 · Skaidrūs 2D vaizdai','03 · Transparent 2D','03 · Przezroczyste 2D'),
    '04 · Закупка': ('04 · Pirkimas','04 · Purchasing','04 · Zakupy'),
    '5 листов · текущий вид 3D': ('5 lapai · esamas 3D vaizdas','5 sheets · current 3D view','5 arkuszy · bieżący widok 3D'),
    '5 листов · с фоторендером': ('5 lapai · su vizualizacija','5 sheets · photorealistic render','5 arkuszy · z wizualizacją'),
    'Детали, узлы и монтаж': ('Detalės, mazgai ir montavimas','Parts, joints and installation','Elementy, połączenia i montaż'),
    'Виды и размеры в свету': ('Vaizdai ir angų matmenys','Views and clear dimensions','Widoki i wymiary w świetle'),
    'Артикулы, фасовки и цены': ('Kodai, pakuotės ir kainos','Item codes, packs and prices','Kody, opakowania i ceny'),
    'Документы A3 для одной версии. Выгрузка PDF не запускает платную генерацию.': (
        'Vienos versijos A3 dokumentai. PDF atsisiuntimas nepaleidžia mokamo vaizdo generavimo.',
        'A3 documents for one version. Downloading a PDF does not start a paid render.',
        'Dokumenty A3 dla jednej wersji. Pobranie PDF nie uruchamia płatnej wizualizacji.'),
    'Альбом заказчика': ('Kliento albumas','Customer album','Album klienta'),
    'Сборка и монтаж': ('Surinkimas ir montavimas','Assembly and installation','Składanie i montaż'),
    '2D / Прозрачные виды': ('2D / Skaidrūs vaizdai','2D / Transparent views','2D / Widoki przezroczyste'),
    'Закупка и комплектация': ('Pirkimas ir komplektavimas','Purchasing and packing','Zakupy i kompletacja'),
    'План и расположение модулей': ('Planas ir modulių išdėstymas','Plan and module positions','Plan i rozmieszczenie modułów'),
    'План и расположение': ('Planas ir išdėstymas','Plan and layout','Plan i układ'),
    'Габариты модулей в сборе / Ш × В × Г, мм': ('Surinktų modulių matmenys / P × A × G, mm','Assembled module sizes / W × H × D, mm','Wymiary zmontowanych modułów / szer. × wys. × gł., mm'),
    'Прозрачные виды модулей': ('Skaidrūs modulių vaizdai','Transparent module views','Przezroczyste widoki modułów'),
    'Прозрачные виды и размеры': ('Skaidrūs vaizdai ir matmenys','Transparent views and dimensions','Widoki przezroczyste i wymiary'),
    'Прозрачные 2D-чертежи с размерами': ('Skaidrūs 2D brėžiniai su matmenimis','Dimensioned transparent 2D drawings','Przezroczyste rysunki 2D z wymiarami'),
    'Размеры в мм. Нажмите на модуль или этап сборки для перехода к чертежу.': (
        'Matmenys milimetrais. Norėdami atverti brėžinį, pasirinkite modulį arba surinkimo etapą.',
        'Dimensions in mm. Select a module or assembly step to open its drawing.',
        'Wymiary w mm. Wybierz moduł lub etap montażu, aby otworzyć rysunek.'),
    'Синий — проёмы в свету. Зелёный пунктир — фасады (Ш × В). Коричневый — ящики. Размеры в мм.': (
        'Mėlyna – angų matmenys. Žalia punktyrinė linija – fasadai (P × A). Ruda – stalčiai. Matmenys milimetrais.',
        'Blue shows clear openings. Green dashed lines mark fronts (W × H). Brown shows drawers. Dimensions in mm.',
        'Niebieski – wymiary w świetle. Zielona linia przerywana – fronty (szer. × wys.). Brązowy – szuflady. Wymiary w mm.'),
    'К НАЧАЛУ': ('Į PRADŽIĄ','FIRST PAGE','POCZĄTEK'),
    'Вид сверху': ('Vaizdas iš viršaus','Top view','Widok z góry'),
    'Вид справа': ('Vaizdas iš dešinės','Right view','Widok z prawej'),
    'Вид спереди': ('Vaizdas iš priekio','Front view','Widok z przodu'),
    'Проверка узлов до сборки': ('Mazgų patikra prieš surinkimą','Pre-assembly checks','Kontrola połączeń przed montażem'),
    'Монтаж и приёмка': ('Montavimas ir priėmimas','Installation and sign-off','Montaż i odbiór'),
    'Сборка ящиков': ('Stalčių surinkimas','Drawer assembly','Montaż szuflad'),
    'Габариты сборки со всеми секциями': ('Bendrieji visų sekcijų matmenys','Overall size including all sections','Gabaryty wszystkich sekcji'),
    'В карточке модуля': ('Modulio kortelėje','Module settings','W karcie modułu'),
    'Установочные размеры': ('Montavimo matmenys','Installation dimensions','Wymiary montażowe'),
    'Низ от пола': ('Nuo grindų','Bottom above floor','Dół od podłogi'),
    'Нижний ряд и пеналы': ('Apatinės ir aukštos spintelės','Base and tall units','Szafki dolne i wysokie'),
    'Верхний ряд и пеналы': ('Pakabinamos ir aukštos spintelės','Wall and tall units','Szafki wiszące i wysokie'),
    'Выставьте шкафы в ряд': ('Išrikiuokite spintas','Align the cabinets','Ustaw szafy w rzędzie'),
    'Материалы и фурнитура': ('Medžiagos ir furnitūra','Materials and fittings','Materiały i okucia'),
    'Основная фурнитура': ('Pagrindinė furnitūra','Key fittings','Główne okucia'),
    'Стоимость и подписи': ('Kaina ir parašai','Price and signatures','Cena i podpisy'),
    'Комплектация и стоимость заказа': ('Komplektacija ir užsakymo kaina','Contents and order price','Wyposażenie i cena zamówienia'),
    'Фурнитура к закупке': ('Perkama furnitūra','Fittings to purchase','Okucia do zakupu'),
    'Фурнитура по фасовкам': ('Furnitūra pakuotėmis','Fittings in full packs','Okucia w pełnych opakowaniach'),
    'Фурнитура с учётом фасовок': ('Furnitūra pilnomis pakuotėmis','Fittings in full packs','Okucia w pełnych opakowaniach'),
    'Комплектация по модулям': ('Komplektacija pagal modulius','Contents by module','Wyposażenie według modułów'),
    'Образцы материалов': ('Medžiagų pavyzdžiai','Material samples','Próbki materiałów'),
    'Материалы и сумма закупки': ('Medžiagos ir pirkimo suma','Materials and purchase total','Materiały i suma zakupów'),
    'Итого за материалы и фурнитуру': ('Iš viso už medžiagas ir furnitūrą','Total for materials and fittings','Razem za materiały i okucia'),
    'Фасовка': ('Pakuotė','Pack','Opakowanie'),
    'Сверить фасовку': ('Tikrinti pakuotę','Check pack size','Sprawdź opakowanie'),
}


def extend(data, language):
    column=COLUMNS[language]
    for key, translations in TERMS.items():
        data['messages'].setdefault(key,translations[column])
    return data
