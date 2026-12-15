-- Junta dois perfis da comunidade da mesma pessoa (usado por .github/workflows/admin-comunidade.yml).
-- __ANTIGO__: perfil a manter (nome, foto, amigos, Circle, histórico).
-- __NOVO__:   conta que a pessoa usa agora; passa a ter o perfil antigo.
-- Pontos da mesma semana: fica o valor mais alto. A conta e o plano não são tocados.

-- a conta nova não volta a anunciar que "entrou na comunidade" (o perfil antigo já o tinha feito)
DELETE FROM cheers WHERE fid IN (SELECT id FROM feed WHERE uid = '__NOVO__' AND kind = 'entrou');
DELETE FROM reactions WHERE fid IN (SELECT id FROM feed WHERE uid = '__NOVO__' AND kind = 'entrou');
DELETE FROM feed WHERE uid = '__NOVO__' AND kind = 'entrou';

-- semanas: na mesma semana fica o maior número de pontos
UPDATE weeks SET points = max(points, (SELECT n.points FROM weeks n WHERE n.id = '__NOVO__' AND n.week = weeks.week))
  WHERE id = '__ANTIGO__' AND week IN (SELECT week FROM weeks WHERE id = '__NOVO__');
DELETE FROM weeks WHERE id = '__NOVO__' AND week IN (SELECT week FROM weeks WHERE id = '__ANTIGO__');
UPDATE weeks SET id = '__NOVO__' WHERE id = '__ANTIGO__';

-- perfil: fica o antigo, com o ID da conta nova
DELETE FROM profiles WHERE id = '__NOVO__';
UPDATE profiles SET id = '__NOVO__' WHERE id = '__ANTIGO__';

-- tabelas com uma linha por pessoa: mantém a da conta nova se já existir
UPDATE OR IGNORE team_members SET uid = '__NOVO__' WHERE uid = '__ANTIGO__'; DELETE FROM team_members WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE pairs SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';        DELETE FROM pairs WHERE uid = '__ANTIGO__';
UPDATE pairs SET partner = '__NOVO__' WHERE partner = '__ANTIGO__';
UPDATE OR IGNORE reviews SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';      DELETE FROM reviews WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE contacts SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';     DELETE FROM contacts WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE push_prefs SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';   DELETE FROM push_prefs WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE invites SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';      DELETE FROM invites WHERE uid = '__ANTIGO__';
UPDATE invites SET by_uid = '__NOVO__' WHERE by_uid = '__ANTIGO__';

-- tabelas com pares (pessoa, outra coisa)
UPDATE OR IGNORE friends SET a = '__NOVO__' WHERE a = '__ANTIGO__';          DELETE FROM friends WHERE a = '__ANTIGO__';
UPDATE OR IGNORE friends SET b = '__NOVO__' WHERE b = '__ANTIGO__';          DELETE FROM friends WHERE b = '__ANTIGO__';
UPDATE OR IGNORE blocks SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';       DELETE FROM blocks WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE blocks SET other = '__NOVO__' WHERE other = '__ANTIGO__';   DELETE FROM blocks WHERE other = '__ANTIGO__';
UPDATE OR IGNORE challenge_members SET uid = '__NOVO__' WHERE uid = '__ANTIGO__'; DELETE FROM challenge_members WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE cheers SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';       DELETE FROM cheers WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE reactions SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';    DELETE FROM reactions WHERE uid = '__ANTIGO__';
UPDATE OR IGNORE photo_reports SET uid = '__NOVO__' WHERE uid = '__ANTIGO__'; DELETE FROM photo_reports WHERE uid = '__ANTIGO__';

-- tabelas sem limite por pessoa
UPDATE messages SET to_id = '__NOVO__' WHERE to_id = '__ANTIGO__';
UPDATE messages SET from_id = '__NOVO__' WHERE from_id = '__ANTIGO__';
UPDATE challenges SET owner = '__NOVO__' WHERE owner = '__ANTIGO__';
UPDATE teams SET owner = '__NOVO__' WHERE owner = '__ANTIGO__';
UPDATE feed SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';
UPDATE replies SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';
UPDATE proofs SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';
UPDATE bottles SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';
UPDATE photo_hashes SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';
UPDATE photos SET uid = '__NOVO__' WHERE uid = '__ANTIGO__';

-- nunca amiga / parceira de si mesma
DELETE FROM friends WHERE a = b;
DELETE FROM pairs WHERE uid = partner;
DELETE FROM blocks WHERE uid = other;
