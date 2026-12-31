import test from 'node:test';
import assert from 'node:assert/strict';
import {selectDetailFields,projectDetailFields} from '../lib/idx-detail-fields.ts';

test('only approved date is displayed, restricted days on market not computed',()=>{
 const fields=selectDetailFields({D:{Success:true,Results:[{DaysOnMarket:{MlsVisible:[]},OnMarketDate:{MlsVisible:['A']}}]}},'A');
 assert.equal(fields.length,1);
 const result=projectDetailFields({DaysOnMarket:38,OnMarketDate:'2026-12-12T00:00:00Z'},fields,new Map(),'A',true);
 assert.deepEqual(result.groups[0].items,[{label:'On market date',value:'2026-12-12',plain:undefined}]);
 assert.equal(projectDetailFields({OnMarketDate:'2026-02-31'},fields,new Map(),'A',true).groups.length,0);
});
