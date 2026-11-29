#!/bin/bash
# Runs on the NCP Web/WAS VM through mormi-deploy-agent (see Mormi-INFRA/deploy).
# The agent has already pulled IMAGE_URI and written MORMI_ENV_FILE from the deploy bucket.
# Replaces the Next.js container, then makes sure Nginx (the only host port, 80) is serving it.
set -euo pipefail

: "${IMAGE_URI:?}" "${MORMI_ENV_FILE:?}"
CONTAINER=mormi-web
NETWORK=mormi-services
NGINX_CONTAINER=mormi-nginx
NGINX_IMAGE=nginx:1.29-alpine
# Installed by the Web VM init script from Mormi-INFRA/deploy/web/nginx.conf.
NGINX_CONF=/etc/mormi-nginx/default.conf
CURL_IMAGE=curlimages/curl:8.10.1

if [ "${DEPLOY_ACTION:-deploy}" != deploy ]; then
  echo "unsupported action: ${DEPLOY_ACTION}"
  exit 1
fi

env_value() {
  awk -F= -v key="$1" '$1 == key {sub(/^[^=]*=/, ""); print; exit}' "${MORMI_ENV_FILE}"
}

# Check settings before touching the running container.
if [ -z "$(env_value BACKEND_ORIGIN)" ]; then
  echo "BACKEND_ORIGIN is not set in the env file (expected http://mormi-backend:8080)"
  exit 1
fi
if [ ! -f "${NGINX_CONF}" ]; then
  echo "${NGINX_CONF} is missing; it is installed by the Web VM init script"
  exit 1
fi
# Production dialogue goes through Spring BE, so the FE should not hold AI addresses or keys.
for key in MORMI_AI_BASE_URL AI_ORIGIN MORMI_AI_SERVICE_KEY MORMI_DIALOGUE_SERVICE_KEY ANTHROPIC_API_KEY; do
  if [ -n "$(env_value "${key}")" ]; then
    echo "warning: ${key} is set; production FE should not need it"
  fi
done

docker network create "${NETWORK}" >/dev/null 2>&1 || true
previous_image="$(docker inspect --format '{{.Config.Image}}' "${CONTAINER}" 2>/dev/null || true)"

start_container() {
  docker rm -f "${CONTAINER}" >/dev/null 2>&1 || true
  docker run -d \
    --name "${CONTAINER}" \
    --restart unless-stopped \
    --network "${NETWORK}" \
    --env-file "${MORMI_ENV_FILE}" \
    --log-opt max-size=10m \
    --log-opt max-file=5 \
    "$1" >/dev/null
}

wait_healthy() {
  for _ in $(seq 1 30); do
    if docker run --rm --network "container:${CONTAINER}" "${CURL_IMAGE}" \
      -fsS -o /dev/null --max-time 5 http://localhost:3000/ 2>/dev/null; then
      return 0
    fi
    # --restart keeps a crashing container listed, so treat repeated restarts as failure.
    if ! docker ps --format '{{.Names}}' | grep -qx "${CONTAINER}" \
      || [ "$(docker inspect --format '{{.RestartCount}}' "${CONTAINER}" 2>/dev/null || echo 0)" -ge 2 ]; then
      return 1
    fi
    sleep 2
  done
  return 1
}

echo "starting ${IMAGE_URI}"
start_container "${IMAGE_URI}"
if ! wait_healthy; then
  echo "new container did not become healthy"
  docker logs --tail=80 "${CONTAINER}" 2>&1 || true
  if [ -n "${previous_image}" ] && [ "${previous_image}" != "${IMAGE_URI}" ]; then
    echo "rolling back to ${previous_image}"
    start_container "${previous_image}"
    wait_healthy && echo "rollback healthy" || echo "rollback also unhealthy"
  fi
  exit 1
fi
echo "web is healthy"

# Nginx resolves mormi-web on each request, so it keeps working across web container swaps.
if ! docker inspect "${NGINX_CONTAINER}" >/dev/null 2>&1; then
  echo "starting ${NGINX_CONTAINER}"
  docker pull --quiet "${NGINX_IMAGE}" >/dev/null
  docker run -d \
    --name "${NGINX_CONTAINER}" \
    --restart unless-stopped \
    --network "${NETWORK}" \
    -p 80:80 \
    -v "${NGINX_CONF}:/etc/nginx/conf.d/default.conf:ro" \
    --log-opt max-size=10m \
    --log-opt max-file=5 \
    "${NGINX_IMAGE}" >/dev/null
elif [ "$(docker inspect --format '{{.State.Running}}' "${NGINX_CONTAINER}")" != true ]; then
  echo "starting stopped ${NGINX_CONTAINER}"
  docker start "${NGINX_CONTAINER}" >/dev/null
fi

# Check the same path the ALB uses: Nginx on host port 80 serving an HTTPS request.
for _ in $(seq 1 15); do
  if curl -fsS -o /dev/null --max-time 5 \
    -H 'Host: iamsam.kr' -H 'X-Forwarded-Proto: https' http://localhost/ 2>/dev/null; then
    echo "nginx serves the web container on port 80"
    docker image prune -af >/dev/null 2>&1 || true
    df -h / | tail -1
    exit 0
  fi
  sleep 2
done
echo "nginx is not serving the web container on port 80"
docker logs --tail=40 "${NGINX_CONTAINER}" 2>&1 || true
exit 1
