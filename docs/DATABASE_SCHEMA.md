# BoligVagt DK – Database-skema (forslag)

> Forslag til **PostgreSQL / Supabase**. Dette er dokumentation til en fremtidig
> backend – det er **ikke** oprettet endnu. Appen kører lokalt på AsyncStorage.
>
> Konventioner: `uuid` primærnøgler (`default gen_random_uuid()`),
> `timestamptz` for tidsstempler, `snake_case` kolonner.

## Tabeller

### users
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | (Supabase: = auth.users.id) |
| email | text unique not null | |
| created_at | timestamptz default now() | |
| updated_at | timestamptz default now() | |

### profiles
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users(id) | unique |
| display_name | text | |
| phone | text | til evt. SMS |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### dream_homes
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users(id) | |
| display_name | text | kælenavn |
| street_name | text not null | |
| house_number | text not null | |
| postal_code | text not null | |
| city | text | |
| municipality | text | |
| normalized_key | text not null | vejnavn\|husnr\|postnr |
| latitude | double precision | |
| longitude | double precision | |
| note | text | |
| dream_reason | text | |
| priority | text check (priority in ('low','normal','high')) | |
| active | boolean default true | |
| current_status | text check (current_status in ('not_for_sale','possibly_for_sale','for_sale','inactive')) | |
| last_checked_at | timestamptz | |
| last_matched_at | timestamptz | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### saved_searches
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users(id) | |
| name | text not null | |
| area | text | |
| postal_code | text | |
| min_price | integer | |
| max_price | integer | |
| min_living_area | integer | |
| max_living_area | integer | |
| property_type | text[] | flere typer (tom = alle) |
| build_year_from | integer | |
| build_year_to | integer | |
| active | boolean default true | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### property_listings
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| source | text not null | fx 'boligsiden' |
| external_id | text | kildens eget id |
| title | text | |
| address | text | |
| street_name | text | |
| house_number | text | |
| postal_code | text | |
| city | text | |
| municipality | text | |
| price | integer | |
| previous_price | integer | |
| living_area | integer | |
| plot_area | integer | |
| property_type | text | |
| build_year | integer | |
| estate_agent | text | |
| url | text | |
| status | text | 'ny'/'aktiv'/'ikke_til_salg' |
| first_seen_at | timestamptz | |
| last_seen_at | timestamptz | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### property_matches
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users(id) | |
| dream_home_id | uuid FK → dream_homes(id) | nullable |
| saved_search_id | uuid FK → saved_searches(id) | nullable |
| listing_id | uuid FK → property_listings(id) | |
| match_type | text check (match_type in ('address','search')) | |
| match_reason | text | |
| score | integer | 0-100 |
| status | text | 'ny'/'aktiv'/'ikke_til_salg' |
| is_dream_home | boolean default false | |
| first_seen_at | timestamptz | |
| last_seen_at | timestamptz | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

### notification_logs
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users(id) | |
| type | text | 'dream_home_for_sale'/'search_match'/'scan_completed'/'system' |
| title | text | |
| message | text | |
| channels | jsonb | {app,email,sms} |
| channel_results | jsonb | {app,email,sms: status} |
| related_dream_home_id | uuid | |
| related_match_id | uuid | |
| related_listing_id | uuid | |
| read | boolean default false | |
| created_at | timestamptz | |

### dream_home_status_history
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users(id) | |
| dream_home_id | uuid FK → dream_homes(id) | |
| old_status | text | |
| new_status | text | |
| reason | text | |
| related_listing_id | uuid | |
| created_at | timestamptz | |

### price_history
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| listing_id | uuid FK → property_listings(id) | |
| source | text | |
| old_price | integer | |
| new_price | integer | |
| changed_at | timestamptz | |

### scan_runs
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| started_at | timestamptz | |
| finished_at | timestamptz | |
| status | text | 'ok'/'partial'/'failed' |
| source_ids | text[] | |
| total_listings_fetched | integer | |
| new_matches_count | integer | |
| updated_matches_count | integer | |
| deactivated_matches_count | integer | |
| errors | jsonb | |

### data_sources
| kolonne | type | noter |
|---|---|---|
| id | text PK | fx 'boligsiden' |
| name | text | |
| enabled | boolean | |
| mode | text | 'mock'/'live'/'disabled' |
| last_success_at | timestamptz | |
| last_error_at | timestamptz | |
| last_error_message | text | |

### notification_preferences
| kolonne | type | noter |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users(id) | unique |
| app_enabled | boolean default true | |
| email_enabled | boolean default false | |
| sms_enabled | boolean default false | |
| daily_summary_enabled | boolean default false | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

## Indexes & constraints

```sql
-- Undgå dubletter af drømmehuse pr. bruger
create unique index uq_dream_homes_user_key
  on dream_homes (user_id, normalized_key);

-- Undgå dublet-listings fra samme kilde
create unique index uq_listings_source_external
  on property_listings (source, external_id);

-- Hurtige opslag
create index ix_matches_user on property_matches (user_id);
create index ix_matches_dream_home on property_matches (dream_home_id);
create index ix_notifications_user_read on notification_logs (user_id, read);
create index ix_dream_homes_user_active on dream_homes (user_id, active);
create index ix_status_history_dream_home on dream_home_status_history (dream_home_id);
```

## RLS-noter (Supabase)

- Slå Row Level Security til på alle tabeller med `user_id`.
- Standardpolitik: en bruger må kun læse/skrive rækker hvor
  `user_id = auth.uid()`.

```sql
alter table dream_homes enable row level security;
create policy "egne drømmehuse"
  on dream_homes for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
-- Gentag tilsvarende for saved_searches, property_matches,
-- notification_logs, dream_home_status_history, notification_preferences.
```

- `property_listings`, `data_sources`, `scan_runs`, `price_history` er delte/serverejede.
  Brugere må typisk kun **læse** disse (eller slet ikke direkte – kun via API).
