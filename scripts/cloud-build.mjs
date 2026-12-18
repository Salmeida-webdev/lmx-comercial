import {readFile,writeFile} from 'node:fs/promises';
const source=await readFile('dist/server/index.js','utf8');
await writeFile('dist/server/cloud.js',source.replace(/^const ASSETS = [^\n]*\n/,'const ASSETS = {};\n'));
