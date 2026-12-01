# Эксплуатационная памятка

## Запуск

В practice-14 скопировать .env.example в .env, задать свой пароль БД.
Выполнить docker compose -p tip-kr5 up --build -d.
При первом запуске пустого volume автоматически исполняются sql/01_schema.sql
и sql/02_seed.sql. При повторном запуске существующие данные сохраняются.
Порт API — 5505, PostgreSQL на хосте — 55432, внутри сети — db:5432.

## Проверка состояния

docker compose -p tip-kr5 ps; npm.cmd run smoke.
GET http://127.0.0.1:5505/health/live — 200, status ok.
GET http://127.0.0.1:5505/health/ready — 200, status ready, version 1.0.0.
GET http://127.0.0.1:5505/api/health — data.status ok, uptime и memory.
Журнал: docker compose -p tip-kr5 logs --tail=30 api.
Сопоставить X-Request-Id ответа с requestId в JSON-журнале.

## Остановка

docker compose -p tip-kr5 down сохраняет volume.
docker compose -p tip-kr5 restart api перезапускает только приложение.
Не добавлять -v: это удалит учебные данные. SIGTERM завершает запросы
и закрывает pool; максимальное время остановки приложения — 10 секунд.

## Резервирование и восстановление

Пример для стандартного пользователя tip_app и базы tip_tasks:
docker compose -p tip-kr5 exec -T db pg_dump -U tip_app -d tip_tasks -Fc -f /tmp/tip.dump
docker compose -p tip-kr5 cp db:/tmp/tip.dump ./tip.dump
Хранить дамп отдельно от репозитория; он может содержать пользовательские данные.
Для восстановления сначала создать НОВУЮ базу:
docker compose -p tip-kr5 exec -T db createdb -U tip_app tip_restore
docker compose -p tip-kr5 cp ./tip.dump db:/tmp/restore.dump
docker compose -p tip-kr5 exec -T db pg_restore -U tip_app -d tip_restore /tmp/restore.dump
Проверить записи в tip_restore, только затем планировать переключение приложения.

## Диагностика

| Симптом                | Проверка                             | Действие                                           |
| ---------------------- | ------------------------------------ | -------------------------------------------------- |
| Порт занят             | Get-NetTCPConnection -LocalPort 5505 | Указать другой API_PORT и SMOKE_BASE_URL для smoke |
| Readiness 503          | compose ps и журнал db               | Исправить доступность БД, не удалять volume        |
| API не запускается     | журнал api и конфигурация            | Проверить имена переменных без вывода секретов     |
| JSON 413               | размер тела и JSON_BODY_LIMIT_BYTES  | Уменьшить запрос или осознанно изменить лимит      |
| Docker не отвечает     | Docker Desktop и свободное место     | Дождаться запуска движка, освободить место         |
| Таблица уже существует | назначение базы db:prepare           | Не повторять подготовку на существующей схеме      |

## Ограничения

Нет встроенной авторизации и TLS; использовать localhost. Восстановление
из резервной копии — отдельная операция, не выполняется автоматически.
Изменения SQL-файлов не мигрируют уже созданный volume.
