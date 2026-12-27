'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {parse,link}=require('./app/invite')
test('Einladungen enthalten nur Adresse und gültigen Tischcode',()=>{
  const base='http://192.0.2.10:8099/'
  assert.equal(link(base+'?unrelated=value#secret','XY9H2Z'),base+'#tisch=XY9H2Z')
  assert.equal(parse('#tisch=xy9h2z'),'XY9H2Z')
  for(const hash of ['','#tisch=123456','#tisch=ABCDEF%22','#code=ABCDEF','#tisch=A'])assert.equal(parse(hash),null)
  assert.equal(link(base,'1234'),null)
})
test('Adressen am Mac und Handy',()=>{
  for(const local of ['localhost','127.0.0.1','[::1]']) {
    assert.equal(link('http://'+local+':8099','ABCDEF'),null)
    assert.equal(link('http://'+local+':8099','ABCDEF','192.0.2.25'),'http://192.0.2.25:8099/#tisch=ABCDEF')
  }
  assert.equal(link('https://spiel.example','ABCDEF','192.0.2.25'),'https://spiel.example/#tisch=ABCDEF')
})
