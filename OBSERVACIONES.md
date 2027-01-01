# Observaciones de campo

Datos vistos en el lugar que sirven para corregir el mapa más adelante. Anotarlos acá no cambia nada en el sitio.

## Costanera frente a la universidad (cuadra a la izquierda de la Gobernación)

Tramo aproximado: de -25.09858, -57.51948 a -25.09939, -57.52012.

| Cuándo | Qué se vio | Fuente |
|---|---|---|
| 22/12, 22:22 | Calzada seca. A las 22:20, agua alrededor de la plaza de los monumentos | Cámara |
| 23/12, 02:02 | Agua en más o menos media calzada | Cámara |
| 23/12, 06:38 | 20 cm de agua en Laudo Hayes y Rojas Silva, una cuadra más adentro (reporte `17ac5ca838804b56`) | Vecino, no el equipo |
| 23/12, 08:20 | El agua llega hasta: -25.09779, -57.52023; -25.09629, -57.51886; -25.09612, -57.51823; -25.09752, -57.51897 (río en 8,82 m a las 7:00) | Equipo, en el lugar |
| 23/12, a la mañana (enviado 08:46) | El agua llega hasta ocho puntos más hacia el suroeste, de -25.09829, -57.52154 a -25.10256, -57.52782 | Equipo, en el lugar |

- El mapa pintaba la cuadra entera desde antes de que llegara el agua.
- Causa probable: el punto inicial `sb07` (22/12, 12:55), en Laudo Hayes y Rojas Silva, parece mal ubicado. A las 22:22 la costanera, más cerca del río, seguía seca.
- Último nivel cargado en ese momento: 8,75 m (22/12, 15:00).
- Estado: a la noche no se modificó nada, a pedido del equipo. A las 8:20 se cargaron los cuatro puntos y el mapa usa esa línea como borde del agua.

## Pañete Syry, a los dos lados de la Transchaco

| Cuándo | Qué se vio | Fuente |
|---|---|---|
| 23/12, a la mañana (enviado 08:59) | El agua llega hasta: -25.08411, -57.52925; -25.08297, -57.52945 (este de la ruta); -25.08517, -57.53242; -25.08456, -57.53150; -25.08555, -57.53372 (oeste de la ruta) | Equipo, en el lugar |

- Al oeste de la ruta el mapa se quedaba corto: el borde estaba unos 100 a 200 m más al norte.
- Falta un punto sobre Gral. Bernardino Caballero: el enlace abría la calle entera.

## Muros de contención (23/12, 13:14)

**26/12, 9:10: el equipo avisó que el agua ya los sobrepasó. Se sacaron del mapa los dos.**

- **Gobernación:** bolsas de arena al frente y a la izquierda. En la historia vista a las 13:14 (subida unos 42 minutos antes) hay agua en la calle, del otro lado de las bolsas, y la vereda está seca. Trazado dibujado por el equipo: toda la cuadra de la costanera, parte de España y la esquina con Laudo Hayes.
- **Petropar:** muro al norte de la estación, en la calle corta entre Fulgencio Yegros y la Transchaco, sin pisar la ruta (dibujado por el equipo).
- En el mapa están en `MUROS` (`public/datos.js`). El cálculo del agua no los tiene en cuenta.
- **Petropar, foto aérea del 23/12 (recibida 18:29):** la estación se ve seca y rodeada de agua. No se cargó como "seco": en una prueba secaba unas 3 hectáreas de más alrededor. Se aclara en la ficha del muro.

## Villa Graciela (23/12, 21:05)

- Según el equipo es la zona de la iglesia CFA, al este de la ruta (el edificio de techo blanco de la foto sería el CFA, sin confirmar). La historia la nombra barrio María Auxiliadora. En la foto aérea se ven calles y casas con agua; más cerca de la cámara hay casas sin agua a la vista.

## Pa'i Roberto, foto aérea (23/12, sin hora exacta)

- No se ve agua entre las casas. El agua está en el campo y tapa el camino a poca distancia de las primeras casas. Falta el punto exacto donde lo corta.
- Se cargó como "seco" en el barrio (`pai20261223aerea`). La hora cargada (12:00) es aproximada.

## Foto aérea desde Av. Wilfrido Insaurralde hacia el noreste (23/12, sin hora exacta)

Se ubicó con el polideportivo, el cementerio y la curva de la Transchaco. Error estimado a ojo: decenas de metros cerca, más al fondo.

- Agua clara en el campo al suroeste de Ciudad Nueva, contra la calle diagonal. Cargado: `campo20261223aerea` (-25.081939, -57.537499).
- Al norte de esa calle diagonal (cerca de -25.0787, -57.5384) se ve pasto y casas sin agua a la vista. El mapa lo pinta con agua, igual que parte de San Roque. La calle parece frenar el agua.
- No se cargó como seco: es una foto de lejos, los árboles tapan y el río subió después. Falta confirmarlo en el lugar.

## Fotos aéreas del norte de la ciudad (publicadas el 25/12 cerca de las 11, sin hora exacta de la toma)

Cuatro fotos calzadas sobre OpenStreetMap con cruces de calles. Error en los cruces usados: 5 a 15 m; más en los bordes de cada foto.

- 22 puntos `aer2512…` en `src/index.js`: loteo de Río Verde, Villa Graciela, Fulgencio Yegros, av. Defensores del Chaco, borde sur de Ciudad Nueva y calles al oeste de la ruta.
- La planta con tanques, al este de la ruta, está en parte con agua. La estación Petropar se ve seca detrás del muro.
- El puente del camino al noreste de Villa Graciela asoma, con el camino tapado a los dos lados. El equipo confirmó que está en la zona de Río Verde. Cargado: `aer2512pte` (-25.074915, -57.522320), con unas decenas de metros de error.
- La Transchaco se ve con autos circulando. No se carga: su estado lo informan las autoridades.

## Costa: agua calculada por altura (25/12)

- El relieve ahora llega hasta -24.995 (antes, -25.061). Misma fuente (Copernicus, vía Mapterhorn) y mismo tratamiento; en la franja compartida difiere 0,1 a 0,2 m del anterior.
- Sin reportes en la zona: no está corregido. Usa el nivel de Asunción sin sumar la pendiente del río. No incluye lluvia ni tajamares.

## Cantera junto a Vetorial (25/12)

- El equipo mandó a las 15:25 una foto aérea con agua cayendo dentro del pozo y confirmó el lugar a las 17:54. Sin hora exacta de la toma.
- Se pinta como recinto (`calles.js`) con el contorno del pozo según el relieve: es aproximado.

## Fotos aéreas publicadas el 25/12 a la noche

- 17 puntos (`noc2512…`): loteo y camino a la cantera al este de la Transchaco (cerca de -25.057, -57.531), Santa Librada, y la zona de la cancha al sur de la avenida Insaurralde. Ubicados superponiendo cada foto con una imagen satelital; error estimado de 10 a 20 m.
- El equipo confirmó (25/12, 20:44) que son de esa tarde; sin hora exacta. Después se sumaron 9 puntos, 4 de ellos secos.
- La cantera de estas fotos es otra (-25.048, -57.522), no la que está junto a Vetorial.
- El edificio con patio inundado junto a la cancha es el CAIPI Semillas del Futuro, confirmado por el equipo.
- Las fotos no se publican.

## Fotos aéreas publicadas el 27/12 (cerca de las 8:48, sin hora exacta de la toma)

- 22 puntos `aer2712…` en `src/index.js`, ubicados superponiendo cada foto con una imagen satelital; error estimado de 10 a 20 m.
- Nombres de barrio según el equipo: Santa Librada es la zona al suroeste, junto a la Transchaco; Bouvier, la de Semillas del Futuro; Alonso, la costanera hacia Yguazú. Los puntos `noc2512sl…` del 25/12 son de Alonso, no de Santa Librada.
- La Transchaco se ve con autos circulando. No se carga: su estado lo informan las autoridades.
- Las fotos no se publican.
- Segunda tanda (publicada cerca de las 8:51): 20 puntos más en San Roque (`sr`), Ciudad Nueva (`cn`), la calle frente al campo inundado (`fc`) y El Niño (`en`, nombre dado por el equipo). Error estimado de 10 a 25 m; los de Ciudad Nueva son los menos precisos.
- En San Roque el agua entra por las calles hasta cerca de la plaza. El asfalto mojado se confunde con agua: falta confirmar en el lugar `sr1`, `sr5` y `sr7`.

## Pronóstico corregido (27/12)

- El máximo salía de una regresión con el caudal de GloFAS que apuntaba a 15 a 17 m y nunca mostraba un pico. En 14 de 15 comparaciones (pronósticos del 22 al 26/12, a las 7:00) el río quedó por debajo incluso del mínimo.
- Ahora usa el ritmo de los últimos 3 días, frenado un 16 % por día, con un margen según el error medio de ese cálculo entre el 17 y el 26/12 (`MARG`; los días 6 y 7 están extrapolados). Son pocos días de prueba. No incluye la lluvia prevista: la página lo avisa y cita a la DMH.
- La lista de barrios con agua o en riesgo a 7 días no cambió con el nuevo máximo.

## Escuela Augusto Roa Bastos (27/12, 9:30)

- El mapa dejó de mostrar con agua la escuela, con reportes confirmados del 26/12. Causa: dos puntos de foto aérea del 27/12 (`dc1` y `dc3`, "el agua llega hasta acá") formaban un borde más nuevo que esos reportes. Se borran.
- La misma foto muestra agua en el patio de la escuela, detrás de la avenida: `aer2712dc4`.
- Regla nueva: un borde ya no seca un lugar donde se confirmó agua hasta un día antes. También corrige San Roque (`sr3`, `sr4`).
- 27/12, 9:38: a pedido del equipo, la escuela deja de figurar como albergue (aviso `a1be000000000003` en estado "rechazado").

## Nueva Esperanza y Pa'i Roberto, fotos aéreas publicadas el 27/12 cerca de las 8:49

- 11 puntos: `aer2712ne…` (Asentamiento Nueva Esperanza, error de unos 10 m) y `aer2712pr…` (Pa'i Roberto, unos 20 m). Sin hora exacta de la toma. Las fotos no se publican.
- Nueva Esperanza: agua en gran parte de la calle principal y alrededor de varias casas; el lado alto se ve seco.
- Pa'i Roberto: sin agua entre las casas; en el camino del borde, el agua está a unos 140 m de la primera esquina.
- El barrio Pa'i Roberto usa un radio de 250 m (`r` en `datos.js`): con 350 m, el punto del camino (`pr1`, a unos 340 m) lo hacía figurar "Con agua" con las casas secas.

## Errores del servidor del 24 y 25/12 (arreglado el 27/12)

- 111 errores en `preparar`: cada servidor nuevo repetía todas las cargas de datos antes de contestar, y si la base fallaba en ese momento el pedido se perdía. No se conoce el mensaje original de la base.
- Ahora solo se espera una lectura (con hasta 3 intentos). Las cargas van aparte (`ponerAlDia`), una vez por cada cambio de `AEREAS`, con una huella en `config`. Si la base no contesta, la página muestra la última copia buena (hasta 6 horas) y avisa la hora.
- El registro ahora dice qué paso falló y el mensaje de la base. Pruebas con fallas provocadas: `test/base.test.js`.

## Barrios agregados a la lista (27/12)

- Nueva Esperanza, Santa Librada, Bouvier, Alonso y El Niño (`nes`, `sli`, `bou`, `alo`, `eln` en `datos.js`). El centro y el radio de cada uno salen de los puntos cargados: no son límites oficiales.
- Bouvier se superpone con "Borde sur" y Alonso con "Costanera": un mismo reporte puede contar en los dos.

## Santa Librada, borde del agua (1/1, 12:42, río en 9,41 m)

- El equipo marcó sobre una captura del mapa una zona sin agua, entre Eusebio Ayala, la avenida Insaurralde y el campo del sureste, y pasó el punto hasta donde llega: -25.099835, -57.537349.
- Cargado en `src/index.js`: `eq0101sl1` (borde) y `eq0101sl2` a `sl5` (secos). Los secos salen de la zona marcada a mano, no son lugares medidos uno por uno.
- El agua de esa franja salía de `spmxyw5g0v`, un punto inicial del 22/12 que queda reemplazado. Al sur de la zona marcada también se retira agua del campo que dependía de ese punto: falta confirmarlo en el lugar.
- No se tocó el agua junto a la Transchaco, al noroeste de la zona marcada: tiene reportes del 29/12.

## Laudo Hayes, República Argentina y Acosta Ñu (1/1, 13:01, río en 9,41 m)

- El equipo pasó dos puntos del borde (-25.084413, -57.539201 y -25.085887, -57.536475) y marcó el límite sobre una captura satelital. Los otros tres puntos (`eq0101lh2`, `lh3`, `lh5`) salen de esos trazos, calzados con seis cruces de calles; error de unos metros.
- Reemplazan a los secos `aer2712fc3`, `aer2712fc4` (27/12) y `4b7f92516ec03e98` (25/12), a menos de 120 m.
