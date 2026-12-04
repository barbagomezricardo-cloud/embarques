# Rifa Posada Navideña 2026 · Los 19 Hermanos Pet Food

HTML puro en tu repo `embarques` (GitHub Pages), conectado a tu Firebase `embarques-mascotas`, rama `rifa26/`.
La admin y la pantalla entran con tu usuario **master** de Acceso 19H, igual que el Centro de Mando.

| Archivo | Para qué |
|---|---|
| `index.html` | Lo que abre el QR en el celular |
| `pantalla.html` | Proyección en vivo · genera el código · **sortea Oro y Plata** |
| `admin.html` | Modo, horarios, empleados, premios, ganadores, entregas, registro asistido |
| `cartel.html` | Cartel carta con el QR, listo para imprimir |
| `reglas-rifa.json` | Reglas de seguridad de Firebase (las que impiden la trampa) |
| `comun.js` / `comun.css` / `img/` | Código, diseño de vidrio y logos compartidos |

QR → `https://barbagomezricardo-cloud.github.io/embarques/rifa/`

## Instalación (unos 15 minutos)

1. **Subir la carpeta.** En github.com/barbagomezricardo-cloud/embarques → *Add file → Upload files* → arrastra la carpeta `rifa` completa → *Commit changes*. En 1–2 minutos queda publicada.
2. **Reglas de Firebase.** Consola de Firebase → Realtime Database → **Reglas**. Abre `reglas-rifa.json`, copia el bloque `"rifa26": { … }` y pégalo dentro de `"rules"`, junto a los que ya tienes (`licencia`, `inv`, `rh`, etc.), separado con una coma. → **Publicar**. No borres ni modifiques las reglas que ya existen.
3. **Admin.** Abre `…/embarques/rifa/admin.html` con tu usuario master.
   - **Empleados:** botón **Traer de RH** (toma a los activos de tu app de RH con número de nómina, nombre, departamento y teléfono), o **Pegar de Excel** (*Número · Nombre · Área · Celular*), o **Agregar a mano** a quien falte. Puedes agregar o actualizar sin borrar lo que ya está.
     - Con celular en RH: ese empleado solo puede registrarse con ese celular.
     - Sin celular: se registra con su número de nómina + QR + código de pantalla (un registro por número y por teléfono).
   - **Premios:** captura los reales por nivel. El total debe alcanzar para todos.
4. **Prueba completa (modo Prueba):** abre `pantalla.html` en la compu del proyector y escanea el cartel con tu celular: usa tu número, tu celular y el código de la pantalla.
5. **Viernes en la noche:** en Admin, *Borrar ganadores de prueba* y cambia a **En vivo**.

## Día del evento

- La **pantalla debe estar abierta** desde antes de la 1:00 pm: genera el código y sortea Oro y Plata. Abre **solo una**.
- Mesa de RH: *Ganadores y entregas → Registro asistido* para quien no tenga celular.
- Al entregar: busca el folio, pide gafete o INE y marca **Entregado**.

## Qué protege y dónde (se valida en el servidor de Firebase, no en el celular)

| Riesgo | Protección |
|---|---|
| Llevarse Oro/Plata sin estar en la posada | Código de 6 dígitos que cambia cada 2 min; Firebase lo compara contra un dato que los celulares **no pueden leer**. Sin código solo hay Bronce. |
| Adelantar o atrasar la hora del celular | El nivel lo decide la **hora del servidor** de Google. |
| Elegirse un premio caro manipulando la página | Oro y Plata los sortea la **pantalla** (tu sesión master); el celular solo envía la solicitud. |
| Registrarse dos veces o con el número de otro | Un premio por número; celular único; si RH tiene su celular, debe coincidir. |
| Un teléfono registrando a muchos | Un registro por dispositivo (los demás van a la mesa de RH). |
| Inventar folios o vaciar premios | Folio consecutivo y existencias validados por Firebase en cada registro. |
| Ver celulares o nombres completos | Celular cifrado (huella SHA-256); nombre completo solo lo ve el master. |

**Lo que queda:** si no cargas celulares, alguien presente podría registrar a un compañero ausente usando otro número de celular. Lo cierra cargar los celulares de RH y entregar los premios solo con gafete o INE.
