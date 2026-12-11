-- Prueba de las reglas de etapa (docs/decisiones.md §4) y del consentimiento
-- vigente. Se ejecuta dentro de una transacción y se deshace: no deja datos.
-- Resultado esperado (con fecha de referencia 2026-06-30):
--   T potencial              0 compras            -> potencial
--   T nuevo                  1 compra, hace 3 m   -> nuevo
--   T desactivado            1 compra, hace 7 m   -> desactivado
--   T habitual               3 compras en 6 m     -> habitual  (2 líneas del mismo pedido = 1 compra)
--   T dormido                3 compras, última hace 10 m -> dormido
--   T ocasional              2 compras            -> ocasional
--   T 3 antiguas recientes   3 compras, última hace 8 m  -> ocasional (aún no llega a 9 m)
--   Consentimiento: otorgado en 2025 y retirado en 2026 -> permiso_email = false
begin;
update ajustes set fecha_referencia = '2026-06-30';
with l as (
  insert into lector (nombre) values
   ('T potencial'),('T nuevo'),('T desactivado'),('T habitual'),('T dormido'),('T ocasional'),('T 3 antiguas recientes')
  returning lector_id, nombre)
insert into interaccion (lector_id, fecha, tipo, transaccion_id, importe_eur, fuente, fila_origen_id)
select l.lector_id, v.fecha::timestamptz, 'compra_web', v.tx, 10, 'test', v.tx||'-'||v.n
from l join (values
  ('T nuevo','2026-04-01','a',1),
  ('T desactivado','2025-12-01','b',1),
  ('T habitual','2026-02-01','c1',1),('T habitual','2026-03-01','c2',1),('T habitual','2026-06-01','c3',1),
  ('T habitual','2026-06-01','c3',2),
  ('T dormido','2024-01-01','d1',1),('T dormido','2024-03-01','d2',1),('T dormido','2025-09-01','d3',1),
  ('T ocasional','2026-01-01','e1',1),('T ocasional','2026-05-01','e2',1),
  ('T 3 antiguas recientes','2025-01-01','f1',1),('T 3 antiguas recientes','2025-02-01','f2',1),('T 3 antiguas recientes','2025-11-01','f3',1)
) as v(nombre,fecha,tx,n) on v.nombre = l.nombre;
insert into consentimiento (lector_id, canal, estado, origen, fecha, fuente, fila_origen_id)
select lector_id, 'email', 'otorgado', 'web', '2025-01-01', 'test', 'c'||lector_id from lector where nombre='T habitual';
insert into consentimiento (lector_id, canal, estado, origen, fecha, fuente, fila_origen_id)
select lector_id, 'email', 'retirado', 'web', '2026-01-01', 'test', 'r'||lector_id from lector where nombre='T habitual';
select nombre, compras, compras_6m, etapa, permiso_email, canal_contacto from v_lector order by lector_id;
rollback;
