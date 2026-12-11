-- =====================================================================
-- 0005 · Quién puede lanzar la resolución
--
-- En 0004 se quitó el permiso de ejecutar resolver() a "public", y con él
-- también al rol de servicio (service_role), que lo tenía a través de public.
-- El script de carga (scripts/cargar-supabase.mjs) usa la clave secreta, que
-- actúa como service_role, así que se le devuelve el permiso SOLO a él.
-- La web (anon) sigue sin poder ejecutarla.
-- =====================================================================
grant execute on function resolver(), construir_interacciones(), construir_consentimientos(),
  fusionar(bigint, bigint, smallint, text, text, text) to service_role;
