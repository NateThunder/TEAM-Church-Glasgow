import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'

const read = (file) => readFile(new URL('../' + file, import.meta.url), 'utf8')
const migration = await read('supabase/migrations/20261216112721_normalize_serving_groups_and_signup_links.sql')

async function fixture() {
  const db = await PGlite.create()
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create function auth.role() returns text language sql as 'select current_user::text';`)
  for (const file of ['sql/serving_teams.sql', 'sql/serve_signups.sql']) {
    await db.exec((await read(file)).replace('create extension if not exists "pgcrypto";', ''))
  }
  // Production grants the browser roles INSERT only on volunteer submissions.
  await db.exec(`grant select on public.serving_teams to anon, authenticated;
    grant insert on public.serve_signups to anon, authenticated;
    alter policy "Public can insert serve signups" on serve_signups with check (
      length(trim(team_key)) between 1 and 100 and length(trim(team_name)) between 1 and 200
      and length(trim(applicant_name)) between 1 and 200 and length(trim(email)) between 3 and 320
      and position('@' in email) > 1 and (phone_number is null or length(phone_number) <= 50)
      and (message is null or length(message) <= 4000));
    insert into serve_signups(team_key,team_name,applicant_name,email) values
    ('worship','Earlier name','Fixture','fixture@example.test'),
    ('unlisted','Unlisted team','Fixture','fixture@example.test');`)
  return db
}

test('expands the deployed schema, preserves legacy clients and protects signup data', async () => {
  const db = await fixture()
  try {
    const rows = async (sql) => (await db.query(sql)).rows
    await db.exec(`alter table serve_signups add column team_id uuid references serving_teams(id)
      on update cascade on delete set null; create index idx_serve_signups_team_id on serve_signups(team_id);`)
    const constraints = () => rows("select oid from pg_constraint where conrelid='serve_signups'::regclass and contype='f'")
    const before = await constraints()
    await db.exec(migration)
    assert.deepEqual(await constraints(), before)
    assert.deepEqual(await rows('select name from serving_groups order by sort_order'),
      ['Frontline Teams','Creative & Technical','Next Generation','Support'].map(name => ({ name })))
    assert.deepEqual(await rows('select team_key,team_id is null as unmatched from serve_signups order by team_key'),
      [{ team_key: 'unlisted', unmatched: true }, { team_key: 'worship', unmatched: false }])
    await db.exec("update serving_groups set sort_order=22 where name='Creative & Technical'")
    assert.deepEqual(await rows("select distinct group_sort from serving_teams where group_name='Creative & Technical'"), [{ group_sort: 22 }])
    await db.exec("update serving_teams set group_name='Support',group_sort=99 where team_key='media'")
    assert.deepEqual(await rows("select group_sort from serving_teams where team_key='media'"), [{group_sort: 40}])
    await db.exec('set role anon')
    await db.exec(`insert into serve_signups(team_id,applicant_name,email)
      select id,'Public','public@example.test' from serving_teams where team_key='worship'`)
    await assert.rejects(db.exec(`insert into serve_signups(team_key,team_name,applicant_name,email)
      values ('worship','Worship Team','Public','malformed')`), /row-level security/)
    await assert.rejects(db.exec('select * from serve_signups'), /permission denied/)
    await assert.rejects(db.exec("update serving_groups set sort_order=0"), /permission denied/)
    await assert.rejects(db.exec(`insert into serve_signups(team_id,applicant_name,email)
      values (gen_random_uuid(),'Invalid','invalid@example.test')`))
    await db.exec('reset role; set role authenticated')
    await assert.rejects(db.exec('select * from serve_signups'), /permission denied/)
    await assert.rejects(db.exec('delete from serve_signups'), /permission denied/)
    await db.exec('reset role')
    await db.exec("update serving_teams set name='Music' where team_key='worship'")
    assert.deepEqual(await rows(`select s.team_name, t.name from serve_signups s
      join serving_teams t on t.id=s.team_id where s.applicant_name='Public'`),
      [{ team_name: 'Worship Team', name: 'Music' }])
    await db.exec("update serve_signups set contacted=true where applicant_name='Public'")
    await db.exec("delete from serving_teams where team_key='worship'")
    assert.deepEqual(await rows("select team_name,team_id,contacted from serve_signups where applicant_name='Public'"),
      [{ team_name: 'Worship Team', team_id: null, contacted: true }])
    await db.exec("delete from serve_signups where applicant_name='Public'")
    assert.equal((await rows('select id from serve_signups')).length, 2)
  } finally {
    await db.close()
  }
})

test('conflicting group positions roll back the migration', async () => {
  const db = await fixture()
  try {
    await db.exec("update serving_teams set group_sort=99 where team_key='ushering'")
    await assert.rejects(db.exec(migration), /duplicate key/)
    await db.exec('rollback')
    assert.equal((await db.query("select to_regclass('public.serving_groups') as relation")).rows[0].relation, null)
  } finally {
    await db.close()
  }
})

test('an older installation gains the signup FK and legacy inserts still link', async () => {
  const db = await fixture()
  try {
    await db.exec(migration)
    await db.exec(`insert into serve_signups(team_key,team_name,applicant_name,email)
      values ('worship','Worship','Legacy client','legacy@example.test')`)
    const result = await db.query(`select s.team_name, t.name from serve_signups s
      join serving_teams t on s.team_id=t.id where s.applicant_name='Legacy client'`)
    assert.deepEqual(result.rows, [{ team_name: 'Worship', name: 'Worship Team' }])
  } finally {
    await db.close()
  }
})
