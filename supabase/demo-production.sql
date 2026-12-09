-- Demo account for the production database (issue #123). NOT a migration and NOT the local seed.
--   demo@example.com, "Kodukorras Siseviimistlus OÜ", 23 projects with believable Estonian data.
--
-- Run by hand:  npx supabase db query --remote -f supabase/demo-production.sql
-- It is one DO block because `db query` runs a single statement; that also makes it all-or-nothing.
--
-- Re-runnable: it deletes the demo user first (the cascades remove its profile, projects, rows
-- and columns) and inserts everything fresh, so running it again resets the demo after a showing.
-- Locally the seed uses the same email, so running it there replaces the seed's demo account.
--
-- Käibemaks: projects started before 1 July 2025 keep 22%, later ones 24% (Estonia's rate change).
-- No extra columns yet: the editor can't show them.

do $demo$
begin

delete from auth.users where email = 'demo@example.com';

-- ---------------------------------------------------------------------------
-- User (the on_auth_user_created trigger creates the profile)
-- ---------------------------------------------------------------------------
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000', 'de000000-0000-4000-8000-000000000000',
  'authenticated', 'authenticated', 'demo@example.com',
  extensions.crypt('demo123', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}', '{}',
  '2025-01-10 10:00+02', now(), '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, provider, identity_data,
  last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(), 'de000000-0000-4000-8000-000000000000',
  'de000000-0000-4000-8000-000000000000', 'email',
  '{"sub":"de000000-0000-4000-8000-000000000000","email":"demo@example.com","email_verified":true}',
  now(), now(), now()
);

update public.profiles set business_name = 'Kodukorras Siseviimistlus OÜ', default_tax_rate = 24.00
where id = 'de000000-0000-4000-8000-000000000000';

-- ---------------------------------------------------------------------------
-- Projects. Project n gets the id de000000-0000-4000-8001-<n padded to 12 digits>.
-- ---------------------------------------------------------------------------
insert into public.projects (id, user_id, name, client, address, tax_rate, created_at)
select ('de000000-0000-4000-8001-' || lpad(n::text, 12, '0'))::uuid,
       'de000000-0000-4000-8000-000000000000', name, client, address, tax_rate, created_at::timestamptz
from (values
  ( 1, 'Vannitoa renoveerimine',          'Kadri Tamm',               'Raua 14-7, Tallinn',             22.00, '2025-01-14 09:20+02'),
  ( 2, 'Köögi plaatimine',                'Andres Kask',              'Riia 52-3, Tartu',               22.00, '2025-02-03 14:05+02'),
  ( 3, 'Korteri värvitööd',               'Liis Saar',                'Pikk 21-5, Pärnu',               22.00, '2025-02-26 10:40+02'),
  ( 4, 'Trepikoja remont',                'KÜ Mustamäe tee 41',       'Mustamäe tee 41, Tallinn',       22.00, '2025-03-18 16:15+02'),
  ( 5, 'Parketi paigaldus',               'Toomas Lepik',             'Vaksali 8-12, Tartu',            22.00, '2025-04-09 08:50+03'),
  ( 6, 'Sauna ehitus',                    'Marko Rebane',             'Männi tee 3, Viimsi',            22.00, '2025-05-05 11:30+03'),
  ( 7, 'Kontori kipsseinad',              'Põldma Konsult OÜ',        'Ahtri 6, Tallinn',               22.00, '2025-06-02 09:10+03'),
  ( 8, 'Lastetoa remont',                 'Kristiina Org',            'Tähe 99-24, Tartu',              22.00, '2025-06-20 17:45+03'),
  ( 9, 'Pööningu soojustus',              'Jüri Mänd',                'Kooli 17, Viljandi',             24.00, '2025-07-15 10:00+03'),
  (10, 'Esiku ja koridori remont',        'Helen Kuusk',              'Lai 9-2, Rakvere',               24.00, '2025-08-11 13:25+03'),
  (11, 'Kontori remont',                  'Rannapere Kinnisvara OÜ',  'Narva mnt 31, Tallinn',          24.00, '2025-09-01 09:00+03'),
  (12, 'Vannitoa plaatimine',             'Siim Vaher',               'Karja 4-1, Haapsalu',            24.00, '2025-09-22 15:10+03'),
  (13, 'Põrandaküte ja tasandus',         'Annely Pärn',              'Sõpruse pst 160-45, Tallinn',    24.00, '2025-10-13 08:35+03'),
  (14, 'Elutoa ripplagi',                 'Rene Koppel',              'Rüütli 33-8, Pärnu',             24.00, '2025-11-04 12:00+02'),
  (15, 'Suvila siseviimistlus',           'Tiina Lill',               'Kase 2, Otepää',                 24.00, '2026-01-12 10:20+02'),
  (16, 'Korteri täisrenoveerimine',       'Ott Raudsepp',             'Vana-Kalamaja 18-4, Tallinn',    24.00, '2026-02-09 09:15+02'),
  (17, 'Köögimööbli paigaldus',           'Merike Sild',              'Jaama 12-6, Tartu',              24.00, '2026-03-16 14:50+02'),
  (18, 'Hambakliiniku ooteruum',          'Naeratus Hambaravi OÜ',    'Tallinna mnt 5, Rapla',          24.00, '2026-04-20 11:05+03'),
  (19, 'Aknapalede viimistlus',           'Eve Kivi',                 'Posti 27, Võru',                 24.00, '2026-05-25 16:30+03'),
  (20, 'Garderoobi ehitus',               'Priit Ilves',              'Paldiski mnt 77-15, Tallinn',    24.00, '2026-07-06 10:45+03'),
  (21, 'Vannitoa veekahjustuse parandus', 'Margit Põder',             'Ringtee 41-9, Tartu',            24.00, '2026-09-14 08:20+03'),
  (22, 'Lillepoe sisustus',               'Lõuna Lilled OÜ',          'Rüütli 11, Viljandi',            24.00, '2026-10-26 13:40+02'),
  (23, 'Elutoa remont (pakkumine)',       'Karl Aru',                 'Kevade 6-3, Kuressaare',         24.00, '2026-12-02 15:00+02')
) as v(n, name, client, address, tax_rate, created_at);

-- ---------------------------------------------------------------------------
-- Rows: (project n, position, date, description, calc_type, quantity, unit, unit_price, percent)
-- ---------------------------------------------------------------------------
insert into public.rows (project_id, position, date, description, calc_type, quantity, unit, unit_price, percent)
select ('de000000-0000-4000-8001-' || lpad(n::text, 12, '0'))::uuid,
       pos, d::date, descr, t::public.calc_type, qty, unit, price, pct
from (values
  -- 1 Vannitoa renoveerimine
  ( 1,  1, '2025-01-20', 'Vana plaadi ja sanitaartehnika demontaaž', 'fixed',     null,   null,   380.00, null),
  ( 1,  2, '2025-01-20', 'Prahi äravedu (konteiner)',                'fixed',     null,   null,   165.00, null),
  ( 1,  3, '2025-01-21', 'Seinte ja põranda hüdroisolatsioon',       'qty_price', 18.5,   'm²',    14.00, null),
  ( 1,  4, '2025-01-21', 'Hüdroisolatsiooni materjal',               'qty_price', 1,      'kmpl',  96.40, null),
  ( 1,  5, '2025-01-22', 'Põranda tasandus',                         'qty_price', 4.2,    'm²',    18.00, null),
  ( 1,  6, '2025-01-27', 'Seinaplaatimine',                          'qty_price', 14.3,   'm²',    38.00, null),
  ( 1,  7, '2025-01-28', 'Põrandaplaatimine',                        'qty_price', 4.2,    'm²',    42.00, null),
  ( 1,  8, '2025-01-27', 'Plaadid (kliendi valik)',                  'qty_price', 20.5,   'm²',    32.90, null),
  ( 1,  9, '2025-01-27', 'Plaadiliim ja vuugitäide',                 'qty_price', 1,      'kmpl', 148.00, null),
  ( 1, 10, '2025-01-30', 'Duširenni paigaldus',                      'qty_price', 1,      'tk',   120.00, null),
  ( 1, 11, '2025-01-30', 'Duširenn 80 cm',                           'qty_price', 1,      'tk',   189.00, null),
  ( 1, 12, '2025-02-03', 'WC-poti ja valamu paigaldus',              'qty_price', 2,      'tk',    75.00, null),
  ( 1, 13, '2025-02-04', 'Torutööd',                                 'qty_price', 6,      'h',     38.00, null),
  ( 1, 14, '2025-02-04', 'Transport',                                'fixed',     null,   null,    60.00, null),
  ( 1, 15, null,         'Püsikliendi allahindlus',                  'percent',   null,   null,     null, -5.00),

  -- 2 Köögi plaatimine
  ( 2,  1, '2025-02-10', 'Köögi tagaseina plaatimine',               'qty_price', 3.6,    'm²',    45.00, null),
  ( 2,  2, '2025-02-10', 'Seinaplaat 10×30, valge',                  'qty_price', 4.0,    'm²',    27.50, null),
  ( 2,  3, '2025-02-10', 'Plaadiliim ja vuuk',                       'fixed',     null,   null,    54.00, null),
  ( 2,  4, '2025-02-11', 'Põrandaplaatimine',                        'qty_price', 11.8,   'm²',    36.00, null),
  ( 2,  5, '2025-02-11', 'Põrandaplaat 60×60',                       'qty_price', 13.0,   'm²',    34.90, null),
  ( 2,  6, '2025-02-12', 'Liistude paigaldus',                       'qty_price', 14.5,   'jm',     6.50, null),
  ( 2,  7, '2025-02-12', 'Pistikupesade ümbertõstmine',              'qty_price', 3,      'tk',    25.00, null),
  ( 2,  8, '2025-02-12', 'Transport',                                'fixed',     null,   null,    35.00, null),

  -- 3 Korteri värvitööd
  ( 3,  1, '2025-03-03', 'Mööbli katmine ja ettevalmistus',          'qty_price', 4,      'h',     30.00, null),
  ( 3,  2, '2025-03-03', 'Seinte pahteldus',                         'qty_price', 92,     'm²',     6.50, null),
  ( 3,  3, '2025-03-04', 'Lihvimine',                                'qty_price', 92,     'm²',     2.00, null),
  ( 3,  4, '2025-03-05', 'Kruntimine',                               'qty_price', 92,     'm²',     1.80, null),
  ( 3,  5, '2025-03-05', 'Seinte värvimine 2 korda',                 'qty_price', 92,     'm²',     7.20, null),
  ( 3,  6, '2025-03-06', 'Lagede värvimine',                         'qty_price', 41,     'm²',     8.50, null),
  ( 3,  7, '2025-03-06', 'Seinavärv',                                'qty_price', 27,     'l',     13.90, null),
  ( 3,  8, '2025-03-06', 'Pahtel, krunt, teip ja kile',              'fixed',     null,   null,   112.40, null),
  ( 3,  9, '2025-03-07', 'Koristus',                                 'fixed',     null,   null,    60.00, null),
  ( 3, 10, null,         'Allahindlus',                              'percent',   null,   null,     null, -10.00),

  -- 4 Trepikoja remont
  ( 4,  1, '2025-04-07', 'Seinte puhastus ja pragude parandus',      'qty_price', 310,    'm²',     3.20, null),
  ( 4,  2, '2025-04-08', 'Seinte pahteldus',                         'qty_price', 310,    'm²',     5.80, null),
  ( 4,  3, '2025-04-10', 'Seinte värvimine',                         'qty_price', 310,    'm²',     6.90, null),
  ( 4,  4, '2025-04-14', 'Lae värvimine',                            'qty_price', 96,     'm²',     7.50, null),
  ( 4,  5, '2025-04-15', 'Käsipuude värvimine',                      'qty_price', 42,     'jm',     9.00, null),
  ( 4,  6, '2025-04-16', 'Postkastid',                               'qty_price', 24,     'tk',    38.00, null),
  ( 4,  7, '2025-04-16', 'Postkastide paigaldus',                    'qty_price', 24,     'tk',    12.00, null),
  ( 4,  8, '2025-04-17', 'Värvid ja materjalid',                     'fixed',     null,   null,  1240.00, null),
  ( 4,  9, '2025-04-18', 'Tellingute rent',                          'qty_price', 6,      'päev',  45.00, null),
  ( 4, 10, '2025-04-22', 'LED-valgustite paigaldus',                 'qty_price', 10,     'tk',    64.00, null),
  ( 4, 11, '2025-04-22', 'Prahi äravedu',                            'fixed',     null,   null,   140.00, null),
  ( 4, 12, null,         'Ootamatud kulud',                          'percent',   null,   null,     null, 5.00),

  -- 5 Parketi paigaldus
  ( 5,  1, '2025-04-28', 'Vana vaipkatte eemaldus',                  'qty_price', 38,     'm²',     3.50, null),
  ( 5,  2, '2025-04-28', 'Aluspõranda tasandus',                     'qty_price', 38,     'm²',    12.00, null),
  ( 5,  3, '2025-04-29', 'Aluskate',                                 'qty_price', 40,     'm²',     2.90, null),
  ( 5,  4, '2025-04-29', 'Tammeparkett, 3-lipiline',                 'qty_price', 41.5,   'm²',    39.90, null),
  ( 5,  5, '2025-04-30', 'Parketi paigaldus',                        'qty_price', 38,     'm²',    14.00, null),
  ( 5,  6, '2025-05-02', 'Põrandaliistud',                           'qty_price', 34,     'jm',     5.40, null),
  ( 5,  7, '2025-05-02', 'Liistude paigaldus',                       'qty_price', 34,     'jm',     4.50, null),
  ( 5,  8, '2025-05-02', 'Üleminekuliistud',                         'qty_price', 3,      'tk',    14.90, null),
  ( 5,  9, '2025-05-02', 'Transport',                                'fixed',     null,   null,    40.00, null),

  -- 6 Sauna ehitus
  ( 6,  1, '2025-05-12', 'Karkassi ehitus',                          'qty_price', 16,     'h',     35.00, null),
  ( 6,  2, '2025-05-12', 'Puitmaterjal karkassiks',                  'fixed',     null,   null,   285.00, null),
  ( 6,  3, '2025-05-13', 'Soojustus ja fooliumtõke',                 'qty_price', 22,     'm²',     9.80, null),
  ( 6,  4, '2025-05-14', 'Haavast voodrilaud',                       'qty_price', 24,     'm²',    29.00, null),
  ( 6,  5, '2025-05-14', 'Voodrilaudade paigaldus',                  'qty_price', 24,     'm²',    22.00, null),
  ( 6,  6, '2025-05-16', 'Lavad ja seljatoed (lepp)',                'qty_price', 1,      'kmpl', 640.00, null),
  ( 6,  7, '2025-05-19', 'Elektrikeris 8 kW',                        'qty_price', 1,      'tk',   690.00, null),
  ( 6,  8, '2025-05-19', 'Kerise paigaldus ja ühendus',              'fixed',     null,   null,   180.00, null),
  ( 6,  9, '2025-05-20', 'Klaasuks 7×19',                            'qty_price', 1,      'tk',   345.00, null),
  ( 6, 10, '2025-05-20', 'Ukse paigaldus',                           'fixed',     null,   null,    85.00, null),
  ( 6, 11, '2025-05-20', 'Saunavalgusti',                            'qty_price', 2,      'tk',    49.00, null),
  ( 6, 12, '2025-05-21', 'Transport',                                'fixed',     null,   null,    55.00, null),
  ( 6, 13, null,         'Allahindlus',                              'percent',   null,   null,     null, -7.00),

  -- 7 Kontori kipsseinad (two % rows in a row)
  ( 7,  1, '2025-06-09', 'Metallkarkass',                            'qty_price', 46,     'jm',    11.50, null),
  ( 7,  2, '2025-06-09', 'Kipsplaat 12,5 mm',                        'qty_price', 78,     'm²',     4.90, null),
  ( 7,  3, '2025-06-10', 'Helisoojustus 50 mm',                      'qty_price', 39,     'm²',     3.60, null),
  ( 7,  4, '2025-06-10', 'Seinte montaaž',                           'qty_price', 39,     'm²',    19.00, null),
  ( 7,  5, '2025-06-12', 'Pahteldus ja lihvimine',                   'qty_price', 78,     'm²',     6.00, null),
  ( 7,  6, '2025-06-13', 'Värvimine',                                'qty_price', 78,     'm²',     6.50, null),
  ( 7,  7, '2025-06-13', 'Siseuksed koos lengiga',                   'qty_price', 3,      'tk',   210.00, null),
  ( 7,  8, '2025-06-14', 'Uste paigaldus',                           'qty_price', 3,      'tk',    70.00, null),
  ( 7,  9, '2025-06-16', 'Prahi äravedu',                            'fixed',     null,   null,   120.00, null),
  ( 7, 10, null,         'Ootamatud kulud',                          'percent',   null,   null,     null, 5.00),
  ( 7, 11, null,         'Ärikliendi allahindlus',                   'percent',   null,   null,     null, -3.00),

  -- 8 Lastetoa remont
  ( 8,  1, '2025-06-25', 'Tapeedi eemaldus',                         'qty_price', 34,     'm²',     3.00, null),
  ( 8,  2, '2025-06-25', 'Seinte pahteldus',                         'qty_price', 34,     'm²',     6.50, null),
  ( 8,  3, '2025-06-26', 'Seinte värvimine',                         'qty_price', 34,     'm²',     7.20, null),
  ( 8,  4, '2025-06-26', 'Värv ja materjalid',                       'fixed',     null,   null,    96.80, null),
  ( 8,  5, '2025-06-27', 'Laminaatparkett',                          'qty_price', 12.5,   'm²',    18.90, null),
  ( 8,  6, '2025-06-27', 'Laminaadi paigaldus',                      'qty_price', 11.6,   'm²',    11.00, null),
  ( 8,  7, '2025-06-27', 'Liistud koos paigaldusega',                'qty_price', 14,     'jm',     9.50, null),

  -- 9 Pööningu soojustus
  ( 9,  1, '2025-07-21', 'Vana soojustuse eemaldus',                 'qty_price', 12,     'h',     30.00, null),
  ( 9,  2, '2025-07-22', 'Puistevill 300 mm',                        'qty_price', 64,     'm²',     9.40, null),
  ( 9,  3, '2025-07-22', 'Puistevilla paigaldus',                    'qty_price', 64,     'm²',     4.50, null),
  ( 9,  4, '2025-07-23', 'Aurutõkkekile',                            'qty_price', 70,     'm²',     1.20, null),
  ( 9,  5, '2025-07-23', 'Tuuletõkkeplaat',                          'qty_price', 30,     'm²',     8.70, null),
  ( 9,  6, '2025-07-24', 'Tuuletõkke paigaldus',                     'qty_price', 30,     'm²',     7.00, null),
  ( 9,  7, '2025-07-24', 'Soojustatud pööningu luuk',                'qty_price', 1,      'tk',   289.00, null),
  ( 9,  8, '2025-07-24', 'Luugi paigaldus',                          'fixed',     null,   null,    90.00, null),
  ( 9,  9, '2025-07-25', 'Transport (Tartu–Viljandi)',               'fixed',     null,   null,    85.00, null),

  -- 10 Esiku ja koridori remont
  (10,  1, '2025-08-18', 'Põrandaplaatimine',                        'qty_price', 7.5,    'm²',    38.00, null),
  (10,  2, '2025-08-18', 'Põrandaplaat',                             'qty_price', 8.5,    'm²',    29.90, null),
  (10,  3, '2025-08-18', 'Plaadiliim ja vuuk',                       'fixed',     null,   null,    46.00, null),
  (10,  4, '2025-08-19', 'Seinte pahteldus ja värvimine',            'qty_price', 28,     'm²',    13.50, null),
  (10,  5, '2025-08-20', 'Värv ja materjalid',                       'fixed',     null,   null,    78.00, null),
  (10,  6, '2025-08-20', 'Nagide ja riiuli paigaldus',               'qty_price', 2,      'h',     32.00, null),
  (10,  7, '2025-08-20', 'Transport',                                'fixed',     null,   null,    50.00, null),

  -- 11 Kontori remont
  (11,  1, '2025-09-08', 'Vaipkatte eemaldus',                       'qty_price', 145,    'm²',     2.80, null),
  (11,  2, '2025-09-08', 'Prahi äravedu',                            'fixed',     null,   null,   260.00, null),
  (11,  3, '2025-09-09', 'Põranda tasandus',                         'qty_price', 145,    'm²',    11.00, null),
  (11,  4, '2025-09-11', 'Vaipplaat',                                'qty_price', 152,    'm²',    24.50, null),
  (11,  5, '2025-09-12', 'Vaipplaatide paigaldus',                   'qty_price', 145,    'm²',     8.00, null),
  (11,  6, '2025-09-15', 'Seinte pahteldus',                         'qty_price', 260,    'm²',     5.50, null),
  (11,  7, '2025-09-16', 'Seinte värvimine',                         'qty_price', 260,    'm²',     6.50, null),
  (11,  8, '2025-09-16', 'Värv ja materjalid',                       'fixed',     null,   null,   680.00, null),
  (11,  9, '2025-09-17', 'Klaasvahesein koos paigaldusega',          'qty_price', 1,      'kmpl',2850.00, null),
  (11, 10, '2025-09-18', 'Ripplae plaatide vahetus',                 'qty_price', 48,     'm²',    14.00, null),
  (11, 11, '2025-09-18', 'Ripplaeplaadid',                           'qty_price', 50,     'm²',     9.80, null),
  (11, 12, '2025-09-19', 'Köögi tagaseina plaatimine',               'qty_price', 3,      'm²',    45.00, null),
  (11, 13, '2025-09-19', 'Elektritööd',                              'qty_price', 14,     'h',     42.00, null),
  (11, 14, '2025-09-22', 'Siseuksed',                                'qty_price', 4,      'tk',   245.00, null),
  (11, 15, '2025-09-22', 'Uste vahetus',                             'qty_price', 4,      'tk',    95.00, null),
  (11, 16, '2025-09-23', 'Lõppkoristus',                             'fixed',     null,   null,   180.00, null),
  (11, 17, null,         'Ootamatud kulud',                          'percent',   null,   null,     null, 5.00),
  (11, 18, null,         'Allahindlus',                              'percent',   null,   null,     null, -4.00),

  -- 12 Vannitoa plaatimine (the client bought the tiles)
  (12,  1, '2025-09-29', 'Hüdroisolatsioon',                         'qty_price', 15,     'm²',    14.00, null),
  (12,  2, '2025-09-29', 'Hüdroisolatsiooni materjal',               'fixed',     null,   null,    82.50, null),
  (12,  3, '2025-09-30', 'Seinaplaatimine',                          'qty_price', 12,     'm²',    38.00, null),
  (12,  4, '2025-10-01', 'Põrandaplaatimine',                        'qty_price', 3.5,    'm²',    42.00, null),
  (12,  5, '2025-10-01', 'Plaadiliim ja vuuk',                       'fixed',     null,   null,   118.00, null),
  (12,  6, '2025-10-02', 'Vuukide silikoonimine',                    'qty_price', 18,     'jm',     4.00, null),
  (12,  7, '2025-10-02', 'Transport (Tallinn–Haapsalu, 2 korda)',    'fixed',     null,   null,   130.00, null),

  -- 13 Põrandaküte ja tasandus
  (13,  1, '2025-10-20', 'Vana põranda lammutus',                    'qty_price', 52,     'm²',     6.00, null),
  (13,  2, '2025-10-20', 'Prahi äravedu',                            'fixed',     null,   null,   190.00, null),
  (13,  3, '2025-10-21', 'Soojustusplaat EPS 50 mm',                 'qty_price', 52,     'm²',     6.40, null),
  (13,  4, '2025-10-22', 'Põrandaküttetoru',                         'qty_price', 410,    'm',      1.15, null),
  (13,  5, '2025-10-22', 'Torude paigaldus',                         'qty_price', 52,     'm²',     9.50, null),
  (13,  6, '2025-10-23', 'Kollektor, 6 ringi',                       'qty_price', 1,      'tk',   485.00, null),
  (13,  7, '2025-10-23', 'Kollektori paigaldus ja survetest',        'fixed',     null,   null,   220.00, null),
  (13,  8, '2025-10-24', 'Isetasanduv segu',                         'qty_price', 1950,   'kg',     0.62, null),
  (13,  9, '2025-10-24', 'Tasanduse valamine',                       'qty_price', 52,     'm²',    12.00, null),
  (13, 10, null,         'Ootamatud kulud',                          'percent',   null,   null,     null, 5.00),

  -- 14 Elutoa ripplagi
  (14,  1, '2025-11-10', 'Ripplae karkass',                          'qty_price', 26,     'm²',    12.00, null),
  (14,  2, '2025-11-10', 'Kipsplaat laele',                          'qty_price', 28,     'm²',     5.20, null),
  (14,  3, '2025-11-11', 'Plaatide paigaldus',                       'qty_price', 26,     'm²',    15.00, null),
  (14,  4, '2025-11-12', 'Süvistatud LED-valgustid',                 'qty_price', 8,      'tk',    34.90, null),
  (14,  5, '2025-11-12', 'Valgustite paigaldus',                     'qty_price', 8,      'tk',    25.00, null),
  (14,  6, '2025-11-13', 'Pahteldus ja värvimine',                   'qty_price', 26,     'm²',    14.00, null),
  (14,  7, '2025-11-13', 'Laeliist',                                 'qty_price', 21,     'jm',     6.80, null),

  -- 15 Suvila siseviimistlus
  (15,  1, '2026-01-19', 'Seinte voodrilaudade paigaldus',           'qty_price', 64,     'm²',    18.00, null),
  (15,  2, '2026-01-19', 'Sisevoodrilaud 15×95',                     'qty_price', 68,     'm²',    12.90, null),
  (15,  3, '2026-01-21', 'Lae voodrilaudade paigaldus',              'qty_price', 28,     'm²',    22.00, null),
  (15,  4, '2026-01-21', 'Voodrilaud laele',                         'qty_price', 30,     'm²',    12.90, null),
  (15,  5, '2026-01-23', 'Õlitamine',                                'qty_price', 92,     'm²',     4.50, null),
  (15,  6, '2026-01-23', 'Puiduõli',                                 'qty_price', 10,     'l',     21.50, null),
  (15,  7, '2026-01-26', 'Põrandalaud 28×120',                       'qty_price', 34,     'm²',    26.00, null),
  (15,  8, '2026-01-27', 'Põrandalaudade paigaldus',                 'qty_price', 32,     'm²',    16.00, null),
  (15,  9, '2026-01-28', 'Liistud koos paigaldusega',                'qty_price', 48,     'jm',     8.00, null),
  (15, 10, '2026-01-28', 'Transport ja majutus',                     'fixed',     null,   null,   240.00, null),
  (15, 11, null,         'Allahindlus',                              'percent',   null,   null,     null, -5.00),

  -- 16 Korteri täisrenoveerimine (two % rows in a row)
  (16,  1, '2026-02-16', 'Lammutustööd',                             'qty_price', 32,     'h',     30.00, null),
  (16,  2, '2026-02-16', 'Prügikonteiner 7 m³',                      'qty_price', 2,      'tk',   195.00, null),
  (16,  3, '2026-02-18', 'Vaheseina lammutus',                       'fixed',     null,   null,   420.00, null),
  (16,  4, '2026-02-19', 'Elektrijuhtmestiku vahetus',               'qty_price', 1,      'kmpl',2650.00, null),
  (16,  5, '2026-02-23', 'Veetorustiku vahetus',                     'qty_price', 1,      'kmpl',1480.00, null),
  (16,  6, '2026-02-25', 'Uued kipsseinad',                          'qty_price', 18,     'm²',    42.00, null),
  (16,  7, '2026-02-27', 'Põranda tasandus',                         'qty_price', 58,     'm²',    12.00, null),
  (16,  8, '2026-02-27', 'Isetasanduv segu',                         'qty_price', 1400,   'kg',     0.62, null),
  (16,  9, '2026-03-02', 'Seinte krohvimine',                        'qty_price', 64,     'm²',    16.00, null),
  (16, 10, '2026-03-04', 'Seinte pahteldus',                         'qty_price', 186,    'm²',     6.50, null),
  (16, 11, '2026-03-06', 'Kruntimine ja värvimine',                  'qty_price', 186,    'm²',     8.50, null),
  (16, 12, '2026-03-06', 'Lagede värvimine',                         'qty_price', 58,     'm²',     8.50, null),
  (16, 13, '2026-03-06', 'Värvid ja materjalid',                     'fixed',     null,   null,   640.00, null),
  (16, 14, '2026-03-10', 'Vannitoa hüdroisolatsioon',                'qty_price', 19,     'm²',    14.00, null),
  (16, 15, '2026-03-11', 'Vannitoa plaatimine',                      'qty_price', 19,     'm²',    40.00, null),
  (16, 16, '2026-03-11', 'Plaadid (vannituba)',                      'qty_price', 21,     'm²',    34.50, null),
  (16, 17, '2026-03-11', 'Plaadiliim ja vuuk',                       'fixed',     null,   null,   165.00, null),
  (16, 18, '2026-03-13', 'Sanitaartehnika paigaldus',                'qty_price', 4,      'tk',    80.00, null),
  (16, 19, '2026-03-16', 'Tammeparkett',                             'qty_price', 49,     'm²',    42.90, null),
  (16, 20, '2026-03-17', 'Parketi paigaldus',                        'qty_price', 45,     'm²',    14.00, null),
  (16, 21, '2026-03-18', 'Põrandaliistud',                           'qty_price', 62,     'jm',     5.40, null),
  (16, 22, '2026-03-18', 'Liistude paigaldus',                       'qty_price', 62,     'jm',     4.50, null),
  (16, 23, '2026-03-19', 'Siseuksed koos lengiga',                   'qty_price', 5,      'tk',   265.00, null),
  (16, 24, '2026-03-20', 'Uste paigaldus',                           'qty_price', 5,      'tk',    75.00, null),
  (16, 25, '2026-03-23', 'Köögi tagaseina plaatimine',               'qty_price', 3.2,    'm²',    45.00, null),
  (16, 26, '2026-03-24', 'Lõppkoristus',                             'fixed',     null,   null,   220.00, null),
  (16, 27, null,         'Ootamatud kulud',                          'percent',   null,   null,     null, 5.00),
  (16, 28, null,         'Allahindlus',                              'percent',   null,   null,     null, -5.00),

  -- 17 Köögimööbli paigaldus
  (17,  1, '2026-03-23', 'Vana köögimööbli demontaaž',               'qty_price', 5,      'h',     30.00, null),
  (17,  2, '2026-03-24', 'Köögimööbli kokkupanek ja paigaldus',      'qty_price', 4.2,    'jm',    85.00, null),
  (17,  3, '2026-03-25', 'Tööpinna lõikamine ja paigaldus',          'qty_price', 3.6,    'jm',    35.00, null),
  (17,  4, '2026-03-25', 'Valamu ja segisti paigaldus',              'fixed',     null,   null,    95.00, null),
  (17,  5, '2026-03-25', 'Nõudepesumasina ühendamine',               'fixed',     null,   null,    60.00, null),
  (17,  6, '2026-03-26', 'Tagaseina klaaspaneel',                    'qty_price', 2.4,    'm²',   145.00, null),
  (17,  7, '2026-03-26', 'Klaaspaneeli paigaldus',                   'fixed',     null,   null,    80.00, null),
  (17,  8, '2026-03-26', 'Transport',                                'fixed',     null,   null,    45.00, null),

  -- 18 Hambakliiniku ooteruum
  (18,  1, '2026-04-27', 'Põrandakatte eemaldus',                    'qty_price', 42,     'm²',     3.50, null),
  (18,  2, '2026-04-28', 'PVC-kate, kommertsklass',                  'qty_price', 46,     'm²',    27.90, null),
  (18,  3, '2026-04-29', 'PVC-katte paigaldus ja keevitus',          'qty_price', 42,     'm²',    13.00, null),
  (18,  4, '2026-04-30', 'Seinte pahteldus ja värvimine',            'qty_price', 96,     'm²',    13.00, null),
  (18,  5, '2026-04-30', 'Pestav seinavärv',                         'qty_price', 24,     'l',     16.80, null),
  (18,  6, '2026-05-04', 'Vastuvõtuleti paigaldus',                  'qty_price', 6,      'h',     38.00, null),
  (18,  7, '2026-05-05', 'Valgustite vahetus',                       'qty_price', 9,      'tk',    42.00, null),
  (18,  8, '2026-05-05', 'Õhtuse ja nädalavahetuse töö lisatasu',    'fixed',     null,   null,   360.00, null),
  (18,  9, null,         'Ootamatud kulud',                          'percent',   null,   null,     null, 5.00),

  -- 19 Aknapalede viimistlus
  (19,  1, '2026-06-01', 'Vana pahtli eemaldus',                     'qty_price', 9,      'tk',    18.00, null),
  (19,  2, '2026-06-01', 'Aknapalede pahteldus',                     'qty_price', 9,      'tk',    32.00, null),
  (19,  3, '2026-06-02', 'Aknapalede värvimine',                     'qty_price', 9,      'tk',    24.00, null),
  (19,  4, '2026-06-02', 'PVC-aknalauad',                            'qty_price', 9,      'tk',    39.00, null),
  (19,  5, '2026-06-03', 'Aknalaudade paigaldus',                    'qty_price', 9,      'tk',    22.00, null),
  (19,  6, '2026-06-03', 'Materjalid',                               'fixed',     null,   null,    64.50, null),

  -- 20 Garderoobi ehitus
  (20,  1, '2026-07-13', 'Kipsseina ehitus',                         'qty_price', 7.5,    'm²',    42.00, null),
  (20,  2, '2026-07-14', 'Pahteldus ja värvimine',                   'qty_price', 15,     'm²',    13.50, null),
  (20,  3, '2026-07-15', 'Lükanduksed, mõõdu järgi',                 'qty_price', 2,      'tk',   410.00, null),
  (20,  4, '2026-07-15', 'Riiulisüsteem',                            'qty_price', 1,      'kmpl', 560.00, null),
  (20,  5, '2026-07-16', 'Paigaldus',                                'qty_price', 8,      'h',     35.00, null),
  (20,  6, '2026-07-16', 'LED-riba',                                 'qty_price', 4,      'm',     18.00, null),

  -- 21 Vannitoa veekahjustuse parandus
  (21,  1, '2026-09-15', 'Kahjustatud plaatide eemaldus',            'qty_price', 6,      'm²',    15.00, null),
  (21,  2, '2026-09-15', 'Niiskusmõõtmine ja kuivatamine',           'qty_price', 4,      'päev',  35.00, null),
  (21,  3, '2026-09-21', 'Lekkiva toru vahetus',                     'fixed',     null,   null,   165.00, null),
  (21,  4, '2026-09-22', 'Hüdroisolatsioon',                         'qty_price', 6,      'm²',    14.00, null),
  (21,  5, '2026-09-23', 'Plaatimine',                               'qty_price', 6,      'm²',    42.00, null),
  (21,  6, '2026-09-23', 'Plaadid',                                  'qty_price', 7,      'm²',    31.90, null),
  (21,  7, '2026-09-23', 'Liim, vuuk ja silikoon',                   'fixed',     null,   null,    58.00, null),

  -- 22 Lillepoe sisustus
  (22,  1, '2026-11-02', 'Seinte pahteldus ja värvimine',            'qty_price', 120,    'm²',    12.50, null),
  (22,  2, '2026-11-03', 'Värv ja materjalid',                       'fixed',     null,   null,   290.00, null),
  (22,  3, '2026-11-04', 'Riiulisüsteemide paigaldus',               'qty_price', 14,     'jm',    48.00, null),
  (22,  4, '2026-11-05', 'Vitriinlett',                              'qty_price', 1,      'tk',  1180.00, null),
  (22,  5, '2026-11-05', 'Leti paigaldus',                           'fixed',     null,   null,   140.00, null),
  (22,  6, '2026-11-06', 'Laminaatpõrand',                           'qty_price', 64,     'm²',    21.50, null),
  (22,  7, '2026-11-06', 'Laminaadi paigaldus',                      'qty_price', 60,     'm²',    11.00, null),
  (22,  8, '2026-11-09', 'Siltide ja peeglite kinnitus',             'qty_price', 4,      'h',     32.00, null),
  (22,  9, '2026-11-09', 'Transport',                                'fixed',     null,   null,    60.00, null),
  (22, 10, null,         'Ootamatud kulud',                          'percent',   null,   null,     null, 5.00),

  -- 23 Elutoa remont (pakkumine), a quote still being written
  (23,  1, '2026-12-07', 'Seinte pahteldus ja värvimine',            'qty_price', 48,     'm²',    13.50, null),
  (23,  2, '2026-12-07', 'Laminaatparkett',                          'qty_price', 22,     'm²',    19.90, null)
) as v(n, pos, d, descr, t, qty, unit, price, pct);

-- The row inserts touched every project's updated_at ("Viimati muudetud"). Backdate it to the
-- last work day so sorting by last edit looks real; projects_touch would overwrite it with now().
alter table public.projects disable trigger projects_touch;
update public.projects p
set updated_at = coalesce(
  (select (max(r.date) + time '16:30') at time zone 'Europe/Tallinn' from public.rows r where r.project_id = p.id),
  p.created_at)
where p.user_id = 'de000000-0000-4000-8000-000000000000';
alter table public.projects enable trigger projects_touch;

-- Sanity check: roll everything back if the data isn't what we expect.
if (select count(*) from public.projects where user_id = 'de000000-0000-4000-8000-000000000000') <> 23 then
  raise exception 'demo: expected 23 projects';
end if;
if exists (
  select 1 from public.rows r join public.projects p on p.id = r.project_id
  where p.user_id = 'de000000-0000-4000-8000-000000000000'
  group by r.project_id having count(*) > 50
) then
  raise exception 'demo: a project has more than 50 rows';
end if;

end
$demo$;
