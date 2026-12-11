-- =====================================================================
-- 0006 · Deshace 0005
--
-- 0005 daba a service_role permiso para lanzar resolver() porque el plan era
-- cargar los datos con la clave secreta. Al final la carga se hace con SQL de
-- administrador (supabase/seed/cargar_desde_web.sql), sin clave secreta, así
-- que ese permiso sobra: mínimo privilegio, solo el administrador la ejecuta.
-- =====================================================================
revoke execute on function resolver(), construir_interacciones(), construir_consentimientos(),
  fusionar(bigint, bigint, smallint, text, text, text) from service_role;
