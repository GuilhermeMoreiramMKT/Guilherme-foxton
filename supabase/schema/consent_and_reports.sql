-- Changes applied through Supabase MCP; no retention/deletion schedule enabled.
create function public.customer_event_consent_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 perform id from public.customer_profiles where id=new.profile_id and behavior_consent=true for update;
 if not found then return null; end if;
 return new;
end;
$$;
revoke all on function public.customer_event_consent_guard() from public,anon,authenticated;
grant execute on function public.customer_event_consent_guard() to service_role;
create trigger customer_event_consent before insert on public.customer_events
for each row execute function public.customer_event_consent_guard();
create view public.customer_journey_report with(security_invoker=true) as
select p.id,p.preferences->>'name' as name,p.preferences,p.behavior_consent,p.created_at,p.last_seen_at,
 count(e.id) filter(where e.event_type='visit') as visits,
 count(e.id) filter(where e.event_type='product_view') as product_views,
 count(e.id) filter(where e.event_type='product_interest') as interests,
 count(e.id) filter(where e.event_type='contact_click') as contact_clicks
from public.customer_profiles p left join public.customer_events e on e.profile_id=p.id
group by p.id;
revoke all on public.customer_journey_report from anon,authenticated;
grant select on public.customer_journey_report to service_role;
