# Inundaciones Villa Hayes

Mapa vecinal de la crecida del río Paraguay en Villa Hayes: zonas con agua, estimación a 7 días, reportes con fotos, servicios y lugares donde ayudar.

Todo corre en una cuenta de Cloudflare: página, base de datos (D1), fotos (R2), control de robots (Turnstile) y tareas diarias.

## Probar en tu computadora

```
npm install
cp .dev.vars.example .dev.vars
npm run base-local
npm run dev
```

Abrí http://localhost:8787. La entrada del equipo está en http://localhost:8787/equipo.

## Subirlo por primera vez

1. Iniciá sesión: `npx wrangler login`
2. Creá la base: `npx wrangler d1 create villahayes`. Copiá el `database_id` en `wrangler.jsonc`.
3. Creá el depósito de fotos: `npx wrangler r2 bucket create villahayes-fotos`. R2 hay que activarlo antes en el panel.
4. En el panel de Cloudflare, creá un widget de Turnstile para tu dominio. La clave de sitio va en `wrangler.jsonc`, en `TURNSTILE_SITIO`.
5. Cargá las tablas y los puntos iniciales: `npx wrangler d1 migrations apply villahayes --remote`
6. Subí el sitio: `npm run deploy`
7. Cargá los tres secretos. Cada comando te pide el valor:

```
npx wrangler secret put SECRETO
npx wrangler secret put CLAVES_EQUIPO
npx wrangler secret put TURNSTILE_SECRETO
```

Hasta que estén los tres, el mapa se ve pero nadie puede enviar nada.

- `SECRETO`: texto al azar de 32 caracteres o más.
- `CLAVES_EQUIPO`: una por persona, de 16 caracteres o más: `bianca:clave, cristian:otra-clave`. El nombre va en minúsculas, sin espacios ni tildes. La clave no puede tener comas.

## Que se actualice solo desde GitHub

En Cloudflare: Workers, elegí el proyecto, Settings, Builds, y conectá este repositorio. Cada cambio en `main` publica el sitio. Los secretos quedan en Cloudflare, nunca en GitHub.

## Equipo

Se entra en `/equipo` con la clave propia. La sesión dura 12 horas. Para sacar a alguien, volvé a cargar `CLAVES_EQUIPO` sin su nombre: su sesión se corta en el momento.

- **Por revisar:** fotos, reportes, servicios y lugares pendientes.
- **Publicado:** lo que ya se ve, quién lo aprobó y el botón para quitarlo.
- **Río y ruta:** nivel del río y estado de la PY09.

## Pruebas

`npm test` prueba la limpieza de fotos y la lectura del nivel. `python3 test/servidor.py` prueba el servidor local con la base recién creada.

## Límites conocidos

- La lectura automática del nivel (DMH) y del caudal (GloFAS) no se probó con las páginas reales. Mirá el registro el primer día y cargá el nivel a mano si falta.
- La cookie y la conexión dificultan que alguien se haga pasar por dos personas, pero no lo impiden del todo.
- El relieve puede errar 1 o 2 m. No es una alerta oficial.

## Datos

Calles: © colaboradores de OpenStreetMap (ODbL). Relieve: Copernicus WorldDEM-30, vía Mapterhorn. Caudal: Copernicus GloFAS, vía Open-Meteo. Niveles: DMH.

Desarrollado por Bianca Zorio (@zoriobianca) y Cristian Martínez (@cams.haft).
