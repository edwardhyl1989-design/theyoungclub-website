alter table tyc_hidden_board.chat_visitors add column display_name text
  check (char_length(display_name) between 1 and 40);
alter table tyc_hidden_board.chat_messages add column sender_name text
  check (char_length(sender_name) between 1 and 40);

create function public.tyc_hidden_board_chat(
  p_token text, p_visitor text, p_action text, p_body text, p_name text
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  result jsonb;
  entered_name text := regexp_replace(coalesce(p_name, ''), '[[:space:]]+', ' ', 'g');
  current_visitor bigint;
  names jsonb;
  messages jsonb;
begin
  entered_name := btrim(entered_name);
  if p_action is distinct from 'leave' and char_length(entered_name) not between 1 and 40 then
    return jsonb_build_object('error', 'invalid');
  end if;

  result := public.tyc_hidden_board_chat(p_token, p_visitor, p_action, p_body);
  if result ? 'error' or p_action = 'leave' then return result; end if;

  current_visitor := (result->>'visitor')::bigint;
  update tyc_hidden_board.chat_visitors as v set display_name = entered_name
  where v.id = current_visitor and v.display_name is distinct from entered_name;

  if p_action = 'send' then
    -- The original chat function locks the visitor's row through the transaction.
    update tyc_hidden_board.chat_messages
    set sender_name = entered_name
    where id = (select max(id) from tyc_hidden_board.chat_messages where visitor_number = current_visitor);
  end if;

  select coalesce(jsonb_object_agg(v.id, v.display_name), '{}'::jsonb) into names
  from jsonb_array_elements_text(result->'online') as online(id)
  join tyc_hidden_board.chat_visitors v on v.id = online.id::bigint
  where v.display_name is not null;
  result := result || jsonb_build_object('names', names);

  if jsonb_typeof(result->'messages') = 'array' then
    select coalesce(jsonb_agg(m.value || jsonb_build_object('sender_name', c.sender_name) order by m.ordinality), '[]'::jsonb)
    into messages
    from jsonb_array_elements(result->'messages') with ordinality as m(value, ordinality)
    join tyc_hidden_board.chat_messages c on c.id = (m.value->>'id')::bigint;
    result := result || jsonb_build_object('messages', messages);
  end if;
  return result;
end;
$$;

revoke all on function public.tyc_hidden_board_chat(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.tyc_hidden_board_chat(text,text,text,text,text) to anon, authenticated;
