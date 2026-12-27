const $=id=>document.getElementById(id);
const store={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
let data,air,city={name:"Kolkata, India",lat:22.57,lon:88.36},pending=city,f=store.get("f",false),saved=store.get("cities",[]),seq=0;
const t=c=>Math.round(f?c*9/5+32:c)+"°";
const sky=c=>c===0||c===1?["Clear","#1668c7","#69b2e8"]:c<=3?["Cloudy","#48627d","#8ea6bd"]:c<=48?["Fog","#66727f","#a3adb8"]:c<=67||(c>=80&&c<=82)?["Rain","#223f66","#4d7896"]:c<=86?["Snow","#526f91","#a9c3dc"]:["Thunderstorm","#2b2350","#66558c"];
async function json(u){const r=await fetch(u,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error(r.status);return r.json()}

async function load(c){
  const n=++seq;pending=c;$("status").textContent="Loading "+c.name+"…";
  const p=`latitude=${c.lat}&longitude=${c.lon}&timezone=auto&forecast_days=10`;
  try{
    const [w,a]=await Promise.all([
      json(`https://api.open-meteo.com/v1/forecast?${p}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max`),
      json(`https://air-quality-api.open-meteo.com/v1/air-quality?${p}&current=us_aqi,pm2_5`).catch(()=>null)
    ]);
    if(n!==seq)return;
    city=c;data=w;air=a;$("status").textContent="";render();
  }catch{
    if(n!==seq)return;
    if(!data){data=sample();city=c;render();$("status").textContent="Live data couldn’t load, so these are sample numbers. Check your connection and search again.";}
    else $("status").textContent="Couldn’t load "+c.name+". Still showing "+city.name+".";
  }
}

function sample(){
  const h=i=>String(i).padStart(2,"0"),days=[...Array(10)].map((_,i)=>"2027-01-"+h(i+1));
  const time=days.flatMap(d=>[...Array(24)].map((_,i)=>d+"T"+h(i)+":00"));
  return{current:{time:time[12],temperature_2m:24,apparent_temperature:25,relative_humidity_2m:55,weather_code:1,wind_speed_10m:9,wind_direction_10m:320,surface_pressure:1014},
  hourly:{time,temperature_2m:time.map((_,i)=>20+6*Math.sin((i%24-8)/24*2*Math.PI)),precipitation_probability:time.map((_,i)=>i%11*3),weather_code:time.map(()=>1)},
  daily:{time:days,weather_code:[1,2,3,61,2,0,1,3,2,0],temperature_2m_max:[26,27,25,23,24,26,27,26,25,26],temperature_2m_min:[14,15,16,15,14,13,14,15,14,13],sunrise:days.map(d=>d+"T06:18"),sunset:days.map(d=>d+"T17:02"),uv_index_max:[5,5,4,3,4,5,5,4,4,5]}};
}

function render(){
  const c=data.current,d=data.daily,s=sky(c.weather_code);
  document.documentElement.style.setProperty("--sky1",s[1]);
  document.documentElement.style.setProperty("--sky2",s[2]);
  $("place").textContent=city.name;
  $("when").textContent="Local time "+c.time.slice(11)+", "+new Date(c.time).toDateString();
  $("temp").textContent=t(c.temperature_2m);
  $("cond").textContent=s[0];
  $("feels").textContent="Feels like "+t(c.apparent_temperature);
  $("unit").textContent=f?"Show °C":"Show °F";
  const lo=Math.min(...d.temperature_2m_min),span=Math.max(...d.temperature_2m_max)-lo||1;
  $("week").innerHTML=d.time.map((day,i)=>`<div class="day"><span>${i?new Date(day+"T12:00").toLocaleDateString("en",{weekday:"short",day:"numeric"}):"Today"}</span><small>${sky(d.weather_code[i])[0].replace("Thunderstorm","Storm")}</small><span>${t(d.temperature_2m_min[i])}</span><div class="bar"><i style="left:${(d.temperature_2m_min[i]-lo)/span*100}%;width:${(d.temperature_2m_max[i]-d.temperature_2m_min[i])/span*100}%"></i></div><span>${t(d.temperature_2m_max[i])}</span></div>`).join("");
  const dirs=["N","NE","E","SE","S","SW","W","NW"];
  const stats=[["Humidity",c.relative_humidity_2m+"%"],["Wind",Math.round(c.wind_speed_10m)+" km/h "+dirs[Math.round(c.wind_direction_10m/45)%8]],["Pressure",Math.round(c.surface_pressure)+" hPa"],["Peak UV today",d.uv_index_max[0]],["Sunrise",d.sunrise[0].slice(11)],["Sunset",d.sunset[0].slice(11)],["Air quality (US AQI)",air?.current?.us_aqi??"Unavailable"],["PM2.5",air?.current?.pm2_5!=null?air.current.pm2_5+" µg/m³":"Unavailable"]];
  $("stats").innerHTML=stats.map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join("");
  chart();
}

function hours(){
  const h=data.hourly,i=Math.max(0,h.time.findIndex(x=>x.slice(0,13)>=data.current.time.slice(0,13)));
  return[...Array(24)].map((_,k)=>({time:h.time[i+k].slice(11),temp:h.temperature_2m[i+k],rain:h.precipitation_probability[i+k]??0,code:h.weather_code[i+k]}));
}

function chart(){
  const a=hours(),v=a.map(x=>x.temp),lo=Math.min(...v),span=Math.max(...v)-lo||1,n=+$("scrub").value;
  const x=i=>20+i*40,y=c=>150-(c-lo)/span*115;
  $("chart").innerHTML=a.map((p,i)=>`<rect x="${x(i)-10}" y="${195-p.rain*.4}" width="20" height="${p.rain*.4}" fill="var(--cold)" opacity=".35"/>${i%3?"":`<text x="${x(i)}" y="215" text-anchor="middle" font-size="14" fill="var(--mute)">${p.time}</text><text x="${x(i)}" y="${y(p.temp)-14}" text-anchor="middle" font-size="15" fill="var(--ink)">${t(p.temp)}</text>`}`).join("")+`<polyline fill="none" stroke="var(--hot)" stroke-width="3" points="${a.map((p,i)=>x(i)+","+y(p.temp))}"/><line x1="${x(n)}" x2="${x(n)}" y1="10" y2="195" stroke="var(--mute)" stroke-dasharray="4"/><circle cx="${x(n)}" cy="${y(a[n].temp)}" r="7" fill="var(--hot)"/>`;
  $("read").textContent=`${a[n].time}: ${t(a[n].temp)}, ${sky(a[n].code)[0].toLowerCase()}, ${a[n].rain}% chance of rain`;
}

function chips(){
  $("saved").replaceChildren(...saved.map(c=>{const b=document.createElement("button");b.textContent=c.name;b.onclick=()=>load(c);return b}));
}

$("scrub").oninput=()=>data&&chart();
$("unit").onclick=()=>{f=!f;store.set("f",f);data&&render()};
$("save").onclick=()=>{saved=[city,...saved.filter(c=>c.name!==city.name)].slice(0,5);store.set("cities",saved);chips()};
async function find(){
  const q=$("q").value.trim();
  if(!q)return $("status").textContent="Type a city name first.";
  const [name,...rest]=q.split(",").map(x=>x.trim()),want=rest.join(" ").toLowerCase();
  const n=++seq;$("status").textContent="Searching…";
  try{
    const list=(await json("https://geocoding-api.open-meteo.com/v1/search?count=20&language=en&name="+encodeURIComponent(name))).results||[];
    if(n!==seq)return;
    const r=list.find(x=>!want||[x.admin1,x.admin2,x.country,x.country_code].join(" ").toLowerCase().includes(want))||list[0];
    if(!r)return $("status").textContent="No place found for “"+q+"”. Check the spelling or try a nearby city.";
    load({name:[r.name,r.admin1,r.country].filter(Boolean).join(", "),lat:r.latitude,lon:r.longitude});
  }catch{
    if(n===seq)$("status").textContent="Search couldn’t reach the weather service. Open the downloaded file in your browser and check your internet connection.";
  }
}
const searchButton=$("search").querySelector("button");
searchButton.type="button";searchButton.onclick=find;
$("q").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();find()}};
$("search").onsubmit=e=>{e.preventDefault();find()};
$("geo").onclick=()=>{
  const fail=()=>$("status").textContent="Location isn’t available. Search for your city instead.";
  if(!navigator.geolocation)return fail();
  navigator.geolocation.getCurrentPosition(p=>load({name:"My location",lat:p.coords.latitude,lon:p.coords.longitude}),fail);
};

const cv=$("rain"),g=cv.getContext("2d"),glyphs="01{}[]<>/#$;=+",STEP=17,GAP=24,LEN=14,R=110;
const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
const pick=()=>glyphs[Math.random()*glyphs.length|0];
let drops=[],last=0,mx=0,my=0,wx=0,wy=0,power=0,over=false;
function size(){
  cv.width=innerWidth;cv.height=innerHeight;
  drops=[...Array(Math.ceil(cv.width/GAP))].map(()=>({y:Math.random()*(cv.height+LEN*STEP),v:35+Math.random()*55,c:[...Array(LEN)].map(pick)}));
  draw();
}
function draw(){
  g.clearRect(0,0,cv.width,cv.height);g.font="14px monospace";g.textAlign="center";g.fillStyle="#2fae58";
  drops.forEach((d,i)=>d.c.forEach((ch,k)=>{
    let x=i*GAP+12,y=d.y-k*STEP,pull=0;
    if(y<-R||y>cv.height+R)return;
    const dx=x-wx,dy=y-wy,dist=Math.hypot(dx,dy);
    if(power>.01&&dist<R){
      pull=(1-dist/R)**2*power;
      const angle=Math.atan2(dy,dx)+pull*.6,radius=dist+pull*30;
      x=wx+Math.cos(angle)*radius;y=wy+Math.sin(angle)*radius;
    }
    g.globalAlpha=Math.min(1,(1-k/LEN)*.65+pull);
    g.fillText(ch,x,y);
  }));
  g.globalAlpha=1;
}
function fall(now){
  requestAnimationFrame(fall);
  const dt=Math.min(now-last,100)/1000;if(dt<.03)return;last=now;
  const wind=1+Math.min(data?.current.wind_speed_10m??0,50)/50;
  drops.forEach(d=>{
    d.y+=d.v*wind*dt;
    if(d.y>cv.height+LEN*STEP)d.y=0;
    if(Math.random()<.08)d.c[Math.random()*LEN|0]=pick();
  });
  wx+=(mx-wx)*.2;wy+=(my-wy)*.2;power+=((over?1:0)-power)*.1;
  draw();
}
addEventListener("pointermove",e=>{if(!over){wx=e.clientX;wy=e.clientY}mx=e.clientX;my=e.clientY;over=true});
addEventListener("pointerup",e=>{if(e.pointerType==="touch")over=false});
addEventListener("pointercancel",()=>over=false);
document.documentElement.addEventListener("pointerleave",()=>over=false);
addEventListener("resize",size);size();if(!still)requestAnimationFrame(fall);

$("chart").onpointermove=e=>{
  if(!data)return;
  const r=$("chart").getBoundingClientRect(),x=(e.clientX-r.left)/r.width*960;
  $("scrub").value=Math.max(0,Math.min(23,Math.round((x-20)/40)));chart();
};
const ring=$("ring");let px=0,py=0,rx=0,ry=0,moving=false;
function follow(){
  const k=still?1:.25;rx+=(px-rx)*k;ry+=(py-ry)*k;
  ring.style.transform=`translate(${rx}px,${ry}px)`;
  moving=Math.abs(px-rx)+Math.abs(py-ry)>.5;
  if(moving)requestAnimationFrame(follow);
}
addEventListener("pointermove",e=>{
  if(e.pointerType==="touch")return;
  px=e.clientX;py=e.clientY;
  if(ring.style.opacity!=="1"){rx=px;ry=py;ring.style.opacity="1"}
  if(!moving){moving=true;requestAnimationFrame(follow)}
});
document.documentElement.addEventListener("pointerleave",()=>ring.style.opacity="0");
new MutationObserver(()=>$("loader").hidden=!$("status").textContent.endsWith("…")).observe($("status"),{childList:true});
chips();load(pending);
