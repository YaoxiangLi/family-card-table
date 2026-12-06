import { ref, get, set, update, remove, type Database } from 'firebase/database';
import { beforeAll, beforeEach, afterAll, it, expect } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment, type RulesTestContext } from '@firebase/rules-unit-testing';
import { readFileSync } from 'node:fs';
import { defaults } from '../../src/games/common/types';
let env: RulesTestEnvironment;
const code = 'ABC234';
// The test SDK types this dual-compatible client using its compat interface.
const database = (ctx: RulesTestContext) => ((ctx.database() as unknown) as Database);
const path = (who: string, p = '') => ref(database(env.authenticatedContext(who)), 'rooms/' + code + (p ? '/' + p : ''));
const player = (slot: number) => ({
  nickname: 'P' + slot,
  ready: true,
  slot
});
const now = Date.now();
const meta = {
  hostUid: 'host',
  status: 'waiting',
  game: 'tractor',
  options: {
    rules: defaults,
    humans: 4,
    difficulty: 'strong',
    teams: 'fixed',
    partner: 2
  },
  createdAt: now,
  expiresAt: now + 3600000
};
beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-family-table',
    database: {
      host: '127.0.0.1',
      port: 9000,
      rules: readFileSync('firebase/database.rules.json', 'utf8')
    }
  });
});
beforeEach(async () => {
  await env.clearDatabase();
  await assertSucceeds(update(path('host'), {
    meta,
    epoch: 1,
    'slots/0': 'host',
    'players/host': player(0)
  }));
});
afterAll(async () => env.cleanup());
it('accepts independent join requests and protects identities', async () => {
  await Promise.all(['a', 'b'].map(uid => assertSucceeds(set(path(uid, 'joins/' + uid), uid))));
  await assertFails(set(path('a', 'joins/b'), 'A'));
  await assertFails(set(path('a', 'meta/hostUid'), 'a'));
  await update(path('host'), {
    'slots/1': 'a',
    'players/a': player(1),
    'slots/2': 'b',
    'players/b': player(2),
    epoch: 2
  });
  await assertSucceeds(set(path('a', 'players/a/ready'), false));
  await assertFails(set(path('a', 'players/a/slot'), 3));
  await assertFails(set(path('a', 'players/b/nickname'), 'B'));
  await assertFails(get(ref(database(env.authenticatedContext('a')), 'rooms')));
  expect((await get(ref(database(env.authenticatedContext('a')), 'rooms/ABS234/meta'))).exists()).toBe(false);
});
it('isolates hands and authority, rejects duplicates and stale versions', async () => {
  await update(path('host'), {
    'slots/1': 'a',
    'players/a': player(1),
    epoch: 2
  });
  const seats = [{
    uid: 'host'
  }, {
    uid: 'a'
  }, {
    bot: 2
  }, {
    bot: 3
  }];
  await assertSucceeds(update(path('host'), {
    'meta/status': 'playing',
    board: {
      version: 0,
      seats,
      public: '{}'
    },
    hostState: 'private',
    'views/a': 'hand A',
    'views/host': 'hand H',
    epoch: 3
  }));
  await assertSucceeds(get(path('a', 'views/a')));
  for (const p of ['hostState', 'views/host', 'views', '']) await assertFails(get(path('a', p)));
  await assertFails(get(path('visitor', 'views/a')));
  await assertFails(set(path('a', 'hostState'), 'fake'));
  await assertFails(set(path('a', 'board/version'), 1));
  await assertFails(set(path('late', 'joins/late'), 'late'));
  const request = {
    requestId: 'one',
    playerUid: 'a',
    seatIndex: 1,
    expectedStateVersion: 0,
    actionType: 'pass',
    payload: '{"type":"pass"}',
    clientTimestamp: now
  };
  await assertSucceeds(set(path('a', 'requests/one'), request));
  await assertFails(set(path('a', 'requests/one'), request));
  await update(path('host'), {
    'requests/one': null,
    'board/version': 1,
    'processed/one': 1
  });
  await assertFails(set(path('a', 'requests/one'), request));
  await assertFails(set(path('a', 'requests/one'), {
    ...request,
    expectedStateVersion: 1
  }));
});
it('tracks connections independently and retains seats', async () => {
  await set(path('host', 'presence/host/tab1'), now);
  await set(path('host', 'presence/host/tab2'), now);
  await remove(path('host', 'presence/host/tab1'));
  expect((await get(path('host', 'presence/host/tab2'))).exists()).toBe(true);
  await remove(path('host', 'presence/host/tab2'));
  await set(path('host', 'presence/host/reconnected'), now);
  expect((await get(path('host', 'players/host/slot'))).val()).toBe(0);
});
it('rejects expired joins and allows host cleanup', async () => {
  await env.withSecurityRulesDisabled(async ctx => {
    await set(ref(database(ctx), 'rooms/' + code + '/meta/expiresAt'), now - 1000);
  });
  await assertFails(set(path('outside', 'joins/outside'), 'Guest'));
  await assertSucceeds(remove(path('host')));
});

it('allows a two-seat chess room and a versioned board move request',async()=>{
  await env.clearDatabase();
  await assertSucceeds(update(path('host'),{meta:{...meta,game:'xiangqi',options:{...meta.options,humans:2}},epoch:1,'slots/0':'host','players/host':player(0)}));
  await assertSucceeds(update(path('host'),{'meta/status':'playing',board:{version:0,seats:[{uid:'host'},{bot:1}],public:'{}'},epoch:2}));
  await assertSucceeds(set(path('host','requests/move1'),{requestId:'move1',playerUid:'host',seatIndex:0,expectedStateVersion:0,actionType:'move',payload:JSON.stringify({type:'move',from:54,to:45}),clientTimestamp:Date.now()}));
});

it('lets spectators read only public play at a live numeric table',async()=>{
  const numeric=(id:string,p:string)=>ref(database(env.authenticatedContext(id)),'rooms/012345/'+p);
  await assertSucceeds(update(numeric('host',''),{meta,epoch:1,'slots/0':'host','players/host':player(0)}));
  await assertSucceeds(update(numeric('host',''),{'meta/status':'playing',board:{version:0,seats:[{uid:'host'},{bot:1},{bot:2},{bot:3}],public:'{"turn":0}',names:[{nickname:'Host'},{bot:1},{bot:2},{bot:3}]},hostState:'secret','views/host':'private'}));
  for(const field of ['board/public','board/names'])await assertSucceeds(get(numeric('viewer',field)));
  for(const field of ['','board','board/seats','hostState','views/host','players','requests'])await assertFails(get(numeric('viewer',field)));
  await assertFails(set(numeric('viewer','board/public'),'override'));
  const req={requestId:'spectator',playerUid:'viewer',seatIndex:0,expectedStateVersion:0,actionType:'pass',payload:'{"type":"pass"}',clientTimestamp:now};
  await assertFails(set(numeric('viewer','requests/spectator'),req));
});

it('shares the practice snapshot without granting a watcher a seat or write access',async()=>{
  const at=(id:string,p:string)=>ref(database(env.authenticatedContext(id)),'rooms/0042/'+p);
  await assertSucceeds(update(at('host',''),{meta:{...meta,practice:true},epoch:1,'slots/0':'host','players/host':player(0)}));
  await assertSucceeds(set(at('host','broadcast'),{public:'{"turn":1}',names:[{nickname:'Host'},{bot:1}]}));
  await assertSucceeds(get(at('viewer','broadcast')));
  await assertFails(remove(at('viewer','broadcast')));
  await assertFails(set(at('viewer','joins/viewer'),'Viewer'));
  await assertFails(get(at('viewer','views/host')));
  await assertFails(remove(at('viewer','')));
});

it('clears coverage on reconnect and rejects a late proxy move atomically',async()=>{
  await update(path('host'),{'slots/1':'a','players/a':player(1),epoch:2});
  await set(path('host','taken/a'),true);
  await assertSucceeds(update(path('a'),{'presence/a/new':now,'taken/a':null}));
  await assertFails(update(path('host'),{'taken/a':true,'hostState':'late move'}));
  expect((await get(path('host','hostState'))).exists()).toBe(false);
});
