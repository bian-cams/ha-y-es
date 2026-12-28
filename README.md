# Inundaciones Villa Hayes

https://inundaciones.villahayes.workers.dev

Mapa vecinal de la crecida del río Paraguay en Villa Hayes: zonas con agua, estimación a 7 días, reportes con fotos, servicios y lugares donde ayudar.

Todo corre en una cuenta de Cloudflare: página, base de datos (D1), fotos (KV), control de robots (Turnstile) y tareas diarias.

## Probar en tu computadora

```
npm install
cp .dev.vars.example .dev.vars
npm run dev
```

Abrí http://localhost:8787. La entrada del equipo está en http://localhost:8787/equipo.

## Subirlo en otra cuenta

`wrangler.jsonc` ya apunta a la base y al depósito de fotos del sitio actual. Para montarlo en otra cuenta de Cloudflare:

1. Iniciá sesión: `npx wrangler login`
2. Creá la base (`npx wrangler d1 create villahayes`) y el depósito de fotos (`npx wrangler kv namespace create FOTOS`), y copiá los dos identificadores en `wrangler.jsonc`.
3. Creá un widget de Turnstile para tu dominio y poné su clave de sitio en `TURNSTILE_SITIO`.
4. Subí el sitio: `npm run deploy`. Las tablas y los puntos iniciales se crean solos en la primera visita.
5. Cargá los dos secretos:

```
npx wrangler secret put CLAVES_EQUIPO
npx wrangler secret put TURNSTILE_SECRETO
```

Hasta que estén los dos, el mapa se ve pero nadie puede enviar nada.

- `CLAVES_EQUIPO`: una por persona, de 16 caracteres o más: `bianca:clave, cristian:otra-clave`. El nombre va en minúsculas, sin espacios ni tildes. La clave no puede tener comas.
- `CLAVES_EQUIPO_2` (opcional): suma personas al equipo sin volver a escribir las primeras. Mismo formato: `nombre:clave`.

## Que se actualice solo desde GitHub

En Cloudflare: Workers, elegí el proyecto, Settings, Builds, y conectá este repositorio. Cada cambio en `main` publica el sitio. Los secretos quedan en Cloudflare, nunca en GitHub.

## Equipo

Se entra en `/equipo` con la clave propia. La sesión dura 12 horas. Para sacar a alguien, volvé a cargar `CLAVES_EQUIPO` (o `CLAVES_EQUIPO_2`) sin su nombre: su sesión se corta en el momento.

- **Por revisar:** fotos, reportes, servicios y lugares pendientes.
- **Publicado:** lo que ya se ve, quién lo aprobó y el botón para quitarlo.
- **Nivel del río:** carga manual si falla la lectura automática.
- **Estadísticas:** visitas y reportes por día, reportes por barrio y quién revisó. Las visitas son un número por día, sin datos de quién entró.

## Correo al equipo

Cuando llega algo para revisar, el sitio manda un correo con Resend, como mucho uno cada 15 minutos. Se activa con dos secretos: `RESEND_CLAVE` (la clave de resend.com) y `CORREO_AVISOS` (a dónde avisar). Sin dominio propio, Resend solo entrega al correo con el que se creó la cuenta.

## Pruebas

`npm test` prueba la limpieza de fotos y la lectura del nivel. `python3 test/servidor.py` prueba el servidor local con la base recién creada.

## Límites conocidos

- La ruta Transchaco (PY09) no se calcula ni se acepta en reportes: su estado lo informan las autoridades.
- El plan gratis de fotos guarda hasta 1 GB. El sitio acepta como máximo 300 fotos por día.
- La lectura automática del nivel (DMH) y del caudal (GloFAS) no se probó con las páginas reales. Mirá el registro el primer día y cargá el nivel a mano si falta.
- La cookie y la conexión dificultan que alguien se haga pasar por dos personas, pero no lo impiden del todo.
- El relieve puede errar 1 o 2 m. No es una alerta oficial.

## Datos

Calles: © colaboradores de OpenStreetMap (ODbL). Relieve: Copernicus WorldDEM-30, vía Mapterhorn. Caudal: Copernicus GloFAS, vía Open-Meteo. Niveles: DMH.

Desarrollado por Bianca Zorio (@zoriobianca) y Cristian Martínez (@cams.haft).
