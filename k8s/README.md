# Проверка в Kubernetes

Стенд рассчитан на одноузловой кластер Docker Desktop с контекстом `docker-desktop` и стандартным классом хранения. Понадобятся Bash, kubectl и OpenSSL. Запускайте команды из папки, где лежат каталоги `deploy` и `k8s`. Запускать Compose перед этим не требуется.

Для отдельного примера с Nginx выполните

```sh
kubectl --context docker-desktop apply -f k8s/nginx.yaml
kubectl --context docker-desktop -n lab4-nginx get deployments,pods
```

Для запуска микросервисов выберите кластер, в котором пространство lab4 свободно или уже принадлежит этой работе.

```sh
kubectl --context docker-desktop get nodes
bash k8s/start.sh
kubectl --context docker-desktop -n lab4 get pods
kubectl --context docker-desktop -n lab4 logs job/check
```

Сценарий создаёт Secret со случайными ключами, две ConfigMap из файлов deploy, хранилища и внутренние сервисы. После подготовки PostgreSQL, Redis и Kafka он запускает миграции, три API и задачу проверки. Признак успеха – PASS. Статус Completed ожидается у четырёх одноразовых задач. Повторный запуск с уже завершённой задачей check показывает журнал существующего теста.

Для просмотра журнала транзакций откройте отдельный терминал и выполните

```sh
kubectl --context docker-desktop -n lab4 port-forward service/transaction 19202:9002
```

Откройте [Swagger Transaction](http://127.0.0.1:19202/api/transaction/docs). Сочетание Ctrl+C останавливает перенаправление порта. Ресурсы остаются в кластере.
