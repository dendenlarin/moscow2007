Картографические данные «Садовое • Москва ’09»

Координаты в метрах. Ортографическая проекция WGS84 с центром 55,75° с. ш.
37,62° в. д. X на восток, Z на юг. Изменения для игры включают проекцию,
обрезку, отбор объектов, поправки к геометрии, присвоение профилей и сжатие.

Архивная основа карты — roads.bin, sources.bin, archive/, terrain.bin, border.bin.
Упрощённое покрытие для дальнего плана — distant-ground.bin, силуэты
архивных контуров с игровыми поправками — distant-archive.bin.
© Участники OpenStreetMap. Планета от 30 декабря 2009 г., planet-091230.
Источники и условия использования
https://planet.openstreetmap.org/cc-by-sa/
https://www.openstreetmap.org/copyright
Эти данные и изменения к ним доступны на условиях CC BY-SA 2.0
https://creativecommons.org/licenses/by-sa/2.0/

Дополнительные контуры, признаки и проекты домов, положения входов и адреса
хранятся в infill/, housing/, addresses.bin и house-sources.bin.
Для части исходных контуров этажность в housing/, addresses.bin и на дальнем
плане уточнена по OpenStreetMap на 31.12.2012. Номера и версии объектов
в репозитории в scripts/levels-2012.csv. © Участники OpenStreetMap, ODbL 1.0.
Дальние силуэты этих дополнений — distant-infill.bin. Территории
в grounds/ дополнены по срезу 2016 года возле жилых домов периода, в Лужниках
и в садах у Кремля. Планы 17 зданий Кремля входят в housing/, а также
в src/models/sights/cathedral-plans.json (план в метрах, идентификатор OpenStreetMap,
год среза и игровая высота). Знак минус у идентификатора обозначает отношение.
В Академическом районе использован подробный план на 26.12.2026 из выгрузки
Geofabrik. Улицы включены в roads.bin и sources.bin, трамвайные пути в archive/.
Дворовые проезды, дорожки и обстановка хранятся в grounds/. В access.bin
записаны связи дворовых проездов с улицами и остановки у домов.
Положение части деревьев, парковочных карманов и фонарей рассчитано.
Разновысотные секции — те же блоки
housing/, section-sources.bin, towers.bin и tower-sources.json. Планы отдельных
зданий со специальными моделями приведены в поле models файла catalog.json.
Исходные
и производные базы этих слоёв открыты на условиях ODbL 1.0.
© Участники OpenStreetMap, выгрузки Geofabrik на 01.01.2016 и 26.12.2026
https://download.geofabrik.de/russia/central-fed-district.html
© how-old-is-this.house, 2024. HOITH_database_231118.gpkg от 18.11.2023
https://kontikimaps.ru/how-old/cities250/datasets/
https://opendatacommons.org/licenses/odbl/1-0/
Сверка дат строительства по приложению 2 к постановлению правительства
Москвы от 29.12.2014 № 832-ПП. В подсказках указано происхождение сведений.
Точность реконструкции зависит от адреса. Современный контур не подтверждает
форму сооружения в 2009 году. Оценочные высоты, стилизация и ручные модели
могут отличаться от оригинала.

Карта высот — relief.bin, banks.bin. Основа © Y.-F. Ho и T. Hengl, 2025.
Global Ensemble Digital Terrain Model v1.2, GEDTM30, OpenTopography.
https://doi.org/10.5069/G9BV7DT1
https://creativecommons.org/licenses/by/4.0/
Форма склонов уточнена по Mapzen Terrain Tiles, Skadi.
SRTM data courtesy of the U.S. Geological Survey.
https://registry.opendata.aws/terrain-tiles/
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
Использована изменённая модель. Сетка пересчитана на шаг 32 м, высоты
EGM2008 сглажены, отфильтрованы и согласованы с дорогами. Уровни тоннелей,
мостов и водоёмов приблизительные. Берега и дороги © участники OpenStreetMap,
срез 2009 года. Комбинированный слой рельефа доступен на условиях CC BY-SA 2.0
с сохранением указания авторов GEDTM30 и лицензии исходной модели CC BY 4.0.

В серверной версии каталог файлов зон находится в map/catalog.json.
В автономной версии содержимое файлов встроено в window.__cityFiles
в кодировке base64. *.bin сжаты gzip. Формат и инструменты сборки описаны
в docs/DATA.md в исходном проекте. Карта предназначена для игры.

Профили набережных и ось движения теплоходов (src/world/channel.json)
созданы по срезу 30.12.2009, © участники OpenStreetMap, CC BY-SA 2.0.
Это игровые расчёты. Время рейсов, форма набережных и высоты мостов
приблизительны. Сведения о расчёте и источниках в docs/history.md.

Планы вокзалов (src/models/sights/station-plans.json) и линии платформ
(src/world/platforms.json) © участники OpenStreetMap. У каждого объекта
есть номер источника и год среза. Для 2009 г. применяется CC BY-SA 2.0,
для 2016 и 2026 гг. ODbL 1.0. У расчётной платформы ref равен нулю.
Детали выбора и обработки описаны в docs/history.md.
