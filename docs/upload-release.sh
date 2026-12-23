#!/bin/bash
# 上传 macOS 安装包到 GitHub Release（按 latest-mac.yml 的连字符资产名上传）
# 用法：先设置环境变量 GITHUB_PERSONAL_ACCESS_TOKEN，再执行 bash docs/upload-release.sh <version> <release-notes.md> [artifact-dir]
# token 需要 Contents: Read and write 权限（fine-grained）或 repo 权限（classic）
set -euo pipefail

VERSION="${1:?usage: upload-release.sh <version> <release-notes.md> [artifact-dir]}"
NOTES="${2:?missing release notes file}"
# 版本号不带 v 前缀，和 package.json 保持一致；传错时在这里就报错，避免建出错误的 Release
[[ "${VERSION}" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid version '${VERSION}' (expected like 1.0.3, without the leading v)"; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-${ROOT}/.env.production}"
[ -f "${ENV_FILE}" ] || { echo "env file not found: ${ENV_FILE}"; exit 1; }
set -a
. "${ENV_FILE}"
set +a
PROVIDER="${VITE_UPDATE_PROVIDER:-github}"
[ "${PROVIDER}" = "github" ] || { echo "upload-release.sh only supports github provider (got: ${PROVIDER})"; exit 1; }
REPO_URL="${VITE_UPDATE_URL:?missing VITE_UPDATE_URL in env}"
REPO_URL="${REPO_URL%.git}"
REPO_URL="${REPO_URL%/}"
if [[ "${REPO_URL}" =~ ^https?://[^/]+/([^/]+)/([^/]+)$ ]]; then
  OWNER="${BASH_REMATCH[1]}"
  REPO="${BASH_REMATCH[2]}"
else
  echo "invalid VITE_UPDATE_URL for github provider: ${REPO_URL} (expected https://<host>/<owner>/<repo>)"
  exit 1
fi
API="${VITE_UPDATE_API_URL:?missing VITE_UPDATE_API_URL in env}/repos/${OWNER}/${REPO}"
UPLOAD_API="${VITE_UPDATE_UPLOAD_URL:?missing VITE_UPDATE_UPLOAD_URL in env}/repos/${OWNER}/${REPO}"
DIR="${3:-${ROOT}/release/${VERSION}/mac}"
TAG="v${VERSION}"
TOKEN="${GITHUB_PERSONAL_ACCESS_TOKEN:?missing GITHUB_PERSONAL_ACCESS_TOKEN}"

[ -f "${NOTES}" ] || { echo "notes file not found: ${NOTES}"; exit 1; }
[ -f "${DIR}/latest-mac.yml" ] || { echo "latest-mac.yml not found in ${DIR}"; exit 1; }

TMP="$(mktemp -d)"
trap 'rm -rf "${TMP}"' EXIT
# 通过临时 header 文件传 token，避免出现在进程命令行里
AUTH_HEADER_FILE="${TMP}/auth.header"
printf 'Authorization: Bearer %s\n' "${TOKEN}" > "${AUTH_HEADER_FILE}"
chmod 600 "${AUTH_HEADER_FILE}"

echo "[$(date +%T)] create release ${TAG}"
PAYLOAD="$(node -e 'const fs=require("fs");const v=process.argv[1];const b=fs.readFileSync(process.argv[2],"utf8");process.stdout.write(JSON.stringify({tag_name:"v"+v,name:"v"+v,target_commitish:"main",body:b,draft:false,prerelease:false}))' "${VERSION}" "${NOTES}")"
CODE="$(curl -sS -X POST "${API}/releases" \
  -H "@${AUTH_HEADER_FILE}" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" \
  -d "${PAYLOAD}" -o "${TMP}/release.json" -w "%{http_code}")"

if [ "${CODE}" = "201" ]; then
  echo "[$(date +%T)] release created"
elif [ "${CODE}" = "422" ]; then
  echo "[$(date +%T)] release ${TAG} already exists, reusing"
  curl -sS -H "@${AUTH_HEADER_FILE}" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" \
    "${API}/releases/tags/${TAG}" -o "${TMP}/release.json"
else
  echo "create release failed http=${CODE}"
  cat "${TMP}/release.json"
  [ "${CODE}" = "403" ] && echo "hint: token 需要 Contents: Read and write 权限"
  exit 1
fi

RELEASE_ID="$(node -e 'const j=require(process.argv[1]);if(!j.id){console.error(JSON.stringify(j));process.exit(1)};process.stdout.write(String(j.id))' "${TMP}/release.json")"
echo "[$(date +%T)] release id=${RELEASE_ID}"

upload() {
  local file="$1" name="$2"
  # 每次上传前重新拉取资产列表：已完成则跳过，残留的未完成资产先删掉再重传
  curl -sS -H "@${AUTH_HEADER_FILE}" -H "Accept: application/vnd.github+json" "${API}/releases/${RELEASE_ID}/assets?per_page=100" -o "${TMP}/assets.json"
  local existing
  existing="$(node -e 'const list=require(process.argv[1]);const a=list.find(a=>a.name===process.argv[2]);if(a)console.log(a.state==="uploaded"?"uploaded":String(a.id))' "${TMP}/assets.json" "${name}")"
  if [ "${existing}" = "uploaded" ]; then
    echo "[$(date +%T)] skip existing ${name}"
    return
  fi
  if [ -n "${existing}" ]; then
    echo "[$(date +%T)] delete incomplete ${name} (id=${existing})"
    curl -sS -X DELETE -H "@${AUTH_HEADER_FILE}" -H "Accept: application/vnd.github+json" \
      "${API}/releases/${RELEASE_ID}/assets/${existing}" -o /dev/null
  fi
  echo "[$(date +%T)] upload ${name} ($(stat -f%z "${file}") bytes)"
  local code
  code="$(curl -sS --retry 3 --retry-delay 3 -X POST "${UPLOAD_API}/releases/${RELEASE_ID}/assets?name=${name}" \
    -H "@${AUTH_HEADER_FILE}" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" \
    -H "Content-Type: application/octet-stream" \
    --data-binary @"${file}" -o "${TMP}/asset.json" -w "%{http_code}")"
  if [ "${code}" = "422" ] && grep -q "already_exists" "${TMP}/asset.json"; then
    echo "  already exists, skip"
    return
  fi
  if [ "${code}" != "201" ]; then
    echo "upload failed http=${code}"
    cat "${TMP}/asset.json"
    exit 1
  fi
  node -e 'const j=require(process.argv[1]);console.log("  ok state="+j.state+" size="+j.size)' "${TMP}/asset.json"
}

# latest-mac.yml 最后上传，避免更新检查拿到清单时安装包还没传完
shopt -s nullglob
for f in "${DIR}"/*-Mac-"${VERSION}"-*.zip \
         "${DIR}"/*-Mac-"${VERSION}"-*.zip.blockmap \
         "${DIR}"/*-Mac-"${VERSION}"-*.dmg \
         "${DIR}"/*-Mac-"${VERSION}"-*.dmg.blockmap; do
  name="$(basename "${f}" | tr ' ' '-')"
  upload "${f}" "${name}"
done
upload "${DIR}/latest-mac.yml" "latest-mac.yml"

echo "[$(date +%T)] verify assets"
curl -sS -H "@${AUTH_HEADER_FILE}" -H "Accept: application/vnd.github+json" "${API}/releases/${RELEASE_ID}/assets?per_page=100" -o "${TMP}/assets.json"
node -e 'for(const a of require(process.argv[1])) console.log(a.name, a.size, a.state)' "${TMP}/assets.json"
echo "[$(date +%T)] done ${TAG}"
