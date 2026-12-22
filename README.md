# Transaction | Лабораторная работа № 4

В репозитории находится исходный код Transaction. Для проверки всей системы папка `deploy` запускает три готовых образа из Docker Hub, PostgreSQL, Redis и Kafka. Потребуются Docker Desktop в режиме Linux-контейнеров или Docker Engine с Docker Compose v2 и доступ в интернет. Устанавливать Node.js на компьютер не требуется.

## Запуск стенда

Скачайте архив проекта через Code → Download ZIP и распакуйте его. Откройте терминал в папке с этим README. Для отдельного архива стенда порядок тот же.

```sh
cd deploy
docker compose -f setup.yaml run --rm setup
docker compose up -d --wait --wait-timeout 180
docker compose run --rm check
```

Первая команда Docker создаёт локальный файл `deploy/.env` со случайными паролями и ключами JWT. Повторный запуск сохраняет его. На Intel и AMD используется тег `lab4-amd64`, на ARM64 – `lab4`. Сохраните файл вместе со стендом и не публикуйте его. В корне полного репозитория есть другой compose.yaml для разработки. Команды проверки выполняйте из `deploy`.

## Ожидаемые результаты

Проверка создаёт нового тестового пользователя, выполняет вход и пополняет счёт на 10 рублей. Попытка списать 20 рублей отклоняется. После каждой операции проверяется остаток в копейках. Успешный запуск завершается строкой `PASS`.

```text
Account OK: <UUID>
Auth OK
DEPOSIT COMPLETED  balance: 1000
WITHDRAWAL FAILED Недостаточно средств balance: 1000
PASS
```

Каждая проверка оставляет в локальной базе один новый профиль и две записи журнала. В [Swagger Transaction](http://127.0.0.1:19102/api/transaction/docs) откройте GET /api/transaction, нажмите Try it out, задайте take равным 2 и нажмите Execute. В двух последних записях видны статусы FAILED и COMPLETED. Для просмотра остатка используйте полученный UUID в [Swagger Account](http://127.0.0.1:19100/api/account/docs). Методы входа доступны в [Swagger Auth](http://127.0.0.1:19101/api/auth/docs).

## Состояние и остановка

Команда `docker compose ps -a` показывает состояние контейнеров. Для account-migration, transaction-migration и topics нормальный результат – Exited (0). Остальные шесть сервисов должны иметь статус healthy. Если запуск прервался, проверьте `docker compose logs --tail 30` и доступность портов 19100, 19101 и 19102.

Остановите стенд командой `docker compose down` из папки deploy. Данные в томах сохраняются. Для повторного запуска выполните `docker compose up -d --wait --wait-timeout 180`.

## Проверка исходного кода

[GitHub Actions](https://github.com/romankznv/Transaction/actions) запускает линтер, сборку и шесть модульных тестов Transaction. Для повторения этой проверки в корне полного репозитория на Node.js 24 выполните `npm ci`, `npm run lint`, `npm run build` и `npm test`. Проверка через Docker Compose дополнительно проверяет взаимодействие сервисов.
