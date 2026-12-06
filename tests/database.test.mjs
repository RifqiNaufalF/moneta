import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("database ownership, transfers, receipt idempotency, and goal constraints", async () => {
  const db = new PGlite();
  await db.exec(`create schema auth;create table auth.users(id uuid primary key,email text);
 create role anon;create role authenticated;create role service_role bypassrls;
 grant usage on schema public,auth to authenticated,anon,service_role;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/202610030001_moneta.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const alice = "10000000-0000-4000-8000-000000000001",
    bob = "20000000-0000-4000-8000-000000000002";
  await db.query(
    `insert into auth.users(id,email) values($1,'alice@example.com'),($2,'bob@example.com')`,
    [alice, bob],
  );
  const aliceWallet = (
    await db.query(
      `insert into public.wallets(user_id,name,kind,opening_balance) values($1,'Bank','Bank',1000) returning id`,
      [alice],
    )
  ).rows[0].id;
  await db.exec(await readFile(new URL("../supabase/migrations/202612050001_wallet_style.sql", import.meta.url), "utf8"));
  assert.equal((await db.query("select opening_balance from public.wallets where id=$1",[aliceWallet])).rows[0].opening_balance.toString(),"1000");
  await db.query("update public.wallets set icon='savings',color='#34D399' where id=$1",[aliceWallet]);
  await assert.rejects(db.query("update public.wallets set icon='unknown' where id=$1",[aliceWallet]));
  const secondWallet = (
    await db.query(
      `insert into public.wallets(user_id,name,kind) values($1,'Cash','Cash') returning id`,
      [alice],
    )
  ).rows[0].id;
  const bobWallet = (
    await db.query(
      `insert into public.wallets(user_id,name,kind) values($1,'Bob','Bank') returning id`,
      [bob],
    )
  ).rows[0].id;
  const receipt = (
    await db.query(
      `insert into public.email_receipts(user_id,provider_email_id,occurred_on) values($1,'email-001','2026-10-01') returning id`,
      [alice],
    )
  ).rows[0].id;
  const goal = (
    await db.query(
      `insert into public.goals(user_id,name,target_amount) values($1,'Trip',1000) returning id`,
      [alice],
    )
  ).rows[0].id;
  await db.exec(
    `set role authenticated;select set_config('request.jwt.claim.sub','${alice}',false);`,
  );
  assert.equal(
    (await db.query("select * from public.profiles")).rows.length,
    1,
  );
  assert.equal((await db.query("select * from public.wallets")).rows.length, 2);
  await assert.rejects(
    db.query(
      `insert into public.wallets(user_id,name,kind) values($1,'Hacked','Bank')`,
      [bob],
    ),
    /row-level security/,
  );
  await assert.rejects(
    db.query(`update public.profiles set inbound_token='hacked' where id=$1`, [
      alice,
    ]),
    /permission denied/,
  );
  await assert.rejects(
    db.query(
      `insert into public.transactions(user_id,wallet_id,kind,amount,category,merchant,occurred_on) values($1,$2,'expense',100,'Other','Cross account','2026-10-01')`,
      [alice, bobWallet],
    ),
    /foreign key/,
  );
  await assert.rejects(
    db.query(`select public.transfer_between_wallets($1,$2,100,'2026-10-01')`, [
      aliceWallet,
      bobWallet,
    ]),
    /Wallet not found/,
  );
  const transfer = (
    await db.query(
      `select public.transfer_between_wallets($1,$2,300,'2026-10-01') as id`,
      [aliceWallet, secondWallet],
    )
  ).rows[0].id;
  const sides = (
    await db.query(
      "select direction,amount from public.transactions where transfer_id=$1",
      [transfer],
    )
  ).rows;
  assert.equal(sides.length, 2);
  assert.equal(
    sides.reduce((sum, t) => sum + t.direction * Number(t.amount), 0),
    0,
  );
  assert.equal(
    (
      await db.query(
        `delete from public.transactions where transfer_id=$1 returning id`,
        [transfer],
      )
    ).rows.length,
    0,
    "client cannot remove one transfer leg",
  );
  assert.equal(
    (
      await db.query(
        "update public.transactions set amount=500 where transfer_id=$1 returning id",
        [transfer],
      )
    ).rows.length,
    0,
    "client cannot edit a transfer leg",
  );
  await assert.rejects(
    db.query("update public.transactions set source_email_id=$1", [receipt]),
    /permission denied/,
  );
  await assert.rejects(
    db.query(
      `select public.approve_receipt($1,$2,0,'Store','Other','2026-10-01','')`,
      [receipt, aliceWallet],
    ),
    /check constraint/,
  );
  assert.equal(
    (
      await db.query("select status from public.email_receipts where id=$1", [
        receipt,
      ])
    ).rows[0].status,
    "pending",
    "failed approval rolls back",
  );
  await db.query(
    `select public.approve_receipt($1,$2,100,'Store','Shopping','2026-10-01','')`,
    [receipt, aliceWallet],
  );
  await assert.rejects(
    db.query(
      `select public.approve_receipt($1,$2,100,'Store','Shopping','2026-10-01','')`,
      [receipt, aliceWallet],
    ),
    /already reviewed/,
  );
  assert.equal(
    (
      await db.query(
        "select * from public.transactions where source_email_id=$1",
        [receipt],
      )
    ).rows.length,
    1,
  );
  await assert.rejects(
    db.query("delete from public.wallets where id=$1", [aliceWallet]),
    /foreign key/,
  );
  await db.query("select public.contribute_goal($1,600)", [goal]);
  await assert.rejects(
    db.query("select public.contribute_goal($1,500)", [goal]),
    /exceeds/,
  );
  assert.equal(
    Number(
      (
        await db.query("select saved_amount from public.goals where id=$1", [
          goal,
        ])
      ).rows[0].saved_amount,
    ),
    600,
  );
  await assert.rejects(
    db.query("update public.goals set saved_amount=0 where id=$1", [goal]),
    /permission denied/,
  );
  await db.exec(`select set_config('request.jwt.claim.sub','${bob}',false);`);
  assert.equal(
    (await db.query("select * from public.transactions")).rows.length,
    0,
  );
  assert.equal(
    (await db.query("select * from public.email_receipts")).rows.length,
    0,
  );
  await assert.rejects(
    db.query("select public.contribute_goal($1,100)", [goal]),
    /not found/,
  );
  await db.query("select public.delete_transfer($1)", [transfer]);
  await db.exec(`select set_config('request.jwt.claim.sub','${alice}',false);`);
  assert.equal(
    (
      await db.query("select * from public.transactions where transfer_id=$1", [
        transfer,
      ])
    ).rows.length,
    2,
    "Bob cannot delete Alice transfer",
  );
  await db.query("select public.delete_transfer($1)", [transfer]);
  assert.equal(
    (
      await db.query("select * from public.transactions where transfer_id=$1", [
        transfer,
      ])
    ).rows.length,
    0,
  );
  await db.exec("reset role;set role anon;");
  await assert.rejects(
    db.query("select * from public.wallets"),
    /permission denied/,
  );
  await assert.rejects(
    db.query(`select public.transfer_between_wallets($1,$2,100,'2026-10-01')`, [
      aliceWallet,
      secondWallet,
    ]),
    /permission denied/,
  );
  await db.close();
});
