#!/usr/bin/env bash
# End-to-end smoke test against a running API (seeded DB).
# Usage: API=http://localhost:3000/api/v1 ./scripts/smoke-test.sh
set -euo pipefail
API="${API:-http://localhost:3000/api/v1}"
PASS=0; FAIL=0
TO=$(date -u +%F); FROM=$(date -u -d "29 days ago" +%F 2>/dev/null || date -u -v-29d +%F)

login() {
  curl -s -X POST "$API/auth/login" -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"${2:-Admin@123}\"}" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).accessToken||""))'
}
json() { node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{const o=JSON.parse(s);console.log($1)})"; }
expect() { # name expected_status curl-args...
  local name="$1" want="$2"; shift 2
  local got; got=$(curl -s -o /tmp/smoke.out -w '%{http_code}' "$@")
  if [[ "$got" == "$want" ]]; then PASS=$((PASS+1)); printf '  \e[32m✓\e[0m %-55s %s\n' "$name" "$got";
  else FAIL=$((FAIL+1)); printf '  \e[31m✗\e[0m %-55s got %s want %s: %s\n' "$name" "$got" "$want" "$(head -c 200 /tmp/smoke.out)"; fi
}

T1=$(login admin@citycare.com); T2=$(login admin@sunrise.com)
A1=(-H "Authorization: Bearer $T1"); A2=(-H "Authorization: Bearer $T2")
H2_APPT=$(curl -s "$API/appointments?limit=1" "${A2[@]}" | json 'o.data[0].id')
H2_REPORT=$(curl -s "$API/dashboard/patient-reports?limit=1" "${A2[@]}" | json 'o.data[0].id')

echo "Auth"
expect "login with wrong password"                401 -X POST "$API/auth/login" -H 'Content-Type: application/json' -d '{"email":"admin@citycare.com","password":"wrong-pass"}'
expect "login with invalid email"                 400 -X POST "$API/auth/login" -H 'Content-Type: application/json' -d '{"email":"nope","password":"Admin@123"}'
expect "dashboard without token"                  401 "$API/dashboard/summary"
expect "dashboard with garbage token"             401 "$API/dashboard/summary" -H 'Authorization: Bearer abc.def.ghi'

echo "Endpoints"
for p in dashboard/summary dashboard/patient-stats dashboard/gender-split dashboard/top-departments dashboard/topdepartments \
         dashboard/appointment-requests dashboard/patient-reports dashboard/patient-records appointments doctors; do
  expect "GET /$p" 200 "$API/$p?from=$FROM&to=$TO" "${A1[@]}"
done 2>/dev/null
expect "GET /auth/me" 200 "$API/auth/me" "${A1[@]}"

echo "Isolation (hospital 1 admin probing hospital 2 data)"
expect "read H2 appointment #$H2_APPT by id"          404 "$API/appointments/$H2_APPT" "${A1[@]}"
expect "H2 admin reads own appointment #$H2_APPT"      200 "$API/appointments/$H2_APPT" "${A2[@]}"
expect "approve H2 appointment #$H2_APPT"              404 -X PATCH "$API/appointments/$H2_APPT/status" "${A1[@]}" -H 'Content-Type: application/json' -d '{"status":"SCHEDULED"}'
expect "download H2 report #$H2_REPORT"                404 "$API/reports/$H2_REPORT/download" "${A1[@]}"
expect "inject ?hospitalId=2"                          400 "$API/dashboard/summary?hospitalId=2" "${A1[@]}"
expect "inject ?hospitalId=2 on appointments"          400 "$API/appointments?hospitalId=2" "${A1[@]}"
S1=$(curl -s "$API/dashboard/summary?from=$FROM&to=$TO" "${A1[@]}" | json 'o.appointments.value')
S2=$(curl -s "$API/dashboard/summary?from=$FROM&to=$TO" "${A2[@]}" | json 'o.appointments.value')
if [[ "$S1" != "$S2" ]]; then PASS=$((PASS+1)); echo -e "  \e[32m✓\e[0m summaries differ per hospital ($S1 vs $S2)"; else FAIL=$((FAIL+1)); echo "  ✗ summaries identical"; fi

echo "Validation"
expect "from=2026-02-30 (not a real date)"       400 "$API/dashboard/summary?from=2026-02-30" "${A1[@]}"
expect "from=29-11-2026 (wrong format)"          400 "$API/dashboard/summary?from=29-11-2026" "${A1[@]}"
expect "from after to"                           400 "$API/dashboard/summary?from=2026-11-20&to=2026-11-01" "${A1[@]}"
expect "range > 366 days"                        400 "$API/dashboard/summary?from=2024-01-01&to=2026-01-01" "${A1[@]}"
expect "page=0"                                  400 "$API/appointments?page=0" "${A1[@]}"
expect "page=abc"                                400 "$API/appointments?page=abc" "${A1[@]}"
expect "limit=500"                               400 "$API/appointments?limit=500" "${A1[@]}"
expect "status=FOO"                              400 "$API/appointments?status=FOO" "${A1[@]}"
expect "appointment id not a number"             400 "$API/appointments/abc" "${A1[@]}"
expect "bad status decision"                     400 -X PATCH "$API/appointments/1/status" "${A1[@]}" -H 'Content-Type: application/json' -d '{"status":"COMPLETED"}'

echo "Ops"
expect "health"                                  200 "$API/health"
expect "swagger json"                            200 "${API%/api/v1}/api/docs-json"

echo; echo "Passed: $PASS  Failed: $FAIL"; [[ $FAIL -eq 0 ]]
