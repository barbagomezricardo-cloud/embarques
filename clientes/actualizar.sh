#!/usr/bin/env bash
# =====================================================================
#  App Clientes 19 Hermanos — ACTUALIZAR el servidor (cliApi y cliEmbarque)
#  Se pega en Cloud Shell de Firebase:
#    curl -sL https://raw.githubusercontent.com/barbagomezricardo-cloud/embarques/main/clientes/actualizar.sh | bash
#  Solo cambia clientes.js y cli-core.js (guarda copia de los anteriores) y
#  vuelve a desplegar esas dos funciones. No toca datos, reglas, llave ni PIN.
#  Para regresar a la versión anterior:  ... | VOLVER=1 bash
# =====================================================================
set -uo pipefail
PROY="embarques-mascotas"; RAMA="${RAMA:-main}"
RAW="https://raw.githubusercontent.com/barbagomezricardo-cloud/embarques/${RAMA}/clientes/funciones"
CARP=""
for f in $(find "$HOME" -maxdepth 5 -name clientes.js -path '*functions*' -not -path '*/node_modules/*' 2>/dev/null); do
  if grep -q "exports.cliApi" "$f"; then CARP="$(dirname "$f")"; break; fi
done
[ -z "$CARP" ] && { echo "✗ No encontré la carpeta de funciones con clientes.js en este Cloud Shell. No cambié nada."; exit 1; }
echo "Carpeta: $CARP"
if [ "${VOLVER:-0}" = "1" ]; then
  [ -f "$CARP/cli-core.js.anterior" ] || { echo "✗ No hay versión anterior guardada."; exit 1; }
  cp "$CARP/cli-core.js.anterior" "$CARP/cli-core.js"; cp "$CARP/clientes.js.anterior" "$CARP/clientes.js"; echo "✓ Regresé a la versión anterior"
else
  T="$(mktemp -d)"
  curl -sfL "$RAW/clientes.js" -o "$T/clientes.js" && curl -sfL "$RAW/cli-core.js" -o "$T/cli-core.js" || { echo "✗ No pude descargar los archivos. No cambié nada."; exit 1; }
  node --check "$T/clientes.js" && node --check "$T/cli-core.js" || { echo "✗ Los archivos llegaron dañados. No cambié nada."; exit 1; }
  if ! cmp -s "$T/cli-core.js" "$CARP/cli-core.js"; then cp "$CARP/clientes.js" "$CARP/clientes.js.anterior"; cp "$CARP/cli-core.js" "$CARP/cli-core.js.anterior"; fi
  cp "$T/clientes.js" "$T/cli-core.js" "$CARP/"; echo "✓ Archivos actualizados"
fi
cd "$CARP/.." || exit 1
firebase deploy --project "$PROY" --only functions:cliApi,functions:cliEmbarque || { echo "✗ El despliegue falló. Copia el error de arriba."; exit 1; }
printf '\n✓ LISTO: servidor de Clientes actualizado.\n'
