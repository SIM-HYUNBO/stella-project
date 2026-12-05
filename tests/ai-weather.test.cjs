const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function moduleAt(file,extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,Date,URL,URLSearchParams,AbortSignal,process:{env:{}},...extra});return exports;}
const common=moduleAt('lib/ai-weather.ts');
const forecast={timezone:'Asia/Seoul',current:{time:'2026-12-05T14:30',temperature_2m:3.2,apparent_temperature:0.5,relative_humidity_2m:52,weather_code:3,wind_speed_10m:2.8},daily:{time:['2026-12-05','2026-12-06'],temperature_2m_max:[5,6],temperature_2m_min:[-2,-1],weather_code:[3,0],precipitation_probability_max:[20,5]},hourly:{time:['2026-12-05T14:00','2026-12-05T15:00'],temperature_2m:[3,4],precipitation_probability:[10,20]}};
function server(fetch){return moduleAt('lib/ai-weather-server.ts',{require:()=>common,fetch});}
test('weather questions and city names distinguish local queries from concepts',()=>{
 assert.equal(common.isWeatherQuestion('오늘 날씨 자세히 알려줘'),true);
 assert.equal(common.isWeatherQuestion('날씨의 정의를 알려줘'),false);
 for(const text of ['지금 날씨','오늘은 우리 동네 날씨','현재 위치 날씨'])assert.equal(common.requestedWeatherPlace(text),null,text);
 assert.equal(common.requestedWeatherPlace('오늘 부산 날씨 알려줘'),'부산');assert.equal(common.requestedWeatherPlace('부산은 내일 날씨 어때'),'부산');
});
test('no permission and invalid coordinates never query weather or assume a city',async()=>{
 let calls=0;const api=server(async()=>{calls++;throw Error();});
 for(const value of [undefined,{status:'denied'},{status:'ok',latitude:999,longitude:0},{status:'ok',latitude:'37',longitude:127}])assert.ok((await api.buildWeatherContext('오늘 날씨',value)).includes('도시 이름'));
 assert.equal(calls,0);assert.equal(await api.buildWeatherContext('안녕',{}),'');
});
test('weather report has units, hourly/daily dates and source; coordinates are coarsened and cached',async()=>{
 const calls=[];const api=server(async url=>{calls.push(url);return {ok:true,json:async()=>forecast};});
 const text=await api.buildWeatherContext('오늘 날씨',{status:'ok',latitude:37.56651,longitude:126.97831});
 assert.equal(calls[0].searchParams.get('latitude'),'37.57');assert.equal(calls[0].searchParams.get('longitude'),'126.98');
 assert.ok(text.includes('Open-Meteo'));assert.ok(text.includes('°C'));assert.ok(text.includes('2026-12-06'));assert.ok(text.includes('2026-12-05T15:00'));assert.ok(!text.includes('37.56651'));
 await api.buildWeatherContext('내일 날씨',{status:'ok',latitude:37.56651,longitude:126.97831});assert.equal(calls.length,1);
});
test('explicit destination overrides GPS and upstream errors never invent weather',async()=>{
 const urls=[];const api=server(async url=>{urls.push(url);return {ok:true,json:async()=>url.hostname.startsWith('geocoding')?{results:[{name:'부산',country:'대한민국',latitude:35.18,longitude:129.08}]}:forecast};});
 const text=await api.buildWeatherContext('부산 날씨',{status:'ok',latitude:0,longitude:0});
 assert.equal(urls[1].searchParams.get('latitude'),'35.18');assert.ok(text.includes('부산'));
 const fail=server(async()=>{throw Error('offline')});assert.ok((await fail.buildWeatherContext('날씨 알려줘',{status:'ok',latitude:37,longitude:127})).includes('조회 실패'));
});

test('weather cards use verified data and select the requested date',async()=>{
 const api=server(async()=>({ok:true,json:async()=>forecast}));let card;
 await api.buildWeatherContext('오늘 날씨',{status:'ok',latitude:38,longitude:127},value=>card=value);
 assert.equal(card.temperature,3.2);assert.equal(card.high,5);assert.equal(card.rainProbability,20);assert.equal(card.dayLabel,'오늘');
 await api.buildWeatherContext('내일 날씨',{status:'ok',latitude:38,longitude:127},value=>card=value);
 assert.equal(card.date,'2026-12-06');assert.equal(card.temperature,null);assert.equal(card.high,6);
 assert.equal(common.parseWeatherCard({ ...card, rainProbability:999 }).rainProbability,null);
 assert.equal(common.parseWeatherCard({place:'지역',date:'bad',description:'맑음'}),null);
});
