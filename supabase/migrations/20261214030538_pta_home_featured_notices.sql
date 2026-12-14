alter table public.pta_topics add column if not exists home_featured_notice boolean not null default false;
alter table public.pta_topic_public_previews add column if not exists home_featured_notice boolean not null default false;
alter table public.pta_topic_public_previews add column if not exists notice_expires_at timestamptz;

create or replace function tyc_private.pta_guard_home_featured_notice()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if new.home_featured_notice and (tg_op = 'INSERT' or new.home_featured_notice is distinct from old.home_featured_notice) then
  if not coalesce(public.tyc_has_staff_scope('community'),false) then
   raise exception 'Only community administrators may feature notices on Home';
  end if;
 end if;
 if tg_op = 'UPDATE' and old.home_featured_notice and new.home_featured_notice is distinct from old.home_featured_notice
    and not coalesce(public.tyc_has_staff_scope('community'),false) then
  raise exception 'Only community administrators may remove featured notices from Home';
 end if;
 if not coalesce(new.is_notice,false) or not coalesce(new.public_preview_enabled,false) or new.is_hidden or new.is_deleted then
  new.home_featured_notice := false;
 end if;
 return new;
end;
$$;
revoke execute on function tyc_private.pta_guard_home_featured_notice() from public, anon, authenticated;
create trigger zz_pta_guard_home_featured_notice before insert or update on public.pta_topics
for each row execute function tyc_private.pta_guard_home_featured_notice();

create or replace function public.pta_topic_public_preview_sync()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if TG_OP='DELETE' then delete from public.pta_topic_public_previews where topic_id=OLD.id; return OLD; end if;
 if NEW.public_preview_enabled and not NEW.is_deleted and not NEW.is_hidden then
 insert into public.pta_topic_public_previews(topic_id,title,category,preview_text,published_at,updated_at,community_language,is_notice,home_featured_notice,notice_expires_at)
 values(NEW.id,NEW.title,NEW.category,btrim(NEW.public_preview_text),NEW.created_at,now(),NEW.community_language,coalesce(NEW.is_notice,false),NEW.home_featured_notice,NEW.notice_expires_at)
 on conflict(topic_id) do update set title=excluded.title,category=excluded.category,preview_text=excluded.preview_text,updated_at=now(),community_language=excluded.community_language,is_notice=excluded.is_notice,home_featured_notice=excluded.home_featured_notice,notice_expires_at=excluded.notice_expires_at;
 else delete from public.pta_topic_public_previews where topic_id=NEW.id; end if;
 return NEW;
end;
$$;
update public.pta_topic_public_previews p set notice_expires_at=t.notice_expires_at from public.pta_topics t where t.id=p.topic_id and t.is_notice;
notify pgrst, 'reload schema';