# Steam Signals — Data Mining portfolio

**[RU]** Небольшой интерактивный сайт об анализе приложений Steam: отзывы, жанры, категории, цены и проверка регрессионных моделей. Автор: **Софья Горюнова**. Сайт работает как обычная статическая страница; для просмотра не нужны Python, база данных или ключи доступа.

**[EN]** An interactive Steam data mining case study. It presents review coverage, genre and price patterns, and the limitations of out-of-time sentiment prediction. The visualizations are based on precomputed, aggregated data.

## Быстрый деплой на GitHub Pages

1. **Распакуйте ZIP.** В GitHub нужно загрузить *содержимое* папки `steam-insights-portfolio`, сохранив структуру каталогов. Загрузка самого ZIP как одного файла не создаст сайт.
2. Создайте на GitHub **публичный** репозиторий, например `steam-signals`. Загрузите файлы из распакованной папки в корень репозитория и сделайте commit. Папка `docs` должна лежать в корне, рядом с `README.md`.
3. Откройте **Settings → Pages → Build and deployment**. Выберите **Deploy from a branch**, ветку **main** и папку **/docs**, затем **Save**.
4. Когда GitHub завершит публикацию, сайт будет доступен по адресу `https://USERNAME.github.io/steam-signals/`. Точная ссылка появится там же, в **Settings → Pages**. Её можно добавить в резюме.

Инструкция GitHub: [настройка источника публикации](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Для такого сайта GitHub Pages проще Streamlit: графики уже рассчитаны, Python на сервере не нужен.

## Состав проекта

| Файл | Назначение |
| --- | --- |
| `docs/index.html`, `docs/styles.css`, `docs/app.js` | Страница, адаптивный дизайн и управление фильтрами |
| `docs/data/dashboard.js` | Небольшие предварительно рассчитанные данные для сайта; не содержит сырых отзывов |
| `docs/data/dashboard.json` | Те же агрегаты в читаемом JSON |
| `notebooks/01_data_understanding.ipynb` | Первичное исследование источника (исторический ноутбук) |
| `notebooks/02_data_preparation.ipynb` | Загрузка шести нужных CSV, очистка и сборка таблиц |
| `notebooks/03_modeling.ipynb` | Разделение по году выпуска, обучение и сравнение моделей |
| `notebooks/legacy/DataMininngAssignment3.ipynb` | Дублирующая версия подготовки данных, сохранена для полноты проекта |
| `scripts/build_dashboard_data.py` | Пересчёт агрегатов для сайта после обновления ноутбуков |
| `results/model_results.csv` | Сохранённые метрики последнего полного запуска |

Сырые данные и большие таблицы CSV не включены в репозиторий. Исходные шесть CSV автоматически загружаются из [Steam Dataset 2025 на Kaggle](https://www.kaggle.com/datasets/crainbramp/steam-dataset-2025-multi-modal-gaming-analytics) при выполнении ноутбука подготовки. Для сайта достаточно уже вложенного файла `docs/data/dashboard.js`.

## Повторить расчёт

1. Установите зависимости: `python -m pip install -r requirements.txt`. Запустите Jupyter или Colab с текущей директорией в корне проекта.
2. Выполните **`notebooks/02_data_preparation.ipynb`** сверху вниз. Он загрузит приложения, отзывы, жанры и категории (около 0,87 ГБ входных CSV), затем создаст `games_prepared_full.csv`, `games_prepared_analysis.csv` и `games_prepared_model.csv` в текущей рабочей директории.
3. Выполните **`notebooks/03_modeling.ipynb`** в той же директории. Он прочитает `games_prepared_model.csv` и создаст `model_results.csv`. Если используете новую сессию Colab, перенесите этот CSV в `/content`.
4. В корне проекта выполните `python scripts/build_dashboard_data.py`. Полученные `docs/data/dashboard.js` и `docs/data/dashboard.json` нужно добавить в commit, чтобы GitHub Pages показал новые результаты.
5. Локально сайт откроется после `python -m http.server 8000 -d docs` по адресу `http://localhost:8000`.

`01_data_understanding.ipynb` хранит исходную исследовательскую работу с путями к прежнему окружению Kaggle; для пересчёта сайта он не требуется. Повторно запускать копию из `notebooks/legacy` тоже не нужно.

## Метод и результаты

- Аналитическая единица: приложение Steam. Очищено **239 657** приложений; у **117 311** есть отзывы. Всего в подготовленной таблице **1 048 148** отзывов.
- Сегменты сравниваются по **медиане доли положительных отзывов** среди приложений с минимум 20 или 100 отзывами. У одного приложения может быть несколько жанров и категорий.
- На странице цены сравниваются только для **платных приложений с валютой USD**. Значения цены основаны на поле текущей цены из снимка данных, а не на цене в момент выхода.
- Для регрессии: train **1997–2023** (88 155 приложений), test **2024–2025** (28 671), ещё **485** без года исключены. Заполнение пропусков обучается только на train.
- Gradient Boosting: **MAE 0,291; R² 0,040**. Базовый прогноз средним: **MAE 0,303; R² −0,003**. Прогноз пока слабый: сайт не предлагает по этой модели оценивать будущую выручку.
- В выборке с отзывами у всех приложений записана поддержка трёх платформ. По этим данным сравнение эффекта поддержки ОС невозможно.

Дата выпуска не равна дате отзыва, и снимок цены может относиться к другому времени. Исторический срез проверяет переносимость модели на более новые выпуски, но не делает её строгим прогнозом на момент релиза. В наборе нет продаж, расходов или прибыли.

Источник: [Steam Dataset 2025 — crainbramp на Kaggle](https://www.kaggle.com/datasets/crainbramp/steam-dataset-2025-multi-modal-gaming-analytics). Публикуемый сайт содержит только агрегаты.
