create function public.uso_fotos_resgatiticos() returns bigint
language sql stable security invoker set search_path = ''
as $$
 select case when count(*)=count(metadata->>'size') then coalesce(sum((metadata->>'size')::bigint),0)::bigint end
 from storage.objects where bucket_id='resgatiticos-fotos'
$$;
revoke all on function public.uso_fotos_resgatiticos() from public, anon, authenticated;
grant execute on function public.uso_fotos_resgatiticos() to service_role;
