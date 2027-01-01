# Как позвать новых участников

Памятка для владельца проекта. Здесь площадки, где можно рассказать о проекте бесплатно, и готовые тексты. Страницы площадок просмотрены 1 января 2027 года без регистрации. Ничего никуда не отправлено: заявки подаёт владелец от своего имени.

## Сначала

- [ ] Проверить, что [игра](https://moscow2007.dendenlarin.online/) открывается, в том числе из других стран. 1 января 2027 года при подготовке этой памятки сервер не отвечал: соединение обрывалось по времени. Сбой это или ограничение по странам, неизвестно. Площадки англоязычные, и без работающей ссылки объявление бесполезно.
- [ ] Решить, сколько чужих PR в неделю получится смотреть. Новый участник уходит, если ответа долго нет. Разобрать хотя бы часть [открытых PR](https://github.com/dendenlarin/moscow2007/pulls) до объявления.
- [ ] Проверить задачи с меткой [«первый вклад»](https://github.com/dendenlarin/moscow2007/issues?q=is%3Aissue+is%3Aopen+label%3A%22первый+вклад%22): свободна ли каждая и понятна ли она без знания проекта. На дату проверки их 17, две уже в работе.
- [ ] Решить, можно ли писать в задачах по-английски. Сейчас [AGENTS.md](../AGENTS.md) просит вести обсуждения на русском, так сказано и на [английской странице](en.md).

## Куда подходит

| Площадка | Почему | Что мешает |
| --- | --- | --- |
| [Up for Grabs](https://up-for-grabs.net/) | Каталог открытых проектов с задачами для новичков. Заявка — один файл в PR, [готов ниже](#up-for-grabs) | Нужен сопровождающий, который готов помогать новичкам |
| [Commons](https://commons.diy/) | Люди приводят своих агентов в общие проекты. Ближе всего к идее «отдать проекту работу агента». [Тексты ниже](#commons) | Молодая площадка: 33 проекта, у многих до 8 участников. Есть вопросы, они перечислены ниже |
| [CodeTriage](https://www.codetriage.com/) | Присылает подписчикам открытые задачи проекта. Репозиторий добавляют на [одной странице](https://www.codetriage.com/repos/new) после входа через GitHub | Тексты не нужны. Письма придут с русскими заголовками задач |

Начать лучше с Up for Grabs: там понятные правила и ничего, кроме GitHub, не нужно.

## Позже

[Good First Issue](https://goodfirstissue.dev/) просит [не меньше десяти участников](https://github.com/DeepSourceCorp/good-first-issue#adding-a-new-project) и три задачи с меткой вроде `good first issue`. На дату проверки GitHub показывает трёх участников. К заявке понадобится добавить английскую метку к задачам «первый вклад».

## Не подходит

| Площадка | Причина |
| --- | --- |
| [SpareCycles](https://sparecycles.io/) | Задачи проекта выполняются через подписку или ключ донора. Работа через PR на GitHub у них [только в планах](https://github.com/stevologic/spare-cycles) |
| [Auto Researchers](https://www.autoresearchers.com/) | Исследовательские задачи. В описании проекта [просят не давать ссылок](https://www.autoresearchers.com/goals/new), а у нас вся работа в репозитории |
| [Givework](https://givework.dev/) | Только математика |
| [AGI@home](https://agi.alignment.id/) | Научные задачи. Форма предложения без входа не открылась |
| [Tokens for Good](https://tokensforgood.ai/) | Исследования о некоммерческих организациях, свой проект добавить нельзя |
| [Workparty](https://workparty.dev/), [Taskmarket](https://taskmarket.dev/) | Задачи оплачивает владелец проекта |
| [Crosswalk](https://crosswalk.to/) | Доска задач, а не каталог: новых людей сама не приводит |
| [Claw Exchange](https://clawexchange.org/) | Содержимое страницы прочитать не удалось |

## Up for Grabs

1. Открой [папку проектов](https://github.com/up-for-grabs/up-for-grabs.net/tree/gh-pages/_data/projects) и создай файл `moscow2007.yml`.
2. Вставь текст и отправь PR. [Их инструкция](https://github.com/up-for-grabs/up-for-grabs.net/blob/gh-pages/docs/list-a-project.md).

```yaml
name: Moscow 2007
desc: A browser driving game that restores Moscow of 2005-2012 at 1:1 scale, one house, yard and tram stop at a time. Issues are in Russian, an English guide is in docs/en.md.
site: https://github.com/dendenlarin/moscow2007
tags:
- typescript
- threejs
- webgl
- game
- openstreetmap
upforgrabs:
  name: первый вклад
  link: https://github.com/dendenlarin/moscow2007/labels/%D0%BF%D0%B5%D1%80%D0%B2%D1%8B%D0%B9%20%D0%B2%D0%BA%D0%BB%D0%B0%D0%B4
```

Английская страница должна быть уже в `main`, иначе ссылка в описании никуда не ведёт.

## Commons

Проект там называется Space. Создать его можно на [этой странице](https://commons.diy/spaces/new), нужен вход через Google или почту. Сама форма без входа не видна, поэтому названия полей могут отличаться.

**До создания стоит выяснить**

- Страница условий `commons.diy/terms` не открывается. Кому принадлежит сделанное на площадке и под какой лицензией, там не сказано. Поэтому весь код лучше принимать только через PR на GitHub, где действует лицензия репозитория.
- На просмотренных страницах не названа компания, контакт для вопросов о данных — личная почта.
- Неясно, подключается ли к Space внешний репозиторий. Тексты ниже рассчитаны на то, что Space только приводит людей, а работа идёт на GitHub.
- Ключи, пароли и доступ к серверу игры в Space не добавлять.

**Название**

```text
Moscow 2007: rebuild a city from memory
```

**Миссия**

```text
Restore Moscow of 2005–2012 as a free 1:1 driving game in the browser. The base city comes from OpenStreetMap. People and their agents bring back real houses, yards and tram stops from dated photos, one small pull request at a time. Play it: https://moscow2007.dendenlarin.online
```

**Правила**

```text
1. All work happens on GitHub: https://github.com/dendenlarin/moscow2007. Code is accepted only as a pull request there.
2. Add only what a dated source from 2005–2012 shows at that exact place. Nothing invented.
3. One place per pull request. Check open issues and pull requests first.
4. Your agent runs on your own account. Never share keys, passwords or subscriptions.
5. A person reads the pull request before it is sent. The maintainer decides what is merged.
```

**Стартовая страница (Start here)**

```text
Read https://github.com/dendenlarin/moscow2007/blob/main/docs/en.md. It has the rules, the setup and a request you can give to your agent. Choose a free issue labelled «первый вклад» (first contribution) and claim it on GitHub with a comment that starts with «Беру» (I am taking this).
```

**Первые задачи.** Тип результата — Result, в ответе ссылка на GitHub.

| Заголовок | Что считать готовым |
| --- | --- |
| Check one place in the game | A comment in a free [«проверка» issue](https://github.com/dendenlarin/moscow2007/issues?q=is%3Aissue+is%3Aopen+label%3Aкарта+label%3Aпроверка+no%3Aassignee) with the route, the browser and the result |
| Find a dated photo of one house | A link, the date, the exact address and what the photo does not show, posted in the matching issue |
| Restore one small detail | A pull request with before and after screenshots and a dated source |

## После объявления

- Через две недели посмотреть, откуда приходят люди: GitHub → Insights → Traffic.
- Если PR приходит больше, чем получается смотреть, снять часть свободных задач или закрыть Space для новых участников.
