import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAPS } from '../src/maps/index.js';
import { weightsAt } from '../src/blend.js';
import { voicing } from '../src/theory.js';

test('toda mandala monta sem coordenadas inválidas', () => {
  for (const map of MAPS) {
    for (const key of [0, 7]) {
      map.reset?.(key);
      const g = map.build(key);
      assert.ok(g.nodes.length > 0, map.id);
      for (const e of g.edges) assert.ok(!/NaN|undefined/.test(e.d), `${map.id} ${e.id}`);
      for (const n of g.nodes) assert.equal(n.notes.length, 5, `${map.id} ${n.name}`);
      assert.equal(new Set(g.nodes.map((n) => n.id)).size, g.nodes.length, `${map.id}: ids repetidos`);
    }
  }
});

test('voicing de tríade tem 4 vozes em ordem crescente', () => {
  const v = voicing([0, 4, 7]);
  assert.equal(v.length, 4);
  assert.deepEqual([...v].sort((a, b) => a - b), v);
});

test('dentro de um nó soa só ele; no meio de uma ligação, as duas pontas', () => {
  const g = MAPS[0].build(0);
  const n = g.nodes[0];
  assert.deepEqual(weightsAt(g, n).ws.map((o) => o.n.id), [n.id]);
  const e = g.edges[0];
  const mid = e.pts[Math.floor(e.pts.length / 2)];
  const { ws, edge } = weightsAt(g, mid, { snap: true });
  assert.equal(edge, e);
  assert.deepEqual(ws.map((o) => o.n.id), [e.a.id, e.b.id]);
});

test('portais: abrir, modular e voltar pelo mesmo canto', () => {
  const portais = MAPS.find((m) => m.id === 'portais');
  portais.reset(0);
  let g = portais.build();
  const center = g.nodes.find((n) => n.portal);
  assert.ok(portais.onPress(center).rebuild);
  g = portais.build();
  const ebTonic = g.nodes.find((n) => n.foreign && n.name === 'Eb' && n.deg === 'I');
  const target = { ...portais.origin() };
  const action = portais.onCommit(ebTonic);
  assert.ok(action.fly.x > target.x && action.fly.y < target.y, 'Eb fica a nordeste');
  portais.onPress(portais.build().nodes.find((n) => n.portal));
  const back = portais.build().nodes.find((n) => n.foreign && n.name === 'C' && n.deg === 'I');
  const ret = portais.onCommit(back);
  assert.deepEqual([ret.fly.x, ret.fly.y], [target.x, target.y], 'volta para onde estava');
});
