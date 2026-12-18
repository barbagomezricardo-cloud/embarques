#!/usr/bin/env bash
# =====================================================================
#  🦺 CENTRO DE MANDO EHS 19H · instalador (Cloud Shell de Firebase)
#  Se pega en Cloud Shell (consola de Firebase → ícono >_ ):
#
#    curl -sL https://raw.githubusercontent.com/barbagomezricardo-cloud/embarques/ehs-19h/ehs/instalar.sh | RAMA=ehs-19h bash
#
#  Hace 4 cosas (se puede volver a correr sin dañar nada):
#   1. Actualiza la función embAdmin para que el master pueda dar el
#      permiso «Centro de Mando EHS» (master · super-usuario · usuario).
#   2. Agrega a las reglas el nodo /ehs (con respaldo de tus reglas):
#      solo entra quien tenga permiso EHS, con licencia vigente; los
#      sellos de asistencia solo se pueden AGREGAR (nunca cambiar ni
#      borrar) y una lista sellada solo la reabre el master.
#   3. Enciende el interruptor licencia/apps/ehs (si no existe).
#   4. Pone a tus usuarios master en la lista de acceso de EHS.
#  No toca ningún otro dato ni otra app.
# =====================================================================
set -uo pipefail
PROY="embarques-mascotas"
DB="https://embarques-mascotas-default-rtdb.firebaseio.com"
RAMA="${RAMA:-main}"
RAW="https://raw.githubusercontent.com/barbagomezricardo-cloud/embarques/${RAMA}"
ok(){ printf '\n\033[1;32m✓ %s\033[0m\n' "$*"; }
paso(){ printf '\n\033[1;31m▶ %s\033[0m\n' "$*"; }
aviso(){ printf '\033[1;33m! %s\033[0m\n' "$*"; }

TOKEN="$(gcloud auth print-access-token 2>/dev/null)"
[ -z "$TOKEN" ] && { echo "No hay sesión de Google en Cloud Shell. Ejecuta: gcloud auth login"; exit 1; }
gcloud config set project "$PROY" >/dev/null 2>&1

paso "1/4 Función embAdmin con el permiso EHS"
CARP=""; for f in $(find "$HOME" -maxdepth 4 -name index.js -path '*functions*' -not -path '*/node_modules/*' 2>/dev/null); do grep -q "require('./acceso')" "$f" && { CARP="$(dirname "$f")"; break; }; done
if [ -z "$CARP" ]; then aviso "No encontré tu carpeta de funciones (la que usa acceso.js). Sigo con lo demás; mándame este mensaje."; else
  cp "$CARP/acceso.js" "$CARP/acceso.js.antes-ehs-$(date +%Y%m%d%H%M%S)" 2>/dev/null
  curl -sfL "$RAW/acceso/funciones/acceso.js" -o "$CARP/acceso.js" || { echo "No pude descargar acceso.js"; exit 1; }
  grep -q "ROLES_EHS" "$CARP/acceso.js" || { echo "El acceso.js descargado no trae EHS (¿rama correcta?)."; exit 1; }
  (cd "$CARP/.." && firebase deploy --only functions:embAdmin --force) && ok "embAdmin actualizada" || { aviso "El despliegue falló. Mándame el error."; exit 1; }
fi

paso "2/4 Reglas de la base para /ehs"
curl -s "$DB/.settings/rules.json?access_token=$TOKEN" -o /tmp/ehs_rules_actual.json
python3 -c 'import json;json.load(open("/tmp/ehs_rules_actual.json"))["rules"]' 2>/dev/null || { aviso "No pude leer tus reglas actuales (¿tienen comentarios?). No toqué nada."; exit 1; }
RESP="$HOME/reglas-respaldo-ehs-$(date +%Y%m%d-%H%M%S).json"; cp /tmp/ehs_rules_actual.json "$RESP"
python3 - <<'PY' || exit 1
import json
d=json.load(open('/tmp/ehs_rules_actual.json')); R=d['rules']
LIC="root.child('licencia/activa').val() === true && now < root.child('licencia/hasta').val()"
A="root.child('acceso/usuarios/' + auth.uid)"
U="auth != null && "+A+".child('activo').val() === true"
MST="("+A+".child('master').val() === true || "+A+".child('prog').val() === 'master' || "+A+".child('ehs').val() === 'master')"
EH=LIC+" && "+U+" && ("+MST+" || "+A+".child('ehs').val() === 'su' || "+A+".child('ehs').val() === 'usuario')"
EM=LIC+" && "+U+" && "+MST
ESU=LIC+" && "+U+" && ("+MST+" || "+A+".child('ehs').val() === 'su')"
R['ehs']={
 "d": {".read": EH,
   "$col": {"$k": {".write": EH}},
   "ses": {"$k": {".write": EH+" && (!data.exists() || data.child('e').val() !== 'cerrada' || ("+EM+") || (newData.child('e').val() === 'cerrada' && newData.child('h').val() === data.child('h').val()))"}},
   "sellos": {"$k": {".write": EH+" && !data.exists() && newData.exists()"}},
   "meta": {".write": ESU},
   "ver": {".write": EH},
   "folios": {"$t": {".write": EH+" && newData.isNumber() && newData.val() === (data.exists() ? data.val() : 0) + 1"}}},
 "log": {".read": EH, "$k": {".write": EH+" && !data.exists()"}},
 "f": {".read": EH,
   "meta": {"$id": {".write": EH+" && !data.exists()"}},
   "data": {"$id": {"$i": {".write": EH+" && !data.exists()"}}}}}
json.dump(d,open('/tmp/ehs_rules_nuevas.json','w'),indent=2,ensure_ascii=False)
PY
C=$(curl -s -o /tmp/ehs_put.json -w '%{http_code}' -X PUT --data-binary @/tmp/ehs_rules_nuevas.json "$DB/.settings/rules.json?access_token=$TOKEN")
if [ "$C" = "200" ]; then ok "Reglas publicadas (respaldo: $RESP)"; else aviso "No se publicaron (código $C)"; cat /tmp/ehs_put.json; exit 1; fi

paso "3/4 Interruptor de licencia licencia/apps/ehs"
ACT=$(curl -s "$DB/licencia/apps/ehs.json?access_token=$TOKEN")
if [ "$ACT" = "null" ] || [ -z "$ACT" ]; then curl -s -X PUT -d 'true' "$DB/licencia/apps/ehs.json?access_token=$TOKEN" >/dev/null && ok "Encendido (lo apagas desde tu Panel de Licencia)"; else ok "Ya existía: $ACT (no lo cambié)"; fi

paso "4/4 Tus usuarios master en la lista de EHS"
curl -s "$DB/acceso/usuarios.json?access_token=$TOKEN" -o /tmp/ehs_us.json
python3 - "$DB" "$TOKEN" <<'PY'
import json,sys,urllib.request
db,tok=sys.argv[1],sys.argv[2]
us=json.load(open('/tmp/ehs_us.json')) or {}
n=0
for uid,p in us.items():
  if not isinstance(p,dict) or p.get('activo') is False or not p.get('key'): continue
  if p.get('master') is True or p.get('prog')=='master' or p.get('ehs'):
    r=urllib.request.Request(f"{db}/acceso/directorio/{p['key']}/a/ehs.json?access_token={tok}",data=b'true',method='PUT'); urllib.request.urlopen(r).read(); n+=1
print(f"  {n} usuario(s) ya aparecen en la lista de entrada de EHS")
PY
ok "Listo. Ahora publica la app (fusiona la rama ehs-19h) y entra a: https://barbagomezricardo-cloud.github.io/embarques/ehs.html"
echo "  Para dar acceso a otras personas: Programador → ⚙ Configuración → Área master → usuarios → «🦺 Centro de Mando EHS»."
