CREATE TABLE reportes(id TEXT PRIMARY KEY, tipo TEXT NOT NULL, moja INTEGER NOT NULL, cm INTEGER, lat REAL NOT NULL, lon REAL NOT NULL, fecha TEXT NOT NULL, creado TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendiente', revisado INTEGER NOT NULL DEFAULT 0, comentario TEXT NOT NULL DEFAULT '', persona TEXT, red TEXT, por TEXT);
CREATE INDEX r_estado ON reportes(estado, creado);
CREATE INDEX r_lugar ON reportes(creado, moja, lat);
CREATE INDEX r_persona ON reportes(persona);
CREATE TABLE fotos(id TEXT PRIMARY KEY, reporte TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 0, creado TEXT NOT NULL);
CREATE INDEX f_rep ON fotos(reporte);
CREATE TABLE avisos(id TEXT PRIMARY KEY, tipo TEXT NOT NULL, categoria TEXT NOT NULL, titulo TEXT NOT NULL, detalle TEXT NOT NULL, zona TEXT NOT NULL, nombre TEXT NOT NULL, telefono TEXT NOT NULL,
  creado TEXT NOT NULL, vence TEXT, estado TEXT NOT NULL DEFAULT 'pendiente', persona TEXT, red TEXT, lat REAL, lon REAL, por TEXT);
CREATE INDEX a_estado ON avisos(estado, vence);
CREATE TABLE denuncias(aviso TEXT NOT NULL, red TEXT NOT NULL, creado TEXT NOT NULL, PRIMARY KEY(aviso, red));
CREATE TABLE niveles(fecha TEXT PRIMARY KEY, nivel REAL NOT NULL, origen TEXT NOT NULL);
CREATE TABLE config(clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE limites(clave TEXT PRIMARY KEY, n INTEGER NOT NULL, vence INTEGER NOT NULL);
