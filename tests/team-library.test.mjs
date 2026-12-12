import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

test('catalog refresh and verified starting lineups preserve operator edits',()=>{
 const result=spawnSync('python3',[fileURLToPath(new URL('./test_team_library247.py',import.meta.url))],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
 assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
});

for (const file of ['test_catalog_assets247.py','test_catalog247.py']) test(file,()=>{
 const result=spawnSync('python3',[fileURLToPath(new URL('./'+file,import.meta.url))],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
 assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
});
