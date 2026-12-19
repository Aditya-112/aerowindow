import {afterEach,describe,it,expect} from 'vitest';
import {mkdtemp,rm,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {FileRepository} from '../repositories/index';
import {demoDataset} from '../providers/demo';
const created:string[]=[];
afterEach(async()=>{await Promise.all(created.splice(0).map(path=>rm(path,{recursive:true,force:true})));});
describe('persistent local cache',()=>{
 it('survives process-adapter recreation and records ingestion history',async()=>{const directory=await mkdtemp(join(tmpdir(),'aerowindow-cache-'));created.push(directory);const data=demoDataset();await new FileRepository(directory).save(data);expect(await new FileRepository(directory).load()).toEqual(data);expect(await readdir(join(directory,'history'))).toHaveLength(1);});
 it('refuses corrupt cache instead of silently presenting synthetic readings',async()=>{const directory=await mkdtemp(join(tmpdir(),'aerowindow-cache-'));created.push(directory);await writeFile(join(directory,'current.json'),'invalid JSON');await expect(new FileRepository(directory).load()).rejects.toThrow();});
});
