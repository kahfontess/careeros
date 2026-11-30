import fs from 'node:fs/promises';
import path from 'node:path';
import {ROOT, DATA} from '../lib.mjs';

await fs.mkdir(DATA, {recursive: true});
try {
  await fs.copyFile(path.join(ROOT, 'pipeline.example.json'), path.join(DATA, 'pipeline.json'), fs.constants.COPYFILE_EXCL);
  console.log('Base vazia criada. O painel nao inclui dados pessoais ou curriculos.');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('A base ja existe e foi preservada.');
}
