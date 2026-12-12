import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

test('local saved-show recovery, person references and graphic action sequencing',()=>{
 const result=spawnSync('python3',[fileURLToPath(new URL('./test_controller248.py',import.meta.url))],{encoding:'utf8',env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
 assert.equal(result.status,0,result.stdout+'\n'+result.stderr);
});
