import { limpiarJpeg } from './jpeg.js';
import { actualizar } from './rio.js';
import { BASE } from './base.js';
import { aLaRuta } from './ruta.js';
import { avisarEquipo } from './correo.js';
import { guardarCopia, COPIAS_VIEJAS, LECTURAS, LECTURAS_VIEJAS } from './pronostico.js';
import TABLAS from '../migraciones/0001_inicio.sql';
import PUNTOS from '../migraciones/0002_puntos.sql';

const MOJA = { hay: 1, llego: 1, prof: 1, seco: 0, falta: 0, bajo: 0 };
const TIPOS = ['servicio', 'lugar'], LUGARES = ['Albergue', 'Albergue de mascotas', 'Centro de donaciones', 'Olla popular'];
const CERCA = 600, RADIO = 150, HORAS = 48, FOTO_MAX = 1_500_000, DIAS_AVISO = 14;
const CAJA = { la0: -25.33, la1: -24.996, lo0: -57.72, lo1: -57.42 }; // Villa Hayes, Remansito, Costa y alrededores

class Fallo extends Error { constructor(m, s = 400) { super(m); this.s = s } }
const enc = new TextEncoder(), ahora = () => new Date().toISOString(), hace = h => new Date(Date.now() - h * 36e5).toISOString();
const hoyPy = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const azar = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
const CAB = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' };
const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { ...CAB, ...h } });
const local = req => ['localhost', '127.0.0.1'].includes(new URL(req.url).hostname);

/* Las listas que siguen, hasta AGUA_0846, ya se cargaron en la base antes del 26/12 y quedan como registro: no se vuelven a cargar. */
const INICIALES = [
  ['c0m0000000000001', 'Gobernación de Presidente Hayes', 'Limpieza de embalsado bajo el puente del río Confuso', 'Miércoles 23 de diciembre. Se pide circular con precaución, porque va a haber gente trabajando en la zona.', '2026-12-24T03:00:00.000Z'],
  ['c0m0000000000002', 'Municipalidad de Villa Hayes', 'Avda. Defensores del Chaco (callejón): no circular con autos bajos, motos ni vehículos livianos', 'El agua avanzó sobre la calzada. Hay riesgo de desperfectos mecánicos y de seguridad vial. Se pide usar calles alternativas y circular con extrema precaución.', '2026-12-25T03:00:00.000Z']];

/* Escuelas de la lista de albergues del MEC (ABC Color, 14/12/2026). Raúl Peña ya estaba cargada. Sin punto: las que OpenStreetMap no ubica. */
const AVISO_MEC = 'Figura en la lista de escuelas albergue del MEC del 14 de diciembre. No confirmamos si sigue abierta ni si tiene lugar: consultá antes de ir.';
const ALBERGUES = [
  ['a1be000000000001', 'Colegio Nacional Dr. Blas Garay', 'Dr. Francia, casco urbano', -25.0971, -57.5222],
  ['a1be000000000002', 'Colegio y Escuela Defensores del Chaco', 'América y Curupayty', -25.0899, -57.5344],
  ['a1be000000000003', 'Escuela Augusto Roa Bastos', 'Estados Unidos, Ciudad Nueva', -25.0850, -57.5277, ' El 22 de diciembre se reportó agua a unos 100 metros.'],
  ['a1be000000000004', 'Colegio y Escuela Manuel Molinas', 'Gral. Díaz', -25.0904, -57.5216],
  ['a1be000000000005', 'Escuela Nuestra Señora de la Victoria', 'Gral. Díaz', -25.0876, -57.5267],
  ['a1be000000000006', 'Escuela Saladillo', 'Villa Hayes. Falta ubicarla en el mapa', null, null, ' La zona de Saladillo figura como inundable en el plan urbano.'],
  ['a1be000000000007', 'Escuela Santa Librada', 'Villa Hayes. Falta ubicarla en el mapa', null, null],
  ['a1be000000000008', 'Instituto de Formación Docente', 'Villa Hayes. Falta ubicarlo en el mapa', null, null],
  ['a1be000000000009', 'Escuela Don Jorge Gayoso', 'Remansito', -25.1530, -57.5529],
  ['a1be00000000000a', 'Escuela San Antonio', 'Remansito. Falta ubicarla en el mapa', null, null]];

/* Contactos de la placa "Albergues habilitados, zona Villa Hayes" del MEC y la Dirección Departamental de Educación (sin fecha, recibida el 23/12). El último es el que mandó un vecino como "Escuela Rutherford". */
const PLACA = 'Habilitado las 24 horas, con resguardo y asistencia, según el MEC. Llamá antes de ir para saber si tiene lugar.';
const CONTACTOS = [
  ['a1be000000000002', '0972 158 155', PLACA], ['a1be000000000007', '0983 215 587', PLACA], ['a1be000000000008', '0983 463 153', PLACA],
  ['f7259c1877af7a8e', '0971 310 143', PLACA + ' Reciben ropa y comida.']];

/* Puntos de Google Maps que pasó el equipo el 23/12 para albergues que ya estaban cargados sin ubicación. */
const PUNTOS_ALBERGUE = [['a1be000000000007', 'Sobre la ruta PY09', -25.09822, -57.53523], ['a1be000000000008', 'Villa Hayes', -25.09319, -57.53719]];

/* Borde del agua en la costanera, visto por el equipo el 23/12 a las 8:20 (río en 8,82 m). */
const BORDES = [['borde2312082001', -25.0977926, -57.5202335], ['borde2312082002', -25.0962912, -57.5188595], ['borde2312082003', -25.0961212, -57.5182322], ['borde2312082004', -25.0975169, -57.5189749]];

/* Borde del agua confirmado por el equipo el 23/12 a la mañana, al suroeste de la costanera y en Pañete Syry. */
const AGUA_0846 = [['agua2312084601', -25.1025627, -57.5278185], ['agua2312084602', -25.1022026, -57.5264763], ['agua2312084603', -25.1016780, -57.5261330], ['agua2312084604', -25.1007447, -57.5255289], ['agua2312084605', -25.1001794, -57.5247286], ['agua2312084606', -25.0992315, -57.5239685], ['agua2312084607', -25.0986455, -57.5231595], ['agua2312084608', -25.0982930, -57.5215401],
  /* zona Pañete Syry, a los dos lados de la Transchaco (8:59) */
  ['agua2312085901', -25.0841119, -57.5292534], ['agua2312085902', -25.0829735, -57.5294509], ['agua2312085903', -25.0851680, -57.5324205], ['agua2312085904', -25.0845592, -57.5315015], ['agua2312085906', -25.0855518, -57.5337166]];

/* Fotos aéreas publicadas el 25/12 cerca de las 11, ubicadas calle por calle sobre el mapa. Se cargan una sola vez. */
const NOCHE = '2026-12-25T23:13:00.000Z', DE_NOCHE = 'Foto aérea del 25 de diciembre a la tarde. ';
const HOY27 = '2026-12-27T11:48:00.000Z', DE_27 = 'Foto aérea publicada el 27 de diciembre. ';
const AEREAS = [
  ['aer2512rv1', 'hay', -25.077671, -57.52545, 'Fulgencio Yegros con agua, a la altura de El Peñón.'],
  ['aer2512rv2', 'llego', -25.07842, -57.525951, 'Fulgencio Yegros: el agua llega hasta acá.'],
  ['aer2512rv3', 'seco', -25.077081, -57.526474, 'Loteo de Río Verde: calle sin agua.'],
  ['aer2512rv4', 'llego', -25.076912, -57.526042, 'Loteo de Río Verde: el agua tapa el final de la calle.'],
  ['aer2512rv5', 'llego', -25.076264, -57.526132, 'Loteo de Río Verde: el agua llega hasta acá.'],
  ['aer2512rv6', 'seco', -25.076028, -57.527131, 'Loteo de Río Verde: calle sin agua.'],
  ['aer2512vg1', 'hay', -25.07907, -57.524653, 'Villa Graciela: calle con agua.'],
  ['aer2512vg2', 'llego', -25.07869, -57.525212, 'Villa Graciela: el agua llega hasta esta parte de la calle.'],
  ['aer2512vg3', 'hay', -25.080244, -57.525538, 'Villa Graciela: calles y casas con agua.'],
  ['aer2512vg4', 'llego', -25.079135, -57.526544, 'Fulgencio Yegros: el agua llega hasta acá desde el sur.'],
  ['aer2512vg5', 'hay', -25.080564, -57.527818, 'Fulgencio Yegros con agua, al lado de la planta.'],
  ['aer2512dc1', 'hay', -25.0835, -57.529, 'Avenida Defensores del Chaco con agua de lado a lado, cerca de la Transchaco.'],
  ['aer2512dc2', 'llego', -25.0839, -57.52835, 'Avenida Defensores del Chaco: el agua llega hasta acá.'],
  ['aer2512ce1', 'hay', -25.083269, -57.526417, 'Calles y casas con agua, al norte de la avenida Defensores del Chaco.'],
  ['aer2512cn1', 'hay', -25.079996, -57.531006, 'Ciudad Nueva: calle del borde sur con agua.'],
  ['aer2512cn2', 'llego', -25.079253, -57.531433, 'Ciudad Nueva: el agua llega hasta cerca de esta esquina.'],
  ['aer2512fy1', 'llego', -25.084563, -57.531505, 'Fulgencio Yegros, al oeste de la Transchaco: el agua llega hasta acá.'],
  ['aer2512ds1', 'llego', -25.084602, -57.532755, 'El agua llega hasta esta parte de la calle.'],
  ['aer2512ds2', 'hay', -25.084515, -57.534058, 'Calle con agua, al lado de un edificio de techo rojo.'],
  ['aer2512ds3', 'llego', -25.085212, -57.534424, 'El agua llega hasta acá.'],
  ['aer2512pl1', 'seco', -25.078687, -57.528596, 'Loteo de Río Verde: calle sin agua, al norte de la planta.'],
  ['aer2512pte', 'hay', -25.074915, -57.522320, 'Puente de la zona de Río Verde: el puente asoma, pero el camino está tapado a los dos lados.'],
  ['aer2512canterac', 'hay', -25.085029, -57.513286, 'Cantera junto a Vetorial: el agua entró y cae dentro del pozo. No te acerques al borde, la tierra puede ceder.', '2026-12-25T18:25:00.000Z', 'Foto aérea recibida el 25 de diciembre. '],
  ['noc2512cq1', 'llego', -25.055626, -57.533074, 'Camino a la cantera, al este de la Transchaco: el agua tapa el camino desde acá.', NOCHE, DE_NOCHE],
  ['noc2512cq2', 'hay', -25.055038, -57.53169, 'Camino a la cantera, al este de la Transchaco: el camino está tapado.', NOCHE, DE_NOCHE],
  ['noc2512cq3', 'llego', -25.052907, -57.52914, 'Camino a la cantera, al este de la Transchaco: del otro lado, el agua llega hasta acá.', NOCHE, DE_NOCHE],
  ['noc2512lo1', 'llego', -25.056897, -57.532674, 'Loteo camino a la cantera, al este de la Transchaco: el agua llega hasta esta parte de la calle.', NOCHE, DE_NOCHE],
  ['noc2512lo2', 'llego', -25.058014, -57.531993, 'Loteo camino a la cantera, al este de la Transchaco: el agua llega hasta esta parte de la calle.', NOCHE, DE_NOCHE],
  ['noc2512lo3', 'llego', -25.059724, -57.530949, 'Loteo camino a la cantera, al este de la Transchaco: el agua llega hasta cerca de la última calle.', NOCHE, DE_NOCHE],
  ['noc2512lo4', 'llego', -25.054443, -57.532223, 'Loteo camino a la cantera, al este de la Transchaco: el agua llega hasta acá, al norte del camino.', NOCHE, DE_NOCHE],
  ['noc2512lo5', 'hay', -25.056881, -57.531089, 'Loteo camino a la cantera, al este de la Transchaco: casas con agua.', NOCHE, DE_NOCHE],
  ['noc2512lo6', 'hay', -25.057929, -57.531266, 'Loteo camino a la cantera, al este de la Transchaco: casas con agua.', NOCHE, DE_NOCHE],
  ['noc2512ctr', 'hay', -25.04825, -57.522132, 'Cantera camino a Costa: el agua cae en cascada dentro del pozo. No te acerques al borde, la tierra puede ceder.', NOCHE, DE_NOCHE],
  ['noc2512sl2', 'llego', -25.101599, -57.526297, 'El agua llega hasta esta parte de la calle, entre 3 de Febrero y Rodríguez de Francia.', NOCHE, DE_NOCHE],
  ['noc2512sl4', 'hay', -25.101604, -57.524356, 'Benjamín Aceval: calle y casas con agua.', NOCHE, DE_NOCHE],
  ['noc2512bo1', 'llego', -25.103411, -57.529028, 'Al lado de la cancha: el agua llega hasta esta parte de la calle.', NOCHE, DE_NOCHE],
  ['noc2512bo2', 'llego', -25.103906, -57.530077, 'El agua llega hasta el final de esta calle.', NOCHE, DE_NOCHE],
  ['noc2512bo3', 'llego', -25.102902, -57.528189, 'Al lado de la cancha: el agua llega hasta esta parte de la calle.', NOCHE, DE_NOCHE],
  ['noc2512bo4', 'hay', -25.103361, -57.52843, 'CAIPI Semillas del Futuro, al lado de la cancha: con agua adentro y alrededor.', NOCHE, DE_NOCHE],
  ['noc2512bo5', 'hay', -25.104977, -57.52825, 'Casas con agua.', NOCHE, DE_NOCHE],
  ['noc2512sl1', 'llego', -25.10079, -57.525517, 'El agua llega hasta esta parte de la calle.', NOCHE, DE_NOCHE],
  ['noc2512sl3', 'llego', -25.102263, -57.526588, 'Avenida Wilfrido Insaurralde: el agua llega hasta acá.', NOCHE, DE_NOCHE],
  ['noc2512sl6', 'llego', -25.100221, -57.524758, 'El agua llega hasta esta parte de la calle.', NOCHE, DE_NOCHE],
  ['noc2512sl8', 'llego', -25.098945, -57.523442, 'Rodríguez de Francia: el agua llega hasta acá.', NOCHE, DE_NOCHE],
  ['noc2512sl9', 'llego', -25.098379, -57.521553, 'El agua llega hasta esta parte de la calle.', NOCHE, DE_NOCHE],
  ['noc2512sl7', 'seco', -25.100341, -57.526095, '3 de Febrero: calle sin agua.', NOCHE, DE_NOCHE],
  ['noc2512lo7', 'seco', -25.058208, -57.53257, 'Loteo camino a la cantera, al este de la Transchaco: calle sin agua.', NOCHE, DE_NOCHE],
  ['noc2512lo8', 'seco', -25.057515, -57.534494, 'Loteo camino a la cantera, al este de la Transchaco: calle sin agua.', NOCHE, DE_NOCHE],
  ['noc2512bo6', 'seco', -25.102489, -57.530205, 'Cerca de la cancha: calle sin agua.', NOCHE, DE_NOCHE],
  ['aer2712sl1', 'llego', -25.099166, -57.538079, 'Santa Librada: el agua tapa la calle hasta acá, frente a un galpón blanco.', HOY27, DE_27],
  ['aer2712sl2', 'hay', -25.099723, -57.538946, 'Santa Librada: predio con agua, al lado de la Transchaco.', HOY27, DE_27],
  ['aer2712sl3', 'llego', -25.099998, -57.537522, 'Santa Librada: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712sl4', 'hay', -25.100402, -57.5378, 'Santa Librada: calle con agua entre dos edificios.', HOY27, DE_27],
  ['aer2712sl5', 'llego', -25.100895, -57.537117, 'Santa Librada: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712sl6', 'seco', -25.099213, -57.537933, 'Santa Librada: esquina sin agua.', HOY27, DE_27],
  ['aer2712sl7', 'seco', -25.098188, -57.537128, 'Santa Librada: esquina sin agua.', HOY27, DE_27],
  ['aer2712bv1', 'llego', -25.103874, -57.530574, 'Bouvier: el agua llega hasta cerca de esta esquina.', HOY27, DE_27],
  ['aer2712bv2', 'llego', -25.103538, -57.529746, 'Bouvier: el agua llega hasta esta parte del camino.', HOY27, DE_27],
  ['aer2712bv3', 'hay', -25.104992, -57.531108, 'Bouvier: calle y casas con agua.', HOY27, DE_27],
  ['aer2712bv4', 'hay', -25.104827, -57.529848, 'Bouvier: casas con agua.', HOY27, DE_27],
  ['aer2712bv5', 'llego', -25.104684, -57.532678, 'Bouvier: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712bv6', 'llego', -25.10446, -57.531802, 'Bouvier: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712bv7', 'seco', -25.10344, -57.531252, 'Bouvier: esquina sin agua, cerca de la canchita de césped.', HOY27, DE_27],
  ['aer2712bv8', 'seco', -25.103023, -57.5306, 'Bouvier: esquina sin agua, cerca de la canchita de césped.', HOY27, DE_27],
  ['aer2712dc2', 'hay', -25.083715, -57.528528, 'Avenida Defensores del Chaco con agua.', HOY27, DE_27],
  ['aer2712dc4', 'hay', -25.084734, -57.528003, 'Escuela Augusto Roa Bastos: se ve agua en el patio, detrás de la avenida.', HOY27, DE_27],
  ['aer2712vg1', 'hay', -25.081451, -57.527261, 'Villa Graciela: calles y casas con agua.', HOY27, DE_27],
  ['aer2712al1', 'hay', -25.10157, -57.524398, 'Alonso: calle y casas con agua.', HOY27, DE_27],
  ['aer2712al2', 'llego', -25.098535, -57.52316, 'Alonso: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712al3', 'llego', -25.09826, -57.521545, 'Alonso: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712sr1', 'llego', -25.080508, -57.542529, 'San Roque: el agua entra por esta calle hasta cerca de la plaza.', HOY27, DE_27],
  ['aer2712sr2', 'hay', -25.080915, -57.541941, 'San Roque: calle con agua.', HOY27, DE_27],
  ['aer2712sr3', 'hay', -25.080841, -57.541352, 'San Roque: la calle del borde, frente al campo, está con agua.', HOY27, DE_27],
  ['aer2712sr4', 'hay', -25.07947, -57.541497, 'San Roque: calle con agua.', HOY27, DE_27],
  ['aer2712sr5', 'llego', -25.079244, -57.541985, 'San Roque: el agua llega hasta cerca de la plaza.', HOY27, DE_27],
  ['aer2712sr6', 'hay', -25.07895, -57.539891, 'San Roque: esquina con agua.', HOY27, DE_27],
  ['aer2712sr7', 'llego', -25.078086, -57.541224, 'San Roque: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712sr8', 'seco', -25.08034, -57.542825, 'San Roque: esquina de la plaza sin agua.', HOY27, DE_27],
  ['aer2712sr9', 'seco', -25.083199, -57.543506, 'Al suroeste de San Roque: calle sin agua.', HOY27, DE_27],
  ['aer2712cn1', 'hay', -25.078864, -57.537426, 'Ciudad Nueva: esquina con agua.', HOY27, DE_27],
  ['aer2712cn2', 'hay', -25.078782, -57.536399, 'Ciudad Nueva: esquina con agua.', HOY27, DE_27],
  ['aer2712cn3', 'hay', -25.080254, -57.538002, 'Ciudad Nueva: el camino del borde está con agua.', HOY27, DE_27],
  ['aer2712cn4', 'hay', -25.080047, -57.536135, 'Ciudad Nueva: predio con agua.', HOY27, DE_27],
  ['aer2712fc1', 'hay', -25.082162, -57.542459, 'Calle con agua, frente al campo.', HOY27, DE_27],
  ['aer2712fc2', 'llego', -25.082864, -57.541525, 'El agua llega hasta esta parte de la calle, frente al campo.', HOY27, DE_27],
  ['aer2712fc3', 'seco', -25.084815, -57.538856, 'Calle sin agua, frente al campo.', HOY27, DE_27],
  ['aer2712fc4', 'seco', -25.085812, -57.537421, 'Esquina sin agua.', HOY27, DE_27],
  ['aer2712en1', 'llego', -25.085574, -57.53521, 'El Niño: el agua llega casi hasta el camino.', HOY27, DE_27],
  ['aer2712en2', 'llego', -25.085421, -57.533822, 'El Niño: el agua llega hasta esta parte de la calle.', HOY27, DE_27],
  ['aer2712en3', 'hay', -25.084942, -57.534358, 'El Niño: calle y casas con agua.', HOY27, DE_27],
  ['aer2712ne1', 'llego', -25.093359, -57.552007, 'Nueva Esperanza: el agua tapa el camino hasta cerca de acá.', HOY27, DE_27],
  ['aer2712ne2', 'hay', -25.093746, -57.552059, 'Nueva Esperanza: esquina con agua.', HOY27, DE_27],
  ['aer2712ne3', 'hay', -25.094449, -57.551058, 'Nueva Esperanza: la calle principal está con agua.', HOY27, DE_27],
  ['aer2712ne4', 'hay', -25.09499, -57.550238, 'Nueva Esperanza: la calle principal está con agua.', HOY27, DE_27],
  ['aer2712ne5', 'hay', -25.095109, -57.551738, 'Nueva Esperanza: casas con agua.', HOY27, DE_27],
  ['aer2712ne6', 'llego', -25.095339, -57.54968, 'Nueva Esperanza: el agua llega hasta esta parte de la calle principal.', HOY27, DE_27],
  ['aer2712ne7', 'seco', -25.093401, -57.550531, 'Nueva Esperanza: casas sin agua alrededor.', HOY27, DE_27],
  ['aer2712ne8', 'seco', -25.094764, -57.548553, 'Nueva Esperanza: casas sin agua alrededor.', HOY27, DE_27],
  ['aer2712pr1', 'llego', -25.096189, -57.544265, "Camino al oeste de Pa'i Roberto: el agua llega hasta acá.", HOY27, DE_27],
  ['aer2712pr2', 'seco', -25.095147, -57.543451, "Pa'i Roberto: esquina sin agua.", HOY27, DE_27],
  ['aer2712pr3', 'seco', -25.094388, -57.544512, "Pa'i Roberto: calle sin agua.", HOY27, DE_27],
  ['eq0101sl1', 'llego', -25.099835, -57.537349, 'Santa Librada: el agua llega hasta acá.', '2027-01-01T15:42:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101sl2', 'seco', -25.098582, -57.536017, 'Santa Librada: zona sin agua.', '2027-01-01T15:42:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101sl3', 'seco', -25.099333, -57.535405, 'Santa Librada: zona sin agua.', '2027-01-01T15:42:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101sl4', 'seco', -25.100075, -57.53484, 'Santa Librada: zona sin agua.', '2027-01-01T15:42:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101sl5', 'seco', -25.1008, -57.534368, 'Santa Librada: zona sin agua.', '2027-01-01T15:42:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101lh1', 'llego', -25.084413, -57.539201, 'Laudo Hayes: el agua llega hasta acá.', '2027-01-01T16:01:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101lh2', 'llego', -25.085311, -57.537129, 'República Argentina, al lado del Club de Suboficiales: el agua llega hasta acá.', '2027-01-01T16:01:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101lh3', 'llego', -25.085575, -57.536749, 'Al lado del Club de Suboficiales: el agua llega hasta acá.', '2027-01-01T16:01:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101lh4', 'llego', -25.085887, -57.536475, 'Acosta Ñu: el agua llega hasta acá.', '2027-01-01T16:01:00.000Z', 'Dato del equipo del 1 de enero. '],
  ['eq0101lh5', 'llego', -25.086133, -57.53616, 'Lote entre Acosta Ñu y Laudo Hayes: el agua llega hasta acá.', '2027-01-01T16:01:00.000Z', 'Dato del equipo del 1 de enero. ']];

/* Los errores que se van solos se repiten; el límite diario del plan no, porque dura hasta las 21:00 de Paraguay. */
const espera = ms => new Promise(k => setTimeout(k, ms)), limiteDiario = e => /daily row|exceeded D1/i.test(e?.message || '');
async function insistir(que, f, veces = 3) {
  for (let i = 1; ; i++) try { return await f() } catch (e) { console.error(`${que}, intento ${i}: ${e.message}`); if (i >= veces || limiteDiario(e)) throw e; await espera(250 * i * i) }
}
/* Para atender a alguien solo hace falta el secreto que firma las cookies: una lectura. Si no hay tablas, se crean.
   Las cargas de datos van aparte (ponerAlDia), sin hacer esperar a nadie y sin tumbar el sitio si fallan. */
let listo = null, SECRETO = '', puesta = '', alDia = false, poniendo = null, noAntes = 0;
const preparar = env => listo ??= (async () => {
  const lee = async () => { const { results } = await env.DB.prepare("SELECT clave,valor FROM config WHERE clave IN ('secreto','datos')").all(), c = Object.fromEntries(results.map(x => [x.clave, x.valor])); puesta = c.datos || ''; return c.secreto };
  let f, nueva = false;
  f = await insistir('leer el secreto', async () => { try { return await lee() } catch (e) { if (/no such table/i.test(e.message)) { nueva = true; return null } throw e } });
  if (nueva) {
    const sql = (TABLAS + '\n' + PUNTOS).replace(/^--.*$/gm, '').split(/;\s*(?:\n|$)/).map(x => x.trim()).filter(Boolean);
    try { await env.DB.batch(sql.map(x => env.DB.prepare(x))) } catch (e) { console.warn('otra visita ya creó las tablas', e.message) }
    await env.DB.batch(TABLAS_MAS.map(x => env.DB.prepare(x)));
  }
  if (!f) { await env.DB.prepare("INSERT OR IGNORE INTO config VALUES('secreto',?)").bind(azar(32)).run(); f = await lee() }
  SECRETO = f;
})().catch(e => { listo = null; throw e });
const TABLAS_MAS = ['CREATE TABLE IF NOT EXISTS copias(hecho TEXT PRIMARY KEY, fecha TEXT NOT NULL, nivel REAL NOT NULL, dias TEXT NOT NULL)', 'CREATE TABLE IF NOT EXISTS lecturas(fecha TEXT NOT NULL, hora TEXT NOT NULL, nivel REAL NOT NULL, PRIMARY KEY(fecha,hora))'];
/* Servicios que carga el equipo. Cada uno entra una sola vez: la marca en config evita que vuelva si después lo quitan.
   id, categoría, título, detalle, zona, nombre, teléfono, creado, vence */
const SERVICIOS = [
  ['5e70000000000002', 'Electricidad y plomería', 'Desinstala aires acondicionados sin cobrar', 'Baja el aire acondicionado sin costo. Escribile o llamalo para coordinar. Su publicación no dice si también lo traslada o lo vuelve a instalar: consultale.', 'Villa Hayes', 'Gustavo Riveros', '0981 133 026', '2026-12-28T18:46:00.000Z', '2027-01-11T18:46:00.000Z']];
/* Lecturas viejas y puntos de las fotos aéreas: se cargan una sola vez por cada cambio de estas listas. La huella queda en config y entra en la misma transacción:
   si algo falla no queda nada a medias y se vuelve a intentar al minuto. */
const ponerAlDia = env => alDia || Date.now() < noAntes ? Promise.resolve() : poniendo ??= (async () => {
  const filas = JSON.stringify(AEREAS.map(([id, tipo, lat, lon, que, creado = '2026-12-25T14:00:00.000Z', de = 'Foto aérea publicada el 25 de diciembre. ']) => [id, tipo, tipo === 'seco' ? 0 : 1, lat, lon, creado, de + que]));
  const huella = hex(await crypto.subtle.digest('SHA-256', enc.encode(JSON.stringify([filas, LECTURAS_VIEJAS, COPIAS_VIEJAS, SERVICIOS])))).slice(0, 16);
  if (puesta !== huella) {
    const c = k => `json_extract(value,'$[${k}]')`;
    await insistir('cargar datos', () => env.DB.batch([...TABLAS_MAS.map(x => env.DB.prepare(x)),
      ...LECTURAS_VIEJAS.map(x => env.DB.prepare('INSERT OR IGNORE INTO lecturas VALUES(?,?,?)').bind(...x)), ...COPIAS_VIEJAS.map(x => env.DB.prepare('INSERT OR IGNORE INTO copias VALUES(?,?,?,?)').bind(...x)),
      env.DB.prepare(`INSERT OR IGNORE INTO reportes(id,tipo,moja,cm,lat,lon,fecha,creado,estado,revisado,comentario,por) SELECT ${c(0)},${c(1)},${c(2)},NULL,${c(3)},${c(4)},substr(${c(5)},1,10),${c(5)},'confirmado',2,${c(6)},'bianca' FROM json_each(?)`).bind(filas),
      ...SERVICIOS.flatMap(x => [env.DB.prepare("INSERT OR IGNORE INTO avisos(id,tipo,categoria,titulo,detalle,zona,nombre,telefono,creado,vence,estado,por) SELECT ?,'servicio',?,?,?,?,?,?,?,?,'aprobado','bianca' WHERE NOT EXISTS(SELECT 1 FROM config WHERE clave=?)").bind(...x, 'aviso:' + x[0]),
        env.DB.prepare("INSERT OR IGNORE INTO config VALUES(?,'1')").bind('aviso:' + x[0])]),
      env.DB.prepare("INSERT INTO config VALUES('datos',?) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor").bind(huella)]), 2);
    puesta = huella; console.log('datos al día: ' + huella);
  }
  alDia = true;
})().catch(e => { noAntes = Date.now() + 60000; console.error('datos sin cargar: ' + e.message) }).finally(() => { poniendo = null });

async function firma(env, t, extra = '') {
  const k = await crypto.subtle.importKey('raw', enc.encode(SECRETO + extra), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(t)));
}
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 };
const galleta = (req, n) => (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(n + '='))?.slice(n.length + 1) || '';
const poner = (req, n, v, seg, ss) => `${n}=${v}; Path=/; Max-Age=${seg}; HttpOnly; SameSite=${ss}${local(req) ? '' : '; Secure'}`;

/* Quién manda el reporte, sin cuenta: un código al azar firmado en una cookie, más un resumen irreversible de la conexión. */
async function quien(req, env) {
  const [id, f] = galleta(req, 'vecino').split('.'); let persona = null, nueva = null;
  if (/^[0-9a-f]{32}$/.test(id || '') && f && igual(f, await firma(env, 'vecino:' + id))) persona = id;
  if (!persona) { persona = azar(); nueva = poner(req, 'vecino', persona + '.' + await firma(env, 'vecino:' + persona), 31536000, 'Lax') }
  let ip = req.headers.get('cf-connecting-ip') || 'local';
  if (ip.includes(':')) { const [a, b = ''] = ip.split('::'), x = a.split(':'), y = b ? b.split(':') : []; ip = (ip.includes('::') ? [...x, ...Array(8 - x.length - y.length).fill('0'), ...y] : x).slice(0, 4).map(p => parseInt(p || '0', 16)).join(':') } // IPv6: una casa entera comparte /64
  return { persona, red: (await firma(env, 'red:' + ip)).slice(0, 32), cab: nueva ? { 'set-cookie': nueva } : {} };
}
async function limite(env, clave, max, seg) {
  const t = Math.floor(Date.now() / 1000);
  const r = await insistir('límite de envíos', () => env.DB.prepare('INSERT INTO limites VALUES(?1,1,?2) ON CONFLICT(clave) DO UPDATE SET n=CASE WHEN vence<?3 THEN 1 ELSE n+1 END, vence=CASE WHEN vence<?3 THEN ?2 ELSE vence END RETURNING n').bind(clave, t + seg, t).first());
  if (r.n > max) throw new Fallo('Recibimos muchos envíos desde tu conexión. Probá más tarde.', 429);
}
async function dosVeces(que, f) { // un tropiezo de un segundo no tiene que costarle el reporte a nadie
  try { return await f() } catch (e) { console.error(que + ', primer intento: ' + e.message); await new Promise(k => setTimeout(k, 400)); return f() }
}
async function humano(req, env, reto) {
  if (local(req) && env.PRUEBAS === '1') return;
  if (!env.TURNSTILE_SECRETO) throw new Fallo('El sitio todavía no está configurado.', 503);
  if (typeof reto === 'string' && reto && reto.length < 3000) {
    /* si la comprobación no contesta se repite una vez, con la misma clave para que el control no cuente como usado */
    const datos = JSON.stringify({ secret: env.TURNSTILE_SECRETO, response: reto, remoteip: req.headers.get('cf-connecting-ip') || undefined, idempotency_key: crypto.randomUUID() });
    let j; try { j = await dosVeces('control', async () => { const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: datos, signal: AbortSignal.timeout(6000) }); if (r.status >= 500) throw new Error('respondió ' + r.status); return r.json() }) }
    catch { throw new Fallo('El control de personas no responde. Probá de nuevo en un minuto.', 503) }
    if (j.success === true && j.hostname === new URL(req.url).hostname) return;
  }
  throw new Fallo('No pudimos comprobar que sos una persona. Esperá el control y probá de nuevo.', 403);
}
async function cuerpo(req, max = 8192) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw new Fallo('Formato no válido.', 415);
  const b = await leer(req, max); let d; try { d = JSON.parse(new TextDecoder().decode(b)) } catch { throw new Fallo('Formato no válido.') }
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Fallo('Formato no válido.'); return d;
}
async function leer(req, max) { // corta apenas se pasa del máximo, aunque mientan en el tamaño declarado
  if (+(req.headers.get('content-length') || 0) > max) throw new Fallo('El envío es demasiado grande.', 413);
  const p = []; let n = 0; for await (const c of req.body || []) { n += c.length; if (n > max) throw new Fallo('El envío es demasiado grande.', 413); p.push(c) }
  const o = new Uint8Array(n); let i = 0; for (const c of p) { o.set(c, i); i += c.length } return o;
}
const texto = (v, max, min = 0, que = 'texto') => { const s = typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim() : ''; if (s.length < min) throw new Fallo(`Completá ${que}.`); if (s.length > max) throw new Fallo(`Acortá ${que}.`); return s };
const metros = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 100800);

/* Claves del equipo: "bianca:clave-larga, cristian:otra-clave". Quitar a alguien de la lista le cierra la sesión.
   CLAVES_EQUIPO_2 suma personas sin volver a escribir las primeras (Cloudflare no deja leer un secreto guardado). Si un nombre está en las dos, vale la primera. */
const equipo = env => Object.fromEntries([env.CLAVES_EQUIPO_2, env.CLAVES_EQUIPO].map(x => x || '').join(',').split(/[,\n]/).map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(':'); return [x.slice(0, i).trim().toLowerCase(), x.slice(i + 1).trim()] }).filter(([n, c]) => /^[a-z0-9]{2,20}$/.test(n) && c.length >= 16));
async function esEquipo(req, env) { // devuelve el nombre de quien entró, o null
  const [v, n, f] = galleta(req, 'equipo').split('.'), E = equipo(env); if (!/^\d{10}$/.test(v || '') || !f || !Object.hasOwn(E, n) || +v <= Date.now() / 1000) return null;
  return igual(f, await firma(env, 'equipo:' + v + n, E[n])) ? n : null;
}
const olvidar = async req => { try { await Promise.all(['/api/estado', RESPALDO].map(x => caches.default.delete(new URL(x, req.url).href))) } catch (e) { console.error('caché: ' + e.message) } };

async function estado(req, env, ctx) {
  const cache = caches.default, llave = new Request(new URL('/api/estado', req.url).href), eq = galleta(req, 'equipo') ? await esEquipo(req, env) : null;
  if (!eq) { const g = await cache.match(llave); if (g) return g }
  const [n, c, r, f, a, l] = await env.DB.batch([
    env.DB.prepare('SELECT fecha,nivel FROM niveles ORDER BY fecha DESC LIMIT 200'), env.DB.prepare('SELECT clave,valor FROM config WHERE clave IN (\'modelo\')'),
    env.DB.prepare("SELECT id,tipo,cm,lat,lon,fecha,creado,estado,CASE WHEN revisado>=1 THEN comentario ELSE '' END comentario,revisado=2 eq FROM reportes WHERE estado='confirmado' OR (estado='pendiente' AND creado>?) ORDER BY creado DESC LIMIT 1500").bind(hace(72)),
    env.DB.prepare('SELECT id,reporte FROM fotos WHERE visible=1 ORDER BY creado DESC LIMIT 1500'),
    env.DB.prepare("SELECT id,tipo,categoria,titulo,detalle,zona,nombre,telefono,lat,lon,creado,vence FROM avisos WHERE estado='aprobado' AND vence>? ORDER BY creado DESC LIMIT 400").bind(ahora()), env.DB.prepare(LECTURAS)]);
  const cfg = Object.fromEntries(c.results.map(x => [x.clave, JSON.parse(x.valor)])), por = {}; for (const x of f.results) (por[x.reporte] ??= []).push(x.id);
  const s = env.TURNSTILE_SITIO, pend = eq ? (await env.DB.prepare("SELECT (SELECT COUNT(*) FROM reportes WHERE estado='pendiente' OR (estado='confirmado' AND revisado=0))+(SELECT COUNT(*) FROM avisos WHERE estado='pendiente') n").first()).n : 0;
  const res = json({ niveles: Object.fromEntries(n.results.map(x => [x.fecha, x.nivel])), lecturas: l.results, modelo: cfg.modelo, reportes: r.results.map(x => ({ ...x, fotos: por[x.id] || [] })), avisos: a.results, equipo: eq ? { nombre: eq, pendientes: pend } : undefined, turnstile: s && !s.startsWith('PEGAR') ? s : undefined }, 200, eq ? {} : { 'cache-control': 'public, max-age=30' });
  if (!eq) ctx.waitUntil(Promise.all([cache.put(llave, res.clone()), respaldar(req, res.clone())]).catch(e => console.error('caché: ' + e.message))); return res;
}
/* Última respuesta buena, para mostrar algo si la base no contesta. Dura 6 horas y lleva la hora, para que la página avise. */
const RESPALDO = '/api/estado-respaldo';
async function respaldar(req, res) {
  const d = await res.json(); await caches.default.put(new Request(new URL(RESPALDO, req.url).href), json({ ...d, respaldo: ahora() }, 200, { 'cache-control': 'public, max-age=21600' }));
}
async function respaldo(req) {
  const g = await caches.default.match(new Request(new URL(RESPALDO, req.url).href)); return g ? json(await g.json()) : null;
}

async function reportar(req, env) {
  const tipoC = req.headers.get('content-type') || ''; if (!tipoC.startsWith('multipart/form-data')) throw new Fallo('Formato no válido.', 415);
  const q = await quien(req, env); await limite(env, 'r:' + q.red, 12, 3600); await limite(env, 'rd:' + q.persona, 25, 86400);
  let form; const b = await leer(req, 3 * FOTO_MAX + 20000); try { form = await new Response(b, { headers: { 'content-type': tipoC } }).formData() } catch { throw new Fallo('Formato no válido.') }
  let d; try { d = JSON.parse(form.get('datos')) } catch { } if (!d || typeof d !== 'object') throw new Fallo('Formato no válido.');
  await humano(req, env, d.reto);
  if (!Object.hasOwn(MOJA, d.tipo)) throw new Fallo('Elegí qué ves en el lugar.');
  const { lat, lon } = d; if (typeof lat !== 'number' || typeof lon !== 'number' || !(lat > CAJA.la0 && lat < CAJA.la1 && lon > CAJA.lo0 && lon < CAJA.lo1)) throw new Fallo('Ese lugar queda fuera de la zona del mapa.');
  if (aLaRuta(lat, lon) < 20) throw new Fallo('La ruta Transchaco no se reporta acá: su estado lo informan las autoridades.');
  const cm = d.cm == null ? null : d.cm; if (cm !== null && !(Number.isInteger(cm) && cm >= 0 && cm <= 600)) throw new Fallo('Escribí los centímetros, entre 0 y 600.');
  const nota = texto(d.comentario, 160, 0, 'el comentario'), subidas = form.getAll('foto'); if (subidas.length > 3) throw new Fallo('Hasta 3 fotos por reporte.');
  const limpias = []; for (const f of subidas) {
    if (typeof f === 'string' || f.size > FOTO_MAX) throw new Fallo('Una foto es demasiado grande.', 413);
    const j = limpiarJpeg(new Uint8Array(await f.arrayBuffer())); if (!j) throw new Fallo('Una foto no se pudo leer. Probá con otra.'); limpias.push(j);
  }
  if (limpias.length) await limite(env, 'fotos-del-dia', 300, 86400); // techo general, para que nadie llene el depósito
  const id = azar(8), t = ahora(), moja = MOJA[d.tipo], fotos = limpias.map(j => ({ id: azar(16), j })), revisado = nota || fotos.length ? 0 : 1;
  for (const f of fotos) await dosVeces('foto', () => env.FOTOS.put(f.id, f.j));
  await dosVeces('guardar', () => env.DB.batch([env.DB.prepare('INSERT INTO reportes(id,tipo,moja,cm,lat,lon,fecha,creado,revisado,comentario,persona,red) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(id, d.tipo, moja, cm, +lat.toFixed(6), +lon.toFixed(6), hoyPy(), t, revisado, nota, q.persona, q.red), ...fotos.map(f => env.DB.prepare('INSERT INTO fotos VALUES(?,?,0,?) ON CONFLICT(id) DO NOTHING').bind(f.id, id, t))]));
  /* Desde acá el reporte ya está guardado: si algo falla, queda pendiente para el equipo y a la persona no se le muestra un error. */
  /* Dos personas distintas, desde conexiones distintas, a menos de 150 m en 48 h. Solo para "hay agua": dar por seca una zona lo decide el equipo. */
  let est = 'pendiente'; if (moja) try { const L = await parecidos(env, { id, lat, lon, moja, persona: q.persona, red: q.red }), malos = await rechazos(env, [q.persona, ...L.map(x => x.persona)]), B = L.filter(x => !malos.has(x.persona));
    if (B.length && !malos.has(q.persona) && await cercaDeAgua(env, { lat, lon })) { await env.DB.prepare("UPDATE reportes SET estado='confirmado' WHERE estado='pendiente' AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify([id, ...B.map(x => x.id)])).run(); est = 'confirmado' } } catch (e) { console.error('confirmar ' + id + ': ' + e.message) }
  await olvidar(req); return json({ id, estado: est }, 201, q.cab);
}
async function parecidos(env, p) {
  const { results } = await env.DB.prepare("SELECT id,lat,lon,persona,red FROM reportes WHERE creado>? AND moja=? AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? AND estado<>'rechazado' AND persona IS NOT NULL AND persona<>? AND red IS NOT NULL AND red<>? AND id<>? AND red NOT IN (SELECT red FROM reportes WHERE persona=? AND red IS NOT NULL) LIMIT 100").bind(hace(HORAS), p.moja, p.lat - .0014, p.lat + .0014, p.lon - .0016, p.lon + .0016, p.persona || '', p.red || '', p.id, p.persona || '').all(); // si alguien ya reportó desde esa misma conexión, no cuenta como otra persona
  return results.filter(x => metros(x, p) < RADIO);
}
/* Freno contra bromas coordinadas: solo se confirma solo cerca de agua que ya verificó el equipo. Más lejos, lo decide el equipo. */
async function cercaDeAgua(env, p) {
  const { results } = await env.DB.prepare("SELECT lat,lon FROM reportes WHERE estado='confirmado' AND moja=1 AND revisado=2 AND lat BETWEEN ? AND ? AND lon BETWEEN ? AND ? LIMIT 200").bind(p.lat - .0055, p.lat + .0055, p.lon - .006, p.lon + .006).all();
  return results.some(x => metros(x, p) < CERCA);
}
async function rechazos(env, L) { // quien ya tuvo 2 reportes rechazados en la semana deja de sumar confirmaciones
  const u = JSON.stringify([...new Set(L)]); /* va como un solo dato: la base acepta hasta 100 por consulta */ const { results } = await env.DB.prepare(`SELECT persona FROM reportes WHERE estado='rechazado' AND creado>? AND persona IN (SELECT value FROM json_each(?)) GROUP BY persona HAVING COUNT(*)>=2`).bind(hace(168), u).all(); return new Set(results.map(x => x.persona));
}

async function avisar(req, env) {
  const d = await cuerpo(req), q = await quien(req, env); await limite(env, 'a:' + q.red, 6, 86400); await humano(req, env, d.reto);
  if (!TIPOS.includes(d.tipo)) throw new Fallo('Elegí el tipo de aviso.');
  const a = { categoria: texto(d.categoria, 40, 2, 'la categoría'), titulo: texto(d.titulo, 80, 3, 'el título'), detalle: texto(d.detalle, 400, 5, 'el detalle'), zona: texto(d.zona, 60, 2, 'la zona'), nombre: texto(d.nombre, 60, 2, 'el nombre'), telefono: texto(d.telefono, 20, d.tipo === 'lugar' ? 0 : 6, 'el teléfono') };
  if (d.tipo === 'lugar' && !LUGARES.includes(a.categoria)) throw new Fallo('Elegí qué tipo de lugar es.');
  const conLugar = d.tipo === 'lugar' && d.lat != null, { lat, lon } = d; if (conLugar && !(typeof lat === 'number' && typeof lon === 'number' && lat > CAJA.la0 && lat < CAJA.la1 && lon > CAJA.lo0 && lon < CAJA.lo1)) throw new Fallo('Ese lugar queda fuera de la zona del mapa.');
  const n = a.telefono.replace(/\D/g, ''); if (a.telefono && (!/^\+?[\d\s()-]+$/.test(a.telefono) || n.length < 8 || n.length > 13)) throw new Fallo('Revisá el teléfono: por ejemplo, 0981 123 456.');
  const todo = Object.values(a).slice(0, 5).join(' '); if (/https?:|www\.|\b[a-z0-9-]+\.(com|net|org|info|py|ly|me)\b/i.test(todo)) throw new Fallo('No se pueden publicar enlaces. Dejá tu teléfono.');
  if (d.tipo !== 'servicio' && /(\d[\s.-]?){9,}|cuenta (bancaria|corriente|de ahorro)|caja de ahorro|\bgiros?\b|tigo money|billetera|transferencia|\bSIPAP\b/i.test(todo)) throw new Fallo('No se publican cuentas, giros ni pedidos de plata.');
  const id = azar(8); await env.DB.prepare('INSERT INTO avisos(id,tipo,categoria,titulo,detalle,zona,nombre,telefono,creado,persona,red,lat,lon) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id, d.tipo, a.categoria, a.titulo, a.detalle, a.zona, a.nombre, a.telefono, ahora(), q.persona, q.red, conLugar ? lat : null, conLugar ? lon : null).run();
  return json({ id }, 201, q.cab);
}
async function denunciar(req, env) {
  const { id } = await cuerpo(req), q = await quien(req, env); await limite(env, 'd:' + q.red, 15, 86400);
  const a = await env.DB.prepare("SELECT id FROM avisos WHERE id=? AND estado='aprobado' AND tipo<>'comunicado'").bind(String(id)).first(); if (!a) throw new Fallo('Ese aviso ya no está.', 404);
  await env.DB.prepare('INSERT OR IGNORE INTO denuncias VALUES(?,?,?)').bind(a.id, q.red, ahora()).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) n FROM denuncias WHERE aviso=?').bind(a.id).first(); if (n >= 3) { await env.DB.prepare("UPDATE avisos SET estado='pendiente' WHERE id=?").bind(a.id).run(); await olvidar(req) }
  return json({ ok: 1 }, 200, q.cab);
}
/* Los reportes de quien vuelve, para preguntarle cómo sigue la zona. Solo con la cookie propia, y nunca crea una. */
async function mios(req, env) {
  const [id, f] = galleta(req, 'vecino').split('.');
  if (!/^[0-9a-f]{32}$/.test(id || '') || !f || !igual(f, await firma(env, 'vecino:' + id)) || await esEquipo(req, env)) return json({ reportes: [] });
  const { results } = await env.DB.prepare("SELECT id,tipo,lat,lon,creado,estado FROM reportes WHERE persona=? AND creado>? ORDER BY creado DESC LIMIT 40").bind(id, hace(240)).all(), L = [];
  if (results.filter(x => x.estado === 'rechazado').length >= 2) return json({ reportes: [] });
  for (const r of results) if (!L.some(x => metros(x, r) < 60)) L.push(r); // de cada lugar, solo lo último que dijo
  return json({ reportes: L.filter(r => r.estado !== 'rechazado' && r.creado < hace(12)).slice(0, 3).map(({ estado, ...r }) => r) });
}
async function borrar(req, env) {
  const { id } = await cuerpo(req), q = await quien(req, env); const r = await env.DB.prepare('DELETE FROM avisos WHERE id=? AND persona=?').bind(String(id), q.persona).run();
  if (!r.meta.changes) throw new Fallo('Solo se puede borrar desde el teléfono que lo publicó.', 403); await olvidar(req); return json({ ok: 1 });
}
async function verFoto(req, env, id) {
  const f = /^[0-9a-f]{32}$/.test(id) ? await env.DB.prepare('SELECT visible FROM fotos WHERE id=?').bind(id).first() : null; if (!f || (!f.visible && !await esEquipo(req, env))) return new Response('No encontrada', { status: 404, headers: { 'cache-control': 'no-store' } });
  const o = await env.FOTOS.get(id, 'stream'); if (!o) return new Response('No encontrada', { status: 404, headers: { 'cache-control': 'no-store' } });
  return new Response(o, { headers: { 'content-type': 'image/jpeg', 'content-disposition': 'inline; filename="foto.jpg"', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'cross-origin-resource-policy': 'same-origin', 'x-robots-tag': 'noindex', 'cache-control': f.visible ? 'public, max-age=3600' : 'no-store' } });
}

/* ---- equipo ---- */
async function entrar(req, env) {
  const { clave } = await cuerpo(req), q = await quien(req, env); await limite(env, 'e:' + q.red, 6, 900);
  const E = equipo(env); if (!Object.keys(E).length) throw new Fallo('Falta configurar las claves del equipo, de 16 caracteres o más.', 503);
  let quienEs = null; if (typeof clave === 'string') { const c = await firma(env, 'c:' + clave); for (const n in E) if (igual(c, await firma(env, 'c:' + E[n]))) quienEs = n }
  if (!quienEs) throw new Fallo('La clave no coincide.', 401);
  const v = String(Math.floor(Date.now() / 1000) + 43200); return json({ nombre: quienEs }, 200, { 'set-cookie': poner(req, 'equipo', v + '.' + quienEs + '.' + await firma(env, 'equipo:' + v + quienEs, E[quienEs]), 43200, 'Strict') });
}
async function cola(env) {
  const { results: R } = await env.DB.prepare("SELECT id,tipo,moja,cm,lat,lon,creado,estado,comentario,persona,red FROM reportes WHERE estado='pendiente' OR (estado='confirmado' AND revisado=0) ORDER BY creado LIMIT 20").all(); // el plan gratis permite 50 consultas por pedido
  const { results: A } = await env.DB.prepare("SELECT a.id,tipo,categoria,titulo,detalle,zona,nombre,telefono,lat,lon,a.creado,(SELECT COUNT(*) FROM denuncias WHERE aviso=a.id) denuncias FROM avisos a WHERE estado='pendiente' ORDER BY a.creado LIMIT 60").all();
  const { results: F } = await env.DB.prepare('SELECT id,reporte FROM fotos WHERE reporte IN (SELECT value FROM json_each(?))').bind(JSON.stringify(R.map(x => x.id))).all();
  const reportes = []; for (const r of R) { const f = F.filter(x => x.reporte === r.id), p = await parecidos(env, r); const { persona, red, ...v } = r; reportes.push({ ...v, fotos: f.map(x => x.id), parecidos: new Set(p.map(x => x.persona)).size }) }
  return json({ reportes, avisos: A });
}
const salir = req => json({ ok: 1 }, 200, { 'set-cookie': poner(req, 'equipo', '', 0, 'Strict') });
async function publicado(env) {
  const [r, a] = await env.DB.batch([env.DB.prepare("SELECT r.id,tipo,cm,lat,lon,r.creado,comentario,por,revisado,(SELECT group_concat(f.id) FROM fotos f WHERE f.reporte=r.id) fotos FROM reportes r WHERE estado='confirmado' ORDER BY r.creado DESC LIMIT 200"), env.DB.prepare("SELECT id,tipo,categoria,titulo,detalle,zona,nombre,telefono,creado,vence,por FROM avisos WHERE estado='aprobado' AND vence>? ORDER BY creado DESC LIMIT 200").bind(ahora())]);
  return json({ reportes: r.results, avisos: a.results });
}
/* Visitas: un número por día, sin guardar quién entró. Cada navegador avisa una vez por día. */
const VISITAS = 'CREATE TABLE IF NOT EXISTS visitas(fecha TEXT PRIMARY KEY, n INTEGER NOT NULL)';
/* Antes del contador: conexiones distintas por día (hora de Paraguay), sacadas el 28/12 del registro de Cloudflare, que se borra a los 7 días. La del 28 llega hasta las 15:08, cuando empezó el contador. */
const VISITAS_VIEJAS = { '2026-12-22': 1089, '2026-12-23': 1542, '2026-12-24': 602, '2026-12-25': 435, '2026-12-26': 444, '2026-12-27': 552, '2026-12-28': 330 };
async function visita(req, env) {
  if (await esEquipo(req, env)) return json({ ok: 1 });
  const { red } = await quien(req, env); await limite(env, 'v:' + red, 60, 86400); // sin mandar la cookie: mirar el mapa no deja ningún código
  await env.DB.batch([env.DB.prepare(VISITAS), env.DB.prepare('INSERT INTO visitas VALUES(?,1) ON CONFLICT(fecha) DO UPDATE SET n=n+1').bind(hoyPy())]);
  return json({ ok: 1 });
}
/* Números para el equipo. "persona IS NOT NULL" deja afuera los puntos que cargó el equipo desde fotos aéreas. No sale ningún dato de quién reportó. */
async function estadisticas(env) {
  const V = 'FROM reportes WHERE persona IS NOT NULL', q = s => env.DB.prepare(s);
  const [, dias, total, puntos, fotos, avisos, por, visitas] = (await env.DB.batch([q(VISITAS),
    q(`SELECT date(creado,'-3 hours') fecha,COUNT(*) n,COUNT(DISTINCT persona) personas ${V} GROUP BY 1 ORDER BY 1 DESC LIMIT 120`),
    q(`SELECT COUNT(*) n,COUNT(DISTINCT persona) personas,COALESCE(SUM(estado='confirmado'),0) confirmados,COALESCE(SUM(estado='pendiente'),0) pendientes,COALESCE(SUM(estado='rechazado'),0) rechazados,(SELECT COUNT(*) FROM reportes WHERE persona IS NULL) equipo ${V}`),
    q(`SELECT lat,lon ${V} AND estado<>'rechazado' ORDER BY creado DESC LIMIT 5000`), q('SELECT COUNT(*) n FROM fotos'),
    q("SELECT tipo,COUNT(*) n FROM avisos WHERE estado='aprobado' AND vence>strftime('%Y-%m-%dT%H:%M:%fZ','now') GROUP BY tipo"),
    q(`SELECT por,SUM(estado='confirmado') aprobados,SUM(estado='rechazado') rechazados ${V} AND por IS NOT NULL GROUP BY por ORDER BY COUNT(*) DESC`),
    q('SELECT fecha,n FROM visitas ORDER BY fecha DESC LIMIT 120')])).map(x => x.results);
  const suma = { ...VISITAS_VIEJAS }; for (const v of visitas) suma[v.fecha] = (suma[v.fecha] || 0) + v.n;
  const todas = Object.entries(suma).sort((a, b) => b[0].localeCompare(a[0])).map(([fecha, n]) => ({ fecha, n }));
  return json({ dias, total: total[0], puntos: puntos.map(p => [p.lat, p.lon]), fotos: fotos[0].n, avisos: Object.fromEntries(avisos.map(a => [a.tipo, a.n])), por, visitas: todas });
}
async function decidir(req, env, yo) {
  const { clase, id, accion } = await cuerpo(req); if (!['aprobar', 'rechazar', 'sinfoto'].includes(accion) || typeof id !== 'string') throw new Fallo('Acción no válida.');
  if (clase === 'aviso') await env.DB.batch(accion === 'aprobar' ? [env.DB.prepare("UPDATE avisos SET estado='aprobado',vence=COALESCE(vence,?),por=? WHERE id=?").bind(hace(-24 * DIAS_AVISO), yo, id), env.DB.prepare('DELETE FROM denuncias WHERE aviso=?').bind(id)] : [env.DB.prepare("UPDATE avisos SET estado='rechazado',por=? WHERE id=?").bind(yo, id)]);
  else if (clase === 'reporte') {
    if (accion === 'aprobar') await env.DB.batch([env.DB.prepare("UPDATE reportes SET estado='confirmado',revisado=2,por=? WHERE id=?").bind(yo, id), env.DB.prepare('UPDATE fotos SET visible=1 WHERE reporte=?').bind(id)]);
    else { const { results: f } = await env.DB.prepare('SELECT id FROM fotos WHERE reporte=?').bind(id).all(); await Promise.all(f.map(x => env.FOTOS.delete(x.id))); await env.DB.batch([env.DB.prepare('DELETE FROM fotos WHERE reporte=?').bind(id), env.DB.prepare("UPDATE reportes SET estado=?,revisado=2,comentario='',por=? WHERE id=?").bind(accion === 'rechazar' ? 'rechazado' : 'confirmado', yo, id)]) }
  } else throw new Fallo('Acción no válida.');
  await olvidar(req); return json({ ok: 1 });
}
async function nivel(req, env) {
  const { fecha, nivel: n, hora = '07:00' } = await cuerpo(req); if (!/^\d{4}-\d\d-\d\d$/.test(fecha) || fecha > hoyPy() || typeof n !== 'number' || !(n >= -3 && n <= 13)) throw new Fallo('Revisá la fecha y el nivel.');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) throw new Fallo('Poné la hora de la lectura.'); if (Date.parse(`${fecha}T${hora}:00-03:00`) > Date.now() + 3e5) throw new Fallo('Esa hora todavía no llegó. Revisá la fecha y la hora.');
  /* se guardan todas las lecturas del día; el mapa usa la más tardía */
  await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO lecturas SELECT fecha,'07:00',nivel FROM niveles WHERE fecha=?1 AND NOT EXISTS(SELECT 1 FROM lecturas WHERE fecha=?1)").bind(fecha),
    env.DB.prepare('INSERT INTO lecturas VALUES(?,?,?) ON CONFLICT(fecha,hora) DO UPDATE SET nivel=excluded.nivel').bind(fecha, hora, n),
    env.DB.prepare("INSERT INTO niveles SELECT fecha,nivel,'equipo' FROM lecturas WHERE fecha=? ORDER BY hora DESC LIMIT 1 ON CONFLICT(fecha) DO UPDATE SET nivel=excluded.nivel,origen='equipo'").bind(fecha)]); await olvidar(req); try { await guardarCopia(env) } catch (e) { console.error('copia: ' + e.message) } return json({ ok: 1 });
}
/* Copia de un comunicado de una institución. Lo carga el equipo, siempre con vencimiento. */
async function comunicado(req, env, yo) {
  const d = await cuerpo(req), inst = texto(d.institucion, 60, 3, 'la institución'), titulo = texto(d.titulo, 110, 5, 'el título'), detalle = texto(d.detalle, 400, 5, 'el detalle'); let link = '';
  if (d.enlace) { try { const l = new URL(String(d.enlace).trim()); if (l.protocol !== 'https:' || l.username || l.href.length > 500) throw 0; link = l.href } catch { throw new Fallo('El enlace tiene que empezar con https://') } }
  const h = String(d.hasta || ''), fin = /^\d{4}-\d\d-\d\d$/.test(h) ? Date.parse(h + 'T00:00:00-03:00') + 864e5 : NaN; if (!(fin > Date.now() && fin < Date.now() + 31 * 864e5)) throw new Fallo('Elegí hasta qué día se muestra, dentro de los próximos 30 días.');
  const id = azar(8); await env.DB.prepare("INSERT INTO avisos(id,tipo,categoria,titulo,detalle,zona,nombre,telefono,creado,vence,estado,por) VALUES(?,'comunicado',?,?,?,?,'','',?,?,'aprobado',?)").bind(id, inst, titulo, detalle, link, ahora(), new Date(fin).toISOString(), yo).run();
  await olvidar(req); return json({ id }, 201);
}
async function limpiar(env) {
  await env.DB.batch([env.DB.prepare('UPDATE reportes SET red=NULL WHERE creado<? AND red IS NOT NULL').bind(hace(168)), env.DB.prepare('UPDATE avisos SET red=NULL WHERE creado<? AND red IS NOT NULL').bind(hace(168)), env.DB.prepare('DELETE FROM denuncias WHERE creado<?').bind(hace(168)), env.DB.prepare('DELETE FROM limites WHERE vence<?').bind(Math.floor(Date.now() / 1000)),
    env.DB.prepare("DELETE FROM reportes WHERE estado='rechazado' AND creado<?").bind(hace(720)), env.DB.prepare("DELETE FROM avisos WHERE (vence IS NOT NULL AND vence<?) OR (estado='rechazado' AND creado<?)").bind(hace(168), hace(168))]);
}

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url), p = u.pathname;
    const vecino = req.method === 'GET' && p === '/api/estado' && !galleta(req, 'equipo');
    try {
      if (vecino) { const g = await caches.default.match(new Request(new URL('/api/estado', req.url).href)); if (g) return g } // sin tocar la base
      await preparar(env); ctx.waitUntil(ponerAlDia(env));
      if (req.method === 'GET') {
        if (p === '/api/estado') return await estado(req, env, ctx);
        if (p === '/api/mios') return await mios(req, env);
        if (p.startsWith('/foto/')) return await verFoto(req, env, p.slice(6));
        if (p === '/api/equipo/cola') { if (!await esEquipo(req, env)) throw new Fallo('Entrá con la clave del equipo.', 401); return await cola(env) }
        if (p === '/api/equipo/copias') { if (!await esEquipo(req, env)) throw new Fallo('Entrá con la clave del equipo.', 401); return json({ copias: (await env.DB.prepare('SELECT * FROM copias ORDER BY hecho DESC LIMIT 400').all()).results.reverse().map(c => ({ ...c, dias: JSON.parse(c.dias) })) }) }
        if (p === '/api/equipo/estadisticas') { if (!await esEquipo(req, env)) throw new Fallo('Entrá con la clave del equipo.', 401); return await estadisticas(env) }
        if (p === '/api/equipo/publicado') { if (!await esEquipo(req, env)) throw new Fallo('Entrá con la clave del equipo.', 401); return await publicado(env) }
      } else if (req.method === 'POST') {
        if (req.headers.get('origin') !== u.origin) throw new Fallo('Pedido no permitido.', 403); // nada desde otras páginas
        const pub = { '/api/reportes': reportar, '/api/avisos': avisar, '/api/avisos/denunciar': denunciar, '/api/avisos/borrar': borrar, '/api/equipo/entrar': entrar, '/api/visita': visita }[p]; if (pub) { const res = await pub(req, env); if (p === '/api/reportes' || p === '/api/avisos') ctx.waitUntil(avisarEquipo(env, u.origin).then(x => console.log('correo: ' + x))); return res }
        const eq = { '/api/equipo/decidir': decidir, '/api/equipo/nivel': nivel, '/api/equipo/comunicado': comunicado, '/api/equipo/salir': salir }[p]; if (eq) { const yo = await esEquipo(req, env); if (!yo) throw new Fallo('Entrá con la clave del equipo.', 401); return await eq(req, env, yo) }
      }
      throw new Fallo('No encontrado.', 404);
    } catch (e) { if (e instanceof Fallo) return json({ error: e.message }, e.s); console.error(`${req.method} ${p}: ${e.message}`, e); if (vecino) { const g = await respaldo(req).catch(() => null); if (g) return g } return json({ error: 'Algo falló de nuestro lado. Probá de nuevo en un minuto.' }, 500) }
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil((async () => { await preparar(env); await ponerAlDia(env); if (ev.cron !== '*/15 * * * *') { console.log(JSON.stringify(await actualizar(env, BASE))); await limpiar(env) } try { console.log('copia: ' + await guardarCopia(env)) } catch (e) { console.error('copia: ' + e.message) } console.log('correo: ' + await avisarEquipo(env, env.SITIO)) })()) },
};
