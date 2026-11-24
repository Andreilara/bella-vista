import {existsSync} from 'node:fs';
import {initializeTurso,openTurso,verifyTursoSchema} from '../lib/db.js';

for(const file of ['.env.local','.env'])if(existsSync(file))process.loadEnvFile(file);
const target=openTurso();
try{
 if(!process.argv.includes('--check'))initializeTurso(target);
 verifyTursoSchema(target);
 console.log('Turso schema verified.');
}finally{target.close()}
