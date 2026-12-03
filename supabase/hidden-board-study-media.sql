create table tyc_hidden_board.post_images (
  post_id uuid primary key references tyc_hidden_board.entries(id) on delete cascade,
  image bytea not null check (
    octet_length(image) between 24 and 262144
    and substring(image from 1 for 4) = decode('52494646', 'hex')
    and substring(image from 9 for 4) = decode('57454250', 'hex')
  )
);

create function tyc_hidden_board.decode_post_image(p_image text)
returns bytea language plpgsql immutable strict set search_path = ''
as $$
declare
  decoded bytea;
begin
  if length(p_image) > 349528 or p_image !~ '^[A-Za-z0-9+/]+={0,2}$' then
    return null;
  end if;
  decoded := decode(p_image, 'base64');
  if octet_length(decoded) between 24 and 262144
    and substring(decoded from 1 for 4) = decode('52494646', 'hex')
    and substring(decoded from 9 for 4) = decode('57454250', 'hex') then
    return decoded;
  end if;
  return null;
exception when invalid_parameter_value or invalid_text_representation then
  return null;
end;
$$;

create function public.tyc_hidden_board_action_v3(
  p_token text, p_guest text, p_action text, p_id uuid default null,
  p_title text default null, p_body text default null, p_name text default null,
  p_offset integer default 0, p_category text default null,
  p_image text default null, p_remove_image boolean default false
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  result jsonb;
  image_data bytea;
  image_post uuid;
begin
  result := public.tyc_hidden_board_action_v2(
    p_token, p_guest, p_action, p_id, p_title, p_body, p_name, p_offset, p_category
  );
  if result ? 'error' then return result; end if;

  if p_action = 'read' then
    select image into image_data from tyc_hidden_board.post_images where post_id = p_id;
    if found then
      return jsonb_set(result, '{post,image}', to_jsonb(replace(encode(image_data, 'base64'), chr(10), '')));
    end if;
  elsif p_action in ('post', 'edit') and (p_image is not null or p_remove_image) then
    image_post := coalesce((result->>'id')::uuid, p_id);
    if not exists (select 1 from tyc_hidden_board.entries where id = image_post and parent_id is null) then
      raise sqlstate 'P4101';
    end if;
    if p_image is not null then
      image_data := tyc_hidden_board.decode_post_image(p_image);
      if image_data is null then raise sqlstate 'P4101'; end if;
      insert into tyc_hidden_board.post_images (post_id, image) values (image_post, image_data)
      on conflict (post_id) do update set image = excluded.image;
    else
      delete from tyc_hidden_board.post_images where post_id = image_post;
    end if;
  end if;
  return result;
exception when sqlstate 'P4101' then
  return jsonb_build_object('error', 'invalid_image');
end;
$$;

revoke all on function public.tyc_hidden_board_action_v3(text,text,text,uuid,text,text,text,integer,text,text,boolean)
  from public, anon, authenticated;
grant execute on function public.tyc_hidden_board_action_v3(text,text,text,uuid,text,text,text,integer,text,text,boolean)
  to anon, authenticated;

create table tyc_hidden_board.daily_study_posts (
  study_date date primary key,
  post_id uuid references tyc_hidden_board.entries(id) on delete set null
);

create function tyc_hidden_board.publish_daily_study(
  p_date date, p_title text, p_body text, p_image text default null
)
returns jsonb language plpgsql set search_path = ''
as $$
declare
  categories constant text[] := array['professional', 'coaching', 'science', 'assessment', 'technique', 'programming'];
  day_number integer := extract(isodow from p_date);
  category text;
  published_id uuid;
  image_data bytea;
begin
  if p_date is null or nullif(btrim(p_title), '') is null or nullif(btrim(p_body), '') is null then
    raise exception 'Date, title, and body are required';
  end if;
  if day_number = 7 then
    day_number := 1 + mod(extract(week from p_date)::integer - 1, 6);
  end if;
  category := categories[day_number];
  if p_image is not null then
    image_data := tyc_hidden_board.decode_post_image(p_image);
    if image_data is null then raise exception 'Invalid WebP image'; end if;
  end if;

  insert into tyc_hidden_board.daily_study_posts (study_date) values (p_date)
  on conflict do nothing;
  if not found then
    select post_id into published_id from tyc_hidden_board.daily_study_posts where study_date = p_date;
    return jsonb_build_object('id', published_id, 'category', category, 'status', 'already_published');
  end if;
  insert into tyc_hidden_board.entries (guest_hash, author_name, title, body, category)
  values (extensions.gen_random_bytes(32), 'NASM CPT Study', btrim(p_title), btrim(p_body), category)
  returning id into published_id;
  if image_data is not null then
    insert into tyc_hidden_board.post_images (post_id, image) values (published_id, image_data);
  end if;
  update tyc_hidden_board.daily_study_posts set post_id = published_id where study_date = p_date;
  return jsonb_build_object('id', published_id, 'category', category, 'status', 'published');
end;
$$;
revoke all on function tyc_hidden_board.decode_post_image(text) from public, anon, authenticated;
revoke all on function tyc_hidden_board.publish_daily_study(date,text,text,text) from public, anon, authenticated;
