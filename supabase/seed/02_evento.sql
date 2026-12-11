-- Generado por scripts/csv-a-sql.mjs: 28 filas
set timezone = 'Europe/Madrid';
insert into evento (evento_id, tipo, titulo, autor, fecha) values
('EV016', 'presentacion', 'Presentación · Gloria Ibarrola', 'Gloria Ibarrola', '2024-03-18 19:00'),
('EV025', 'presentacion', 'Presentación · Adela Quintanar', 'Adela Quintanar', '2024-03-24 19:00'),
('EV027', 'club', 'Club de lectura · Gloria Ibarrola', 'Gloria Ibarrola', '2024-05-13 19:00'),
('EV008', 'club', 'Club de lectura · Gloria Ibarrola', 'Gloria Ibarrola', '2024-07-21 19:00'),
('EV017', 'presentacion', 'Presentación · Nerea Villalbilla', 'Nerea Villalbilla', '2024-09-07 19:00'),
('EV026', 'presentacion', 'Presentación · Héctor Valcárcel', 'Héctor Valcárcel', '2024-09-17 19:00'),
('EV015', 'club', 'Club de lectura · Héctor Valcárcel', 'Héctor Valcárcel', '2024-11-18 19:00'),
('EV003', 'firma', 'Firma · Adela Quintanar', 'Adela Quintanar', '2024-11-23 19:00'),
('EV019', 'club', 'Club de lectura · Héctor Valcárcel', 'Héctor Valcárcel', '2024-12-05 19:00'),
('EV028', 'club', 'Club de lectura · Irene Lasheras', 'Irene Lasheras', '2025-02-07 19:00'),
('EV014', 'club', 'Club de lectura · Elvira Sotomayor', 'Elvira Sotomayor', '2025-02-14 19:00'),
('EV005', 'club', 'Club de lectura · Irene Lasheras', 'Irene Lasheras', '2025-02-25 19:00'),
('EV012', 'presentacion', 'Presentación · Fermín Albacete', 'Fermín Albacete', '2025-03-14 19:00'),
('EV004', 'firma', 'Firma · Irene Lasheras', 'Irene Lasheras', '2025-03-25 19:00'),
('EV013', 'club', 'Club de lectura · Elvira Sotomayor', 'Elvira Sotomayor', '2025-04-08 19:00'),
('EV001', 'presentacion', 'Presentación · Celia Montoro', 'Celia Montoro', '2025-05-24 19:00'),
('EV002', 'presentacion', 'Presentación · Mateo Carrascal', 'Mateo Carrascal', '2025-07-02 19:00'),
('EV020', 'firma', 'Firma · Lorena Aguirrebeña', 'Lorena Aguirrebeña', '2025-09-08 19:00'),
('EV024', 'presentacion', 'Presentación · Pilar Zurbano', 'Pilar Zurbano', '2025-09-09 19:00'),
('EV021', 'presentacion', 'Presentación · Joaquín Berrocal', 'Joaquín Berrocal', '2025-10-07 19:00'),
('EV009', 'presentacion', 'Presentación · Gloria Ibarrola', 'Gloria Ibarrola', '2026-01-01 19:00'),
('EV007', 'firma', 'Firma · Bruno Escalante', 'Bruno Escalante', '2026-03-29 19:00'),
('EV011', 'firma', 'Firma · Joaquín Berrocal', 'Joaquín Berrocal', '2026-03-29 19:00'),
('EV022', 'firma', 'Firma · Lorena Aguirrebeña', 'Lorena Aguirrebeña', '2026-04-05 19:00'),
('EV018', 'firma', 'Firma · Adela Quintanar', 'Adela Quintanar', '2026-04-23 19:00'),
('EV010', 'presentacion', 'Presentación · Joaquín Berrocal', 'Joaquín Berrocal', '2026-06-08 19:00'),
('EV023', 'firma', 'Firma · Joaquín Berrocal', 'Joaquín Berrocal', '2026-07-12 19:00'),
('EV006', 'club', 'Club de lectura · Damián Urquiza', 'Damián Urquiza', '2026-08-01 19:00')
on conflict do nothing;
reset timezone;
