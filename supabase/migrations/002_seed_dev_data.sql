-- BoligVagt DK – seed dev data (STEP 9)
-- Idempotent: kan køres flere gange uden at lave dubletter (on conflict do nothing).
-- Matcher seed-data i backend/src/data/seedData.ts.

-- Dev-bruger (stabil UUID).
insert into users (id, email)
values ('00000000-0000-0000-0000-000000000001', 'dev@boligvagt.local')
on conflict (email) do nothing;

insert into profiles (user_id, display_name)
values ('00000000-0000-0000-0000-000000000001', 'Dev Bruger')
on conflict (user_id) do nothing;

insert into notification_preferences (user_id)
values ('00000000-0000-0000-0000-000000000001')
on conflict (user_id) do nothing;

-- Datakilder.
insert into data_sources (id, name, enabled, mode) values
  ('boligsiden', 'Boligsiden Mock', true, 'mock'),
  ('manual', 'Manuel', true, 'mock')
on conflict (id) do nothing;

-- Drømmehuse (unik på user_id + normalized_key).
insert into dream_homes
  (user_id, display_name, street_name, house_number, postal_code, city, municipality, normalized_key, priority, active, current_status)
values
  ('00000000-0000-0000-0000-000000000001', 'Huset i Sall', 'Skolevangsvej', '190', '8450', 'Sall', 'Favrskov', 'skolevangsvej|190|8450', 'high', true, 'not_for_sale'),
  ('00000000-0000-0000-0000-000000000001', 'Villa i Randers SØ', 'Søndergade', '12', '8960', 'Randers SØ', 'Randers', 'soendergade|12|8960', 'normal', true, 'not_for_sale')
on conflict (user_id, normalized_key) do nothing;

-- Saved search.
insert into saved_searches (id, user_id, name, area, property_type, max_price, active)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Villa i Randers', 'Randers', array['villa'], 3500000, true)
on conflict (id) do nothing;

-- Et par mock-listings.
insert into property_listings
  (source, external_id, title, street_name, house_number, postal_code, city, municipality, price, living_area, plot_area, property_type, build_year, estate_agent, url, status)
values
  ('boligsiden', 'skolevangsvej-190-8450-sall', 'Drømmehus på landet ved Sall', 'Skolevangsvej', '190', '8450', 'Sall', 'Favrskov', 2795000, 164, 2480, 'villa', 1979, 'John Frandsen Hammel', 'https://www.boligsiden.dk/tilsalg/villa/skolevangsvej-190-8450-sall', 'ny'),
  ('boligsiden', 'soendergade-12-8960', 'Charmerende villa med stor have', 'Søndergade', '12', '8960', 'Randers SØ', 'Randers', 2545000, 148, 815, 'villa', 1972, 'home Randers', 'https://www.boligsiden.dk/tilsalg/villa/soendergade-12-8960-randers-soe', 'ny')
on conflict (source, external_id) do nothing;
