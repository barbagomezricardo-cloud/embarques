# Escalera de precios 2027 — cómo activarla (y cómo regresar)

Rama: `escalera-2027` · Respaldo del código actual: rama `respaldo-esquema-2026` (igual a `main` del 19-dic-2026).
Mientras esta rama no se una a `main`, **nada cambia** en las apps que usa la gente.

## Qué trae
- **5 niveles** con el promedio de los últimos 6 meses: Inicial (<700 y clientes nuevos), Plata 700+, Oro 2,500+, Platino 5,000+, Diamante 9,000+.
- **Bono hasta 1.5%** (nota de crédito): 0.5% por crecimiento (Plata 10%, Oro 6%, Platino 3%, Diamante 2%) + Mix Premium+ hasta 1% (mix 3% → 0.25, 5% → 0.5, 7.5% → 0.75, 10% → 1.0). Sin descuento fijo. Inicial y clientes bloqueados: sin bono.
- **5 listas escalonadas 2%** sobre el precio Diamante (Inicial = Plata + 1%) para separar el flete.
- **Costos 2027** (Mi Boob 198.56, Silver Kan 25 285.16, Silver Kan 5 57.032, Silver Kan 25 +1 kg 296.56; corrige la Promoción Silver Cat 5 kg de 77.93 a 73.934).
- Ventas, vendedor, maestra y App Clientes muestran el escalón 3 del bono y el siguiente nivel real (Plata) a los clientes Inicial.

## Para activarla (cuando Dirección la autorice)
1. En GitHub: Pull request de `escalera-2027` hacia `main` → **Merge**. Las apps se actualizan solas en unos minutos.
2. Abrir `ventas.html` **como master** (antes que nadie). La primera vez:
   - guarda el esquema 2026 (niveles, bono, Cobre, flete y costos) en el navegador y en la nube (`/skan/_respaldoEsquema2026`);
   - aplica la Escalera 2027 y la sube a la nube (vendedores, maestra y App Clientes la toman solos).
3. Cargar el reporte de Odoo y **Publicar a la nube** para que todos vean los niveles nuevos.
4. En Odoo: dar de alta las 5 listas de precios y asignar a cada cliente su lista (fuera de las apps).

## Para regresar
- **Solo la configuración:** ⚙ Configuración → Niveles → «↩ Volver al esquema 2026». Se puede volver a aplicar 2027 desde el mismo lugar.
- **Todo (código):** primero «Volver al esquema 2026» y después, en GitHub, revertir el merge (o restaurar la rama `respaldo-esquema-2026`).

## Pendientes de decisión
- Descuentos especiales autorizados (p. ej. clientes de Taz con vigencia a 2027-12-31) y el descuento de arranque a clientes nuevos siguen funcionando igual; definir si se mantienen con el esquema nuevo.
